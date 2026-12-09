/** Vercel Function entry: POST /api/chat (see lib/handler.ts). */
import { neonDb } from '../lib/db.js';
import { readEnv } from '../lib/env.js';
import { geminiAi } from '../lib/gemini.js';
import { handle } from '../lib/handler.js';

const env = readEnv();

export default {
  fetch(request: Request) {
    return handle(request, {
      env,
      db: () => neonDb(env.databaseUrl ?? ''),
      ai: (app) => geminiAi(env, app),
      now: () => Date.now(),
    });
  },
};
