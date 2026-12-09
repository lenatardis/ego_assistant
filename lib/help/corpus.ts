/**
 * The knowledge base the assistant searches: per app and language, short
 * passages from knowledge/*.md (how the apps work) and the apps' own page
 * guides and login hints. Built into corpus.generated.ts by
 * `npm run build:knowledge` (the function can't read the apps' folders).
 */
import { CORPUS } from './corpus.generated.js';
import type { App } from '../env.js';

export type Passage = {
  /** "<app>:<lang>:<source>", stable across edits of the text. */
  id: string;
  app: App;
  lang: 'uk' | 'en';
  /** ERP roles the passage applies to; empty = everyone. */
  roles: string[];
  title: string;
  text: string;
  /** The app's page key the passage is about (the app turns it into a link), or null. */
  page: string | null;
};

export const helpCorpus = (): Passage[] => CORPUS;

/** Cosine similarity, with a guard for empty vectors. */
export function similarity(a: readonly number[], b: readonly number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}
