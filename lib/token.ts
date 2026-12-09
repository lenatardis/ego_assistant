/**
 * Round token. The function is stateless: while the browser runs the tools a
 * question asked for, the conversation state travels with the browser. The
 * token, signed with ROUND_SECRET, ties the next request to that state:
 * - one question counts against the limits once (later rounds carry the token);
 * - the round count can't be reset, so a question stops after MAX_ROUNDS;
 * - the state (model turns, pending calls, links) can't be changed in the
 *   browser – its hash is inside the signature; only tool results are new;
 * - app, language and role stay those of the question.
 */
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

export const TOKEN_TTL_MS = 5 * 60_000;

export type TokenPayload = {
  /** Question id (logs). */
  q: string;
  /** Gemini calls made so far for this question. */
  r: number;
  /** Expiry, ms since epoch. */
  exp: number;
  app: string;
  lang: string;
  role: string;
  /** sha256 of the state JSON. */
  h: string;
};

export const hashState = (stateJson: string) => createHash('sha256').update(stateJson).digest('hex');

const b64 = (s: string) => Buffer.from(s).toString('base64url');
const sign = (secret: string, data: string) => createHmac('sha256', secret).update(data).digest('base64url');

export const newQuestionId = () => randomUUID();

export function makeToken(secret: string, payload: TokenPayload): string {
  const data = b64(JSON.stringify(payload));
  return `${data}.${sign(secret, data)}`;
}

/** The payload if the token is genuine and not expired, else null. */
export function readToken(secret: string, token: string, now: number): TokenPayload | null {
  const [data, mac, extra] = token.split('.');
  if (!data || !mac || extra !== undefined) return null;
  const expected = Buffer.from(sign(secret, data));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString()) as TokenPayload;
    if (typeof payload.exp !== 'number' || payload.exp < now) return null;
    return payload;
  } catch {
    return null;
  }
}
