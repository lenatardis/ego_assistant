/**
 * Gemini, one client per app: each app has its own Google project and key, so
 * each gets the full free quota and one can't use up the other's. Wrapped in
 * a small interface so the chat loop and the help search can be tested
 * without Google.
 */
import { ApiError, GoogleGenAI, type Content, type FunctionDeclaration } from '@google/genai';
import type { App, Env } from './env.js';

export const EMBEDDING_MODEL = 'gemini-embedding-2';
const DIMENSIONS = 768;

export type ModelCall = { id?: string; name: string; args: unknown };
export type ModelReply = { text: string; calls: ModelCall[]; turn: Content | undefined };

export type Ai = {
  generate(req: {
    contents: Content[];
    systemInstruction: string;
    declarations: FunctionDeclaration[];
  }): Promise<ModelReply>;
  embedDocuments(passages: { title: string; text: string }[]): Promise<number[][]>;
  embedQuery(text: string): Promise<number[]>;
};

/** Why a Gemini call failed, as the visitor will see it. */
export class AiFailure extends Error {
  constructor(readonly kind: 'daily' | 'busy' | 'unavailable', message: string) {
    super(message);
  }
}

/**
 * Google answers 429 for both its per-minute and its per-day limits. Only the
 * daily one gets its own message: waiting won't help until midnight Pacific.
 * The text names the quota (e.g. "...PerDayPerProjectPerModel-FreeTier") or
 * carries "quota_exceeded" (warehouse-studio's errors.ts).
 */
export const isDailyQuota = (message: string) => /PerDay|quota_exceeded/i.test(message);

function failure(e: unknown): AiFailure {
  if (e instanceof ApiError) {
    if (e.status === 429 && isDailyQuota(e.message)) return new AiFailure('daily', e.message);
    if ([429, 503, 504].includes(e.status)) return new AiFailure('busy', e.message);
    return new AiFailure('unavailable', `${e.status} ${e.message}`);
  }
  return new AiFailure('unavailable', e instanceof Error ? e.message : String(e));
}

/** Google's passing overload (503 unavailable, 504 deadline): worth one more try after a short pause. */
const isPassing = (e: unknown) => e instanceof ApiError && [503, 504].includes(e.status);
const RETRY_DELAY_MS = 1_500;

/** Run a Gemini call; one retry when Google is briefly overloaded (seen a few times a day on the free tier). */
async function withRetry<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (e) {
    if (!isPassing(e)) throw e;
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return call();
  }
}

const clients = new Map<string, GoogleGenAI>();

export function geminiAi(env: Env, app: App): Ai | null {
  const apiKey = env.geminiKeys[app];
  if (!apiKey) return null;
  let client = clients.get(app);
  if (!client) {
    client = new GoogleGenAI({ apiKey, httpOptions: { timeout: 20_000 } });
    clients.set(app, client);
  }
  const ai = client;
  return {
    async generate({ contents, systemInstruction, declarations }) {
      try {
        const response = await withRetry(() => ai.models.generateContent({
          model: env.model,
          contents,
          config: {
            systemInstruction,
            tools: declarations.length ? [{ functionDeclarations: declarations }] : undefined,
            temperature: 0.2,
            maxOutputTokens: 1024,
          },
        }));
        return {
          text: response.text ?? '',
          calls: (response.functionCalls ?? []).map((c) => ({ id: c.id, name: c.name ?? '', args: c.args ?? {} })),
          turn: response.candidates?.[0]?.content,
        };
      } catch (e) {
        throw failure(e);
      }
    },
    // The prefixes Gemini's docs give for question answering (as in warehouse-studio).
    async embedDocuments(passages) {
      try {
        const response = await ai.models.embedContent({
          model: EMBEDDING_MODEL,
          // One Content per passage: separate vectors, not one aggregated one.
          contents: passages.map((p) => ({ parts: [{ text: `title: ${p.title} | text: ${p.text}` }] })),
          config: { outputDimensionality: DIMENSIONS },
        });
        return (response.embeddings ?? []).map((e) => e.values ?? []);
      } catch (e) {
        throw failure(e);
      }
    },
    async embedQuery(text) {
      try {
        const response = await ai.models.embedContent({
          model: EMBEDDING_MODEL,
          contents: `task: question answering | query: ${text}`,
          config: { outputDimensionality: DIMENSIONS },
        });
        const values = response.embeddings?.[0]?.values;
        if (!values?.length) throw new Error('no embedding');
        return values;
      } catch (e) {
        throw failure(e);
      }
    },
  };
}
