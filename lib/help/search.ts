/**
 * Search the knowledge base by meaning (after warehouse-studio's help-index.ts).
 *
 * The passages are embedded once and kept in Neon (help_chunks). Before a
 * search, the stored set of the app is compared with the current passages by
 * hash: new or edited ones are embedded, removed ones deleted. So after a
 * deploy that changes the knowledge base, the first help question re-embeds
 * just those passages. Ranking is cosine similarity in memory: a few hundred
 * vectors, no vector extension needed.
 */
import { createHash } from 'node:crypto';
import type { Db } from '../db.js';
import type { App } from '../env.js';
import { EMBEDDING_MODEL, type Ai } from '../gemini.js';
import { helpCorpus, similarity, type Passage } from './corpus.js';

/** Passages per embedding request. */
const BATCH = 50;
/** Below this similarity a passage isn't about the question. Measured 2026-12-09 on gemini-embedding-2: help questions 0.66–0.79, off-topic ones 0.49–0.55. */
export const MIN_SCORE = 0.6;

type Stored = Omit<Passage, 'app'> & { embedding: number[] };

const hashOf = (p: Passage) =>
  createHash('sha256')
    .update(JSON.stringify([EMBEDDING_MODEL, p.title, p.text, p.page, p.roles, p.lang]))
    .digest('hex');

/** Per app, in memory per instance, keyed by the corpus version: a warm instance skips the database check. */
const cache = new Map<App, { version: string; chunks: Stored[] }>();

export async function syncHelpIndex(db: Db, ai: Ai, app: App, corpus = helpCorpus()): Promise<Stored[]> {
  const passages = corpus.filter((p) => p.app === app).map((p) => ({ ...p, hash: hashOf(p) }));
  const version = createHash('sha256')
    .update(passages.map((p) => `${p.id}:${p.hash}`).join())
    .digest('hex');
  const cached = cache.get(app);
  if (cached?.version === version) return cached.chunks;

  const chunks = await db.transaction(async (query) => {
    // One instance at a time updates the index; the others wait, then see it done.
    await query(`SELECT pg_advisory_xact_lock(hashtext('ego-assistant-help'))`);
    const stored = await query<{ id: string; hash: string }>(`SELECT id, hash FROM help_chunks WHERE app = $1`, [app]);
    const known = new Map(stored.map((s) => [s.id, s.hash]));
    const stale = passages.filter((p) => known.get(p.id) !== p.hash);
    for (let i = 0; i < stale.length; i += BATCH) {
      const batch = stale.slice(i, i + BATCH);
      const vectors = await ai.embedDocuments(batch);
      if (vectors.length !== batch.length) throw new Error('embedding count mismatch');
      for (const [j, p] of batch.entries()) {
        await query(
          `INSERT INTO help_chunks (id, app, lang, roles, title, text, page, hash, embedding)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           ON CONFLICT (id) DO UPDATE SET app = $2, lang = $3, roles = $4, title = $5, text = $6,
             page = $7, hash = $8, embedding = $9`,
          [p.id, app, p.lang, p.roles, p.title, p.text, p.page, p.hash, vectors[j]],
        );
      }
    }
    const ids = new Set(passages.map((p) => p.id));
    const removed = stored.filter((s) => !ids.has(s.id)).map((s) => s.id);
    if (removed.length) await query(`DELETE FROM help_chunks WHERE id = ANY($1)`, [removed]);
    return query<Stored>(
      `SELECT id, lang, roles, title, text, page, embedding FROM help_chunks WHERE app = $1`,
      [app],
    );
  });
  cache.set(app, { version, chunks });
  return chunks;
}

export type HelpHit = { title: string; text: string; page: string | null; score: number };

/** The passages that best answer a question, in the visitor's language and for their role. */
export async function searchHelp(
  db: Db,
  ai: Ai,
  opts: { app: App; lang: string; role: string; question: string; limit?: number; corpus?: Passage[] },
): Promise<HelpHit[]> {
  const chunks = await syncHelpIndex(db, ai, opts.app, opts.corpus);
  const vector = await ai.embedQuery(opts.question);
  return chunks
    .filter((c) => c.lang === opts.lang && (c.roles.length === 0 || c.roles.includes(opts.role)))
    .map((c) => ({ title: c.title, text: c.text, page: c.page, score: similarity(vector, c.embedding) }))
    .filter((c) => c.score >= MIN_SCORE)
    .sort((a, b) => b.score - a.score)
    .slice(0, opts.limit ?? 4)
    .map((c) => ({ ...c, score: Math.round(c.score * 100) / 100 }));
}

/** Forget the in-memory copies (tests). */
export const resetHelpCache = () => cache.clear();
