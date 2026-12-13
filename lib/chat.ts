/**
 * The question loop (after warehouse-studio's chat.ts), split at the browser:
 * Gemini asks for tools; `search_help` runs here, the app's data tools are
 * sent to the browser together with the state and a round token; the browser
 * runs them and posts the results back; the loop goes on. At most MAX_ROUNDS
 * Gemini calls per question, across all its requests.
 */
import type { Content, Part } from '@google/genai';
import type { Db } from './db.js';
import type { App, Env } from './env.js';
import type { Ai } from './gemini.js';
import { searchHelp } from './help/search.js';
import { fallback, systemPrompt, tidy } from './prompt.js';
import { browserToolNames, declarationsFor, SearchHelpArgs } from './tools.js';

/** Gemini calls per question: enough for search → details → open, and no endless loops. */
export const MAX_ROUNDS = 5;
/** Tool calls run per round. */
const MAX_CALLS = 4;

/** A link under the answer: an app page key (the app builds the route) and its label. */
export type Link = { page: string; label: string };

export type PendingCall = {
  /** Our key for the call ("c0"…); Gemini's own id may be missing. */
  key: string;
  id?: string;
  name: string;
  /** Set when the function already has the result (search_help, refused tools). */
  result?: unknown;
};

/** What travels with the browser between rounds (its hash is in the round token). */
export type State = { contents: Content[]; pending: PendingCall[]; links: Link[] };

export type Question = { app: App; lang: string; role: string };

export type LoopResult =
  | { type: 'answer'; text: string; links: Link[]; rounds: number }
  | {
      type: 'tools';
      calls: { key: string; name: string; args: unknown }[];
      state: State;
      rounds: number;
    };

type Ctx = { db: Db; ai: Ai; env: Env; q: Question };

async function runServerTool(name: string, args: unknown, ctx: Ctx, links: Link[]): Promise<unknown> {
  if (name !== 'search_help') return { error: `Unknown tool ${name}` };
  const parsed = SearchHelpArgs.safeParse(args);
  if (!parsed.success) return { error: 'Invalid arguments' };
  const hits = await searchHelp(ctx.db, ctx.ai, { ...ctx.q, question: parsed.data.question });
  if (hits.length === 0) return { found: 0, note: 'The help does not cover this.' };
  // Link only the best passage: the next ones are context for the model.
  const best = hits[0]!;
  if (best.page && !links.some((l) => l.page === best.page)) links.push({ page: best.page, label: best.title });
  return { passages: hits.map((h) => ({ title: h.title, text: h.text, relevance: h.score })) };
}

/** The functionResponse turn for a finished round, in the order of the calls. */
export const responsesTurn = (pending: PendingCall[]): Content => ({
  role: 'user',
  parts: pending.map(
    (p): Part => ({ functionResponse: { id: p.id, name: p.name, response: { result: p.result ?? null } } }),
  ),
});

/**
 * The language of the visitor's latest question: Cyrillic letters → uk, else Latin letters → en, else the UI's.
 * The model, given Ukrainian tool results, kept answering English questions in Ukrainian, so it is told the language.
 */
export function questionLanguage(contents: Content[], uiLang: string): string {
  for (let i = contents.length - 1; i >= 0; i--) {
    const turn = contents[i]!;
    if (turn.role !== 'user') continue;
    const text = (turn.parts ?? []).map((p) => p.text ?? '').join(' ');
    if (!text.trim()) continue; // a tool-results turn
    if (/[а-яіїєґ]/i.test(text)) return 'uk';
    if (/[a-z]/i.test(text)) return 'en';
    return uiLang;
  }
  return uiLang;
}

/** Ask Gemini until it answers, needs the browser, or runs out of rounds. */
export async function runLoop(ctx: Ctx, start: { contents: Content[]; links: Link[]; rounds: number }): Promise<LoopResult> {
  const { app, lang, role } = ctx.q;
  const contents = [...start.contents];
  const links = [...start.links];
  const systemInstruction = systemPrompt(app, lang, role, questionLanguage(contents, lang));
  const declarations = declarationsFor(app, role, ctx.env);
  const allowed = browserToolNames(app, role, ctx.env);

  let rounds = start.rounds;
  while (rounds < MAX_ROUNDS) {
    const reply = await ctx.ai.generate({ contents, systemInstruction, declarations });
    rounds++;
    if (reply.calls.length === 0) {
      const text = tidy(reply.text);
      return { type: 'answer', text: text || fallback(lang), links, rounds };
    }
    // Keep the model's turn as it came (it carries signatures Gemini needs back).
    contents.push(
      reply.turn ?? {
        role: 'model',
        parts: reply.calls.map((c) => ({ functionCall: { id: c.id, name: c.name, args: c.args as Record<string, unknown> } })),
      },
    );

    const pending: PendingCall[] = [];
    const forBrowser: { key: string; name: string; args: unknown }[] = [];
    for (const [i, call] of reply.calls.slice(0, MAX_CALLS).entries()) {
      const p: PendingCall = { key: `c${i}`, id: call.id, name: call.name };
      if (call.name === 'search_help') p.result = await runServerTool(call.name, call.args, ctx, links);
      else if (allowed.has(call.name)) forBrowser.push({ key: p.key, name: call.name, args: call.args });
      else p.result = { error: 'This tool is not available for this app or role.' };
      pending.push(p);
    }
    // A model turn with more calls than we answer would be rejected: drop the rest from it.
    const turn = contents.at(-1)!;
    if (reply.calls.length > MAX_CALLS && turn.parts) {
      let seen = 0;
      turn.parts = turn.parts.filter((part) => !part.functionCall || seen++ < MAX_CALLS);
    }

    if (forBrowser.length) return { type: 'tools', calls: forBrowser, state: { contents, pending, links }, rounds };
    contents.push(responsesTurn(pending));
  }
  return { type: 'answer', text: fallback(lang), links, rounds };
}
