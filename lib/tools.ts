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

/**
 * The CRM's tools (step 2 of the plan), run by the app's src/assistant/crmTools.js.
 * Results carry ready-made `lines` in the visitor's language: the model copies them.
 */
const CRM_TOOLS: BrowserTool[] = [
  {
    declaration: {
      name: 'find_orders',
      description:
        'Find orders by order number, customer name or phone, source, or a kit fabric / stock item in the cart. Returns up to 8 orders, newest first, one line each: number, customer, total, payment status, order status. Use it to find a customer too.',
      parametersJsonSchema: obj(
        { query: { type: 'string', description: 'Words to match, e.g. "4240", "Карпенко", "0671015788", "сатин"' } },
        ['query'],
      ),
    },
  },
  {
    declaration: {
      name: 'get_order',
      description:
        "One order in full: order and payment status, customer, source, manager, total / discount / to pay / paid, its bills, the cart (kits and stock items with their price and production stage), the delivery waybill (TTN), suborders. Use it for any question about a specific order's state, money, products or delivery.",
      parametersJsonSchema: obj({ number: { type: 'integer', description: 'The order number, e.g. 4240' } }, ['number']),
    },
  },
  {
    declaration: {
      name: 'kit_prices',
      description:
        'Prices of bed linen kits as the calculator charges them: by fabric type and kit size, for an order source (each source has its own pricelist). Without a source: the standard price (site). Without a size: all sizes.',
      parametersJsonSchema: obj({
        fabric_type: { type: 'string', description: 'Fabric type, e.g. "сатин", "бязь", "поплін", "Satin"' },
        size: { type: 'string', description: 'Kit size, e.g. "полуторний", "двоспальний", "євро", "євро макс", "сімейний", "1.5"' },
        source: { type: 'string', description: 'Order source, e.g. "Інстаграм", "Сайт", "Rozetka"' },
      }),
    },
  },
  {
    declaration: {
      name: 'stock',
      description:
        'What is in stock: ready products (pillows, blankets, mattress covers…: quantity and price by size) and fabrics (metres left). Search by name or type.',
      parametersJsonSchema: obj({
        query: { type: 'string', description: 'Product or fabric name or type, e.g. "подушка", "ковдра", "сатин", "1M"' },
      }),
    },
  },
];

/**
 * The ERP's tools (step 3 of the plan), run by the app's src/assistant/erpTools.js; each only for the roles whose
 * menu shows its pages (the app's ERP_TOOL_ROLES is the same list and refuses the rest).
 */
const ERP_TOOLS: BrowserTool[] = [
  {
    roles: ['admin', 'accountant'],
    declaration: {
      name: 'crm_bills',
      description:
        'CRM payment bills (the "CRM payments" page): amount, type, method, status, the customer receipt check, paid date. Filter by state, by CRM order number, or search by customer name. Up to 10, newest first, with a total count.',
      parametersJsonSchema: obj({
        filter: {
          type: 'string',
          enum: ['awaiting', 'paid', 'not_paid', 'receipt_review', 'receipt_declined', 'not_linked'],
          description: 'awaiting = awaiting payment; receipt_review = a customer receipt to approve or decline; not_linked = no bank payment linked',
        },
        order: { type: 'integer', description: 'CRM order number, e.g. 4240' },
        search: { type: 'string', description: 'Customer name' },
      }),
    },
  },
  {
    roles: ['admin', 'accountant'],
    declaration: {
      name: 'bank_payments',
      description:
        'Privat bank statement payments (the "Order payments" page): date, amount, payer, linked to a CRM bill or not. With a payment id: that payment and the CRM bills it may pay, with a match score.',
      parametersJsonSchema: obj({
        linked: { type: 'boolean', description: 'true = linked to a bill, false = not linked yet' },
        amount: { type: 'number', description: 'Exact amount in UAH' },
        payment: { type: 'integer', description: 'A payment id, e.g. 26949' },
      }),
    },
  },
  {
    roles: ['admin', 'cutter', 'sewer', 'packer'],
    declaration: {
      name: 'production',
      description:
        'Production orders (the "Orders" page under Production): what is made (a bedding set or a stock item), the CRM order, the stage (awaiting cutting, cutting, awaiting sewing, sewing, awaiting packaging, packaging, ready to ship, delivered) and who worked on it, plus a count per stage.',
      parametersJsonSchema: obj({
        stage: {
          type: 'string',
          enum: ['AWAITING_CUTTING', 'ON_CUT', 'AWAITING_SEWING', 'ON_SEWING', 'AWAITING_PACKAGING', 'ON_PACKAGING', 'SHIPMENT_READY', 'DELIVERED'],
        },
        order: { type: 'integer', description: 'CRM order number, e.g. 4240' },
        mine: { type: 'boolean', description: "true = only orders the logged-in worker has worked on" },
      }),
    },
  },
  {
    roles: ['admin', 'storekeeper', 'cutter', 'sewer', 'packer'],
    declaration: {
      name: 'stock',
      description:
        'Warehouse stock: fabrics (new rolls, metres, metres left on opened rolls) and finished goods (pillows, blankets, mattress protectors: quantity by size and colour; with a narrow search also where they lie – warehouse, rack-cell). Without a search: every product and a total per fabric type.',
      parametersJsonSchema: obj({
        query: { type: 'string', description: 'Fabric or product name or type, e.g. "сатин", "1M", "ковдра вовняна", "pillow"' },
      }),
    },
  },
  {
    roles: ['admin', 'accountant'],
    declaration: {
      name: 'prices',
      description:
        'Selling prices per price list and the cost price of products, bedding sets, components and options. Without an item: the price lists, which is the default, and which order sources use each.',
      parametersJsonSchema: obj({
        item: { type: 'string', description: 'Item name words, e.g. "сатин полуторний", "подушка 4 сезони"' },
        price_list: { type: 'string', description: 'Price list title, e.g. "Дропшипінг", "Стандартний список"' },
      }),
    },
  },
  {
    roles: ['admin', 'accountant', 'storekeeper'],
    declaration: {
      name: 'vendors',
      description: 'Vendors and what we owe each of them (UAH / USD).',
      parametersJsonSchema: obj({
        query: { type: 'string', description: 'Vendor name words' },
        with_debt: { type: 'boolean', description: 'true = only vendors we owe money' },
      }),
    },
  },
  {
    roles: ['admin', 'storekeeper'],
    declaration: {
      name: 'arrivals',
      description: 'Recent fabric and product arrivals: document, date, vendor, sum, rolls / units, who received them.',
      parametersJsonSchema: obj({ vendor: { type: 'string', description: 'Vendor name words' } }),
    },
  },
];

/** The apps' own tools (steps 2 and 3 of the plan). */
const APP_TOOLS: Record<App, BrowserTool[]> = {
  crm: CRM_TOOLS,
  erp: ERP_TOOLS,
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
