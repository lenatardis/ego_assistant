import { beforeEach, expect, it } from 'vitest';
import { ensureSchema } from '../lib/db.js';
import type { Passage } from '../lib/help/corpus.js';
import { resetHelpCache, searchHelp, syncHelpIndex } from '../lib/help/search.js';
import { fakeAi, pgliteDb, resetCaches } from './helpers.js';

const p = (id: string, text: string, extra: Partial<Passage> = {}): Passage => ({
  id: `erp:uk:${id}`,
  app: 'erp',
  lang: 'uk',
  roles: [],
  title: id,
  text,
  page: null,
  ...extra,
});

beforeEach(resetCaches);

it('embeds only new or changed passages and deletes removed ones', async () => {
  const db = pgliteDb();
  await ensureSchema(db);
  const ai = fakeAi([]);
  await syncHelpIndex(db, ai, 'erp', [p('a', 'рулон тканини'), p('b', 'рахунок оплата')]);
  expect(ai.embedded).toBe(2);

  resetHelpCache(); // a new instance
  await syncHelpIndex(db, ai, 'erp', [p('a', 'рулон тканини'), p('b', 'рахунок оплата')]);
  expect(ai.embedded).toBe(2);

  resetHelpCache();
  const chunks = await syncHelpIndex(db, ai, 'erp', [p('a', 'рулон тканини змінено')]);
  expect(ai.embedded).toBe(3);
  expect(chunks.map((c) => c.id)).toEqual(['erp:uk:a']);
});

it('finds passages by meaning in the language and for the role', async () => {
  const db = pgliteDb();
  await ensureSchema(db);
  const ai = fakeAi([]);
  const corpus = [
    p('bill', 'Підтвердити квитанцію рахунку можна на сторінці CRM платежі', { roles: ['accountant'] }),
    p('roll', 'Оберіть рулон тканини для крою', { roles: ['cutter'] }),
    p('bill-en', 'Approve a receipt on the CRM payments page', { lang: 'en', id: 'erp:en:bill' }),
  ];
  const hits = await searchHelp(db, ai, { app: 'erp', lang: 'uk', role: 'accountant', question: 'підтвердити квитанцію рахунку на сторінці CRM платежі', corpus });
  expect(hits.map((h) => h.title)).toEqual(['bill']);
  const cutter = await searchHelp(db, ai, { app: 'erp', lang: 'uk', role: 'cutter', question: 'підтвердити квитанцію рахунку на сторінці CRM платежі', corpus });
  expect(cutter).toEqual([]);
});
