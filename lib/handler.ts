/**
 * POST /api/chat – the assistant of the Ego ERP and CRM demos.
 *
 * Only the demos' origin, JSON only, size-capped, limited per visitor /
 * address / app per day, read-only. The function keeps no conversation: a new
 * question carries the chat so far; the next rounds of a question carry the
 * state and the round token it was given (see token.ts).
 */
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { runLoop, responsesTurn, type LoopResult, type State } from './chat.js';
import { ensureSchema, type Db } from './db.js';
import { APPS, type App, type Env } from './env.js';
import { AiFailure, type Ai } from './gemini.js';
import { takeQuestion } from './limits.js';
import { hashState, makeToken, newQuestionId, readToken, TOKEN_TTL_MS } from './token.js';
import { ROLES } from './tools.js';

export type Deps = {
  env: Env;
  /** A database for this request; closed when the request ends. */
  db: () => Db;
  ai: (app: App) => Ai | null;
  now: () => number;
};

const SITE_ORIGINS = ['https://lenatardis.github.io', 'http://localhost:8080', 'http://localhost:5173', 'http://localhost:3000'];

const MAX_BODY = 64_000;
const MAX_RESULT = 4_000;
const MAX_RESULTS = 12_000;

const Common = {
  app: z.enum(APPS as [App, ...App[]]),
  lang: z.enum(['uk', 'en']),
  role: z.string().regex(/^[a-z]{1,20}$/),
  /** Random id the app keeps in localStorage (ego-demo:assistantVisitor). */
  visitor: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
};

const StartBody = z.object({
  ...Common,
  /** The chat so far, the new question last. */
  messages: z
    .array(z.object({ role: z.enum(['user', 'assistant']), text: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(12)
    .refine((m) => m.at(-1)?.role === 'user' && m.at(-1)!.text.length <= 500, 'last must be a short question'),
});

const ContinueBody = z.object({
  ...Common,
  token: z.string().max(1000),
  state: z.unknown(),
  results: z.array(z.object({ key: z.string().max(8), result: z.unknown() })).min(1).max(4),
});

function corsHeaders(origin: string | null, env: Env): Record<string, string> | null {
  if (!origin || ![...SITE_ORIGINS, ...env.extraOrigins].includes(origin)) return null;
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '600',
    Vary: 'Origin',
  };
}

/** A visitor's network address, hashed with a secret (never stored in the clear). */
function addressKey(request: Request, secret: string) {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || request.headers.get('x-real-ip');
  if (!ip) return null;
  return `ip:${createHash('sha256').update(`${secret}:${ip}`).digest('hex').slice(0, 32)}`;
}

export async function handle(request: Request, deps: Deps): Promise<Response> {
  const { env } = deps;
  const cors = corsHeaders(request.headers.get('origin'), env);
  const json = (body: object, status = 200) =>
    Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...(cors ?? {}) } });

  // Other websites can't use it (scripts can fake the origin; the limits still hold).
  if (!cors) return json({ error: 'forbidden' }, 403);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  if (!request.headers.get('content-type')?.startsWith('application/json')) return json({ error: 'bad request' }, 415);

  const raw = await request.text();
  if (raw.length > MAX_BODY) return json({ error: 'too large' }, 413);
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return json({ error: 'bad request' }, 400);
  }
  const isContinue = typeof data === 'object' && data !== null && 'token' in data;
  const parsed = (isContinue ? ContinueBody : StartBody).safeParse(data);
  if (!parsed.success) return json({ error: 'bad request' }, 400);
  const body = parsed.data;
  if (!ROLES[body.app].includes(body.role)) return json({ error: 'bad request' }, 400);

  const ai = deps.ai(body.app);
  if (!ai || !env.databaseUrl || !env.roundSecret || !env.addressSecret) return json({ error: 'off' }, 404);
  const roundSecret = env.roundSecret;
  const q = { app: body.app, lang: body.lang, role: body.role };

  const db = deps.db();
  try {
    await ensureSchema(db);
    let result: LoopResult;
    let questionId: string;

    if ('token' in body) {
      // A next round: the state must be the one we issued, the results answer its open calls.
      const token = readToken(roundSecret, body.token, deps.now());
      const stateJson = JSON.stringify(body.state);
      if (
        !token ||
        token.app !== q.app ||
        token.lang !== q.lang ||
        token.role !== q.role ||
        token.h !== hashState(stateJson)
      )
        return json({ error: 'expired' }, 409);
      const state = body.state as State;
      const open = state.pending.filter((p) => p.result === undefined).map((p) => p.key);
      const given = new Map(body.results.map((r) => [r.key, r.result]));
      if (given.size !== open.length || !open.every((k) => given.has(k))) return json({ error: 'bad request' }, 400);
      let total = 0;
      for (const value of given.values()) {
        const size = JSON.stringify(value ?? null).length;
        total += size;
        if (size > MAX_RESULT || total > MAX_RESULTS) return json({ error: 'too large' }, 413);
      }
      const pending = state.pending.map((p) => (p.result === undefined ? { ...p, result: given.get(p.key) } : p));
      questionId = token.q;
      result = await runLoop(
        { db, ai, env, q },
        { contents: [...state.contents, responsesTurn(pending)], links: state.links, rounds: token.r },
      );
    } else {
      // A new question: counted once against the limits.
      const limit = await takeQuestion(
        db,
        env,
        { app: body.app, visitor: `v:${body.visitor}`, address: addressKey(request, env.addressSecret) },
        new Date(deps.now()),
      );
      if (!limit.ok) return json({ error: 'limit', reason: limit.reason }, 429);
      questionId = newQuestionId();
      result = await runLoop(
        { db, ai, env, q },
        {
          contents: body.messages.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.text }] })),
          links: [],
          rounds: 0,
        },
      );
    }

    // Gemini calls per question, for setting the daily cap (Vercel logs; no visitor text).
    console.log(
      JSON.stringify({
        assistant: result.type,
        q: questionId,
        app: q.app,
        rounds: result.rounds,
        ...(result.type === 'tools' ? { calls: result.calls.map((c) => c.name) } : {}),
      }),
    );
    if (result.type === 'answer') return json({ type: 'answer', text: result.text, links: result.links });
    const token = makeToken(roundSecret, {
      q: questionId,
      r: result.rounds,
      exp: deps.now() + TOKEN_TTL_MS,
      ...q,
      h: hashState(JSON.stringify(result.state)),
    });
    return json({ type: 'tools', calls: result.calls, state: result.state, token });
  } catch (e) {
    if (e instanceof AiFailure) {
      // Google's own reason (per-minute quota, overload…), for the logs; no visitor text in it.
      if (e.kind !== 'unavailable') console.warn('assistant gemini', e.kind, e.message.slice(0, 300));
      // Google's daily quota reads like our own daily limit to the visitor.
      if (e.kind === 'daily') return json({ error: 'limit', reason: 'daily' }, 429);
      if (e.kind === 'busy') return json({ error: 'busy' }, 503);
    }
    console.error('assistant failed', e instanceof Error ? e.message : e);
    return json({ error: 'unavailable' }, 502);
  } finally {
    await db.close().catch(() => {});
  }
}
