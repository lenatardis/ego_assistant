/**
 * Usage limits, so the free Gemini quota can't be used up by one visitor or a
 * script (after warehouse-studio's limits.ts): per visitor and per network
 * address per hour – common to both apps, one person switching apps doesn't
 * get double – and per app per day. The day follows Google's quota day
 * (midnight Pacific). Counted under one lock, so parallel requests can't slip
 * past a limit. A question counts once, on its first request (round token).
 */
import type { App, Env } from './env.js';
import type { Db } from './db.js';

export type LimitResult = { ok: true } | { ok: false; reason: 'visitor' | 'address' | 'daily' };

export async function takeQuestion(
  db: Db,
  env: Pick<Env, 'dailyCap' | 'perVisitorPerHour' | 'perAddressPerHour'>,
  keys: { app: App; visitor: string; address: string | null },
  now: Date,
): Promise<LimitResult> {
  return db.transaction(async (query) => {
    await query(`SELECT pg_advisory_xact_lock(hashtext('ego-assistant-limits'))`);
    const [row] = await query<{ visitor: string; address: string; daily: string }>(
      `SELECT
         count(*) FILTER (WHERE key = $1 AND created_at > $4::timestamptz - interval '1 hour') AS visitor,
         count(*) FILTER (WHERE key = $2 AND created_at > $4::timestamptz - interval '1 hour') AS address,
         count(*) FILTER (WHERE key LIKE 'v:%' AND app = $3
           AND created_at >= (date_trunc('day', $4::timestamptz AT TIME ZONE 'America/Los_Angeles')
                              AT TIME ZONE 'America/Los_Angeles')) AS daily
       FROM assistant_requests
       WHERE created_at > $4::timestamptz - interval '2 days'`,
      [keys.visitor, keys.address ?? '', keys.app, now.toISOString()],
    );
    if (Number(row?.daily) >= env.dailyCap) return { ok: false, reason: 'daily' } as const;
    if (Number(row?.visitor) >= env.perVisitorPerHour) return { ok: false, reason: 'visitor' } as const;
    if (keys.address && Number(row?.address) >= env.perAddressPerHour)
      return { ok: false, reason: 'address' } as const;
    // Recorded under both keys; the daily count reads visitor rows only.
    for (const key of [keys.visitor, ...(keys.address ? [keys.address] : [])]) {
      await query(`INSERT INTO assistant_requests (key, app, created_at) VALUES ($1, $2, $3)`, [
        key,
        keys.app,
        now.toISOString(),
      ]);
    }
    // Old rows aren't needed for any limit.
    await query(`DELETE FROM assistant_requests WHERE created_at < $1::timestamptz - interval '2 days'`, [
      now.toISOString(),
    ]);
    return { ok: true } as const;
  });
}
