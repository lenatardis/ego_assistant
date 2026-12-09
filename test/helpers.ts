/** Test doubles: PGlite as the database, a scripted Gemini. */
import { PGlite } from '@electric-sql/pglite';
import type { Content } from '@google/genai';
import { resetSchemaCache, type Db, type Query } from '../lib/db.js';
import { readEnv, type Env } from '../lib/env.js';
import type { Ai, ModelReply } from '../lib/gemini.js';
import { resetHelpCache } from '../lib/help/search.js';

export function pgliteDb(pg = new PGlite()): Db & { pg: PGlite } {
  return {
    pg,
    transaction: (fn) =>
      pg.transaction(async (tx) => {
        const query: Query = async (text, params) => (await tx.query(text, params as unknown[])).rows as never;
        return fn(query);
      }),
    // The same database serves every request of a test.
    close: async () => {},
  };
}

export const testEnv = (extra: Record<string, string> = {}): Env =>
  readEnv({
    GEMINI_API_KEY_CRM: 'k',
    GEMINI_API_KEY_ERP: 'k',
    DATABASE_URL: 'test',
    ROUND_SECRET: 'round-secret',
    ADDRESS_SECRET: 'address-secret',
    ...extra,
  });

/** Bag-of-words vectors: passages sharing words with the question score higher. */
const vector = (text: string) => {
  const v = new Array(64).fill(0);
  for (const word of text.toLowerCase().match(/[\p{L}\d]+/gu) ?? []) {
    let h = 0;
    for (const ch of word) h = (h * 31 + ch.codePointAt(0)!) % 64;
    v[h] += 1;
  }
  return v;
};

export type FakeAi = Ai & { requests: { contents: Content[]; declarations: string[] }[]; embedded: number };

/** Gemini that answers with the given replies in order (a function sees the request). */
export function fakeAi(replies: (ModelReply | ((contents: Content[]) => ModelReply))[]): FakeAi {
  const queue = [...replies];
  const ai: FakeAi = {
    requests: [],
    embedded: 0,
    async generate({ contents, declarations }) {
      ai.requests.push({ contents: structuredClone(contents), declarations: declarations.map((d) => d.name ?? '') });
      const next = queue.shift();
      if (!next) throw new Error('no more replies');
      return typeof next === 'function' ? next(contents) : next;
    },
    async embedDocuments(passages) {
      ai.embedded += passages.length;
      return passages.map((p) => vector(`${p.title} ${p.text}`));
    },
    async embedQuery(text) {
      return vector(text);
    },
  };
  return ai;
}

export const answer = (text: string): ModelReply => ({ text, calls: [], turn: { role: 'model', parts: [{ text }] } });

export const call = (name: string, args: unknown, id?: string): ModelReply => ({
  text: '',
  calls: [{ id, name, args }],
  turn: { role: 'model', parts: [{ functionCall: { id, name, args: args as Record<string, unknown> }, thoughtSignature: 'sig' }] },
});

export function resetCaches() {
  resetSchemaCache();
  resetHelpCache();
}
