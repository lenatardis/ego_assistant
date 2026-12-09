/**
 * The tools the model may ask for. Declared here (names, parameters, who may
 * use them); the data tools run in the app, in the visitor's browser, against
 * its own MSW API – the function never sees the demo data. `search_help` is
 * the one tool the function runs itself (the knowledge base lives here).
 *
 * The model's output is untrusted: only declared tools of the app and role
 * are run, arguments are validated, results are small and capped, and text
 * people typed (comments) is never part of a result.
 */
import type { FunctionDeclaration } from '@google/genai';
import { z } from 'zod';
import type { App, Env } from './env.js';

/** Who uses the assistant: the CRM's manager; in the ERP the demo roles. */
export const ROLES: Record<App, readonly string[]> = {
  crm: ['manager'],
  erp: ['admin', 'manager', 'accountant', 'storekeeper', 'cutter', 'sewer', 'packer'],
};

type BrowserTool = {
  declaration: FunctionDeclaration;
  /** ERP roles that may use it; absent = every role of the app. */
  roles?: readonly string[];
};

const obj = (properties: Record<string, unknown>, required: string[] = []) => ({
  type: 'object',
  properties,
  required,
});

/** The apps' own tools (steps 2 and 3 of the plan). */
const APP_TOOLS: Record<App, BrowserTool[]> = {
  crm: [],
  erp: [],
};

/** A fake browser tool for checking the round trip with curl (ASSISTANT_TEST_TOOL=1, never in production). */
const TEST_TOOL: BrowserTool = {
  declaration: {
    name: 'test_lookup',
    description: 'Test tool: looks up a demo order by its number and returns its status.',
    parametersJsonSchema: obj({ number: { type: 'integer' } }, ['number']),
  },
};

export const SEARCH_HELP: FunctionDeclaration = {
  name: 'search_help',
  description:
    "Search this app's help by meaning: how the app works, how to do something, what a status, rule or number means, why something is refused or locked, what an action does in the linked app. Returns the most relevant passages.",
  parametersJsonSchema: obj(
    { question: { type: 'string', description: "The user's question, in their words" } },
    ['question'],
  ),
};

export const SERVER_TOOLS = new Set(['search_help']);

export const SearchHelpArgs = z.object({ question: z.string().trim().min(1).max(300) });

function browserTools(app: App, role: string, env: Pick<Env, 'testTool'>): BrowserTool[] {
  const tools = APP_TOOLS[app].filter((t) => !t.roles || t.roles.includes(role));
  return env.testTool ? [...tools, TEST_TOOL] : tools;
}

/** The declarations Gemini gets for this app and role. */
export function declarationsFor(app: App, role: string, env: Pick<Env, 'testTool'>): FunctionDeclaration[] {
  return [SEARCH_HELP, ...browserTools(app, role, env).map((t) => t.declaration)];
}

/** Names the browser may be asked to run for this app and role. */
export function browserToolNames(app: App, role: string, env: Pick<Env, 'testTool'>): Set<string> {
  return new Set(browserTools(app, role, env).map((t) => t.declaration.name ?? ''));
}
