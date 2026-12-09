/** Settings, read from the environment once per instance. */

export type App = 'crm' | 'erp';
export const APPS: readonly App[] = ['crm', 'erp'];

const int = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

export type Env = {
  geminiKeys: Record<App, string | undefined>;
  model: string;
  databaseUrl: string | undefined;
  roundSecret: string | undefined;
  addressSecret: string | undefined;
  /** Questions per app per Google day (midnight Pacific), under each project's free requests per day. */
  dailyCap: number;
  perVisitorPerHour: number;
  perAddressPerHour: number;
  /** Extra allowed origins, comma separated (e.g. a preview). */
  extraOrigins: string[];
  /** A fake browser tool for checks with curl; never set in production. */
  testTool: boolean;
};

export function readEnv(source: Record<string, string | undefined> = process.env): Env {
  return {
    geminiKeys: { erp: source.GEMINI_API_KEY_ERP, crm: source.GEMINI_API_KEY_CRM },
    model: source.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    databaseUrl: source.DATABASE_URL,
    roundSecret: source.ROUND_SECRET,
    addressSecret: source.ADDRESS_SECRET,
    dailyCap: int(source.DAILY_CAP, 200),
    perVisitorPerHour: int(source.PER_VISITOR_PER_HOUR, 10),
    perAddressPerHour: int(source.PER_ADDRESS_PER_HOUR, 30),
    extraOrigins: (source.EXTRA_ORIGINS ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    testTool: source.ASSISTANT_TEST_TOOL === '1',
  };
}
