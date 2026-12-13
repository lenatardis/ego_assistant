#!/usr/bin/env node
/**
 * Builds lib/help/corpus.generated.ts – the passages the assistant
 * searches – from:
 * - knowledge/<app>.<lang>.md: how the apps work, written for the assistant;
 * - the apps' page guides (pageGuides.js) and login hints (AuthForm.jsx),
 *   with English from each app's en.js, so they never drift from the apps.
 *
 * The apps are read from the sibling folders (ego_local layout). The output is
 * committed: Vercel builds without the apps.
 *
 *   npm run build:knowledge    write the file
 *   npm run check:knowledge    fail if it is out of date
 *
 * Markdown format: every "## " heading starts a passage; the line under it is
 * a comment with its metadata:
 *   ## Як оплатити замовлення
 *   <!-- id: order-payment; page: status; roles: accountant, admin -->
 * `id` is required and the same in both languages; `page` (an app page key)
 * and `roles` (ERP roles; none = everyone) are optional.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const apps = join(root, '..');
const OUT = join(root, 'lib', 'help', 'corpus.generated.ts');
const check = process.argv.includes('--check');

const fail = (message) => {
  console.error(`build-knowledge: ${message}`);
  process.exit(1);
};

const tmp = mkdtempSync(join(tmpdir(), 'ego-knowledge-'));
let n = 0;
/** Import an app's ES module after swapping its i18n import for a pass-through `t`. */
async function importApp(path) {
  const source = readFileSync(path, 'utf8').replace(/^import \{ t \} from .*$/m, 'const t = (key) => key;');
  const file = join(tmp, `m${n++}.mjs`);
  writeFileSync(file, source);
  return import(pathToFileURL(file).href);
}

async function english(app) {
  const mod = await importApp(join(apps, `ego_${app.toUpperCase()}_local`, 'src', 'i18n', 'en.js'));
  return mod.default;
}

/** An object literal assigned to `name` in a source file, as data. */
function literal(source, name) {
  const match = source.match(new RegExp(`const ${name} = (\\{[\\s\\S]*?\\n\\});`));
  if (!match) fail(`${name} not found`);
  return Function(`"use strict"; return (${match[1]});`)();
}

// ---- passages from the markdown files

function parseMarkdown(app, lang) {
  const file = join(root, 'knowledge', `${app}.${lang}.md`);
  if (!existsSync(file)) return [];
  const passages = [];
  const sections = readFileSync(file, 'utf8').split(/^## /m).slice(1);
  for (const section of sections) {
    const [titleLine, metaLine = '', ...rest] = section.split('\n');
    const meta = metaLine.match(/^<!--(.*)-->\s*$/);
    if (!meta) fail(`${app}.${lang}.md: "${titleLine}" has no metadata line`);
    const fields = Object.fromEntries(
      meta[1]
        .split(';')
        .map((f) => f.split(':').map((s) => s.trim()))
        .filter(([k]) => k),
    );
    if (!fields.id) fail(`${app}.${lang}.md: "${titleLine}" has no id`);
    const text = rest.join('\n').trim().replace(/\n{3,}/g, '\n\n');
    if (!text) fail(`${app}.${lang}.md: "${titleLine}" is empty`);
    passages.push({
      id: `${app}:${lang}:${fields.id}`,
      app,
      lang,
      roles: fields.roles ? fields.roles.split(',').map((r) => r.trim()) : [],
      title: titleLine.trim(),
      text,
      page: fields.page || null,
    });
  }
  return passages;
}

// ---- passages from the page guides and login hints

/** Both languages of a guide passage; a text missing from en.js stops the build. */
function guidePassages(app, id, title, texts, page, roles, en) {
  const missing = [title.uk, ...texts].filter((s) => s !== title.uk && !en[s]);
  if (missing.length) fail(`${app}: no English for ${JSON.stringify(missing)}`);
  return ['uk', 'en'].map((lang) => ({
    id: `${app}:${lang}:${id}`,
    app,
    lang,
    roles,
    title: title[lang],
    text: (lang === 'uk' ? texts : texts.map((s) => en[s])).join(' '),
    page,
  }));
}

const CRM_PAGES = {
  main: { uk: 'Сторінка "Замовлення"', en: 'The Orders page' },
  order: { uk: 'Сторінка замовлення (дані клієнта)', en: 'The order page (customer details)' },
  products: { uk: 'Сторінка "Товари" замовлення', en: "The order's Products page" },
  calculator: { uk: 'Калькулятор комплекту', en: 'The kit calculator' },
  delivery: { uk: 'Сторінка "Доставка"', en: 'The Delivery page' },
  status: { uk: 'Сторінка "Статус" замовлення', en: "The order's Status page" },
  fabrics: { uk: 'Сторінка "Тканини"', en: 'The Fabrics page' },
  storage: { uk: 'Сторінка "Продукція"', en: 'The Products (stock) page' },
};

async function crmGuides() {
  const en = await english('crm');
  const dir = join(apps, 'ego_CRM_local', 'src', 'components');
  const { PAGE_GUIDES } = await importApp(join(dir, 'Common', 'PageGuide', 'pageGuides.js'));
  const out = [];
  for (const [page, guide] of Object.entries(PAGE_GUIDES)) {
    const title = CRM_PAGES[page];
    if (!title) fail(`crm: no title for guide page "${page}"`);
    out.push(...guidePassages('crm', `guide-${page}`, title, [guide.summary, ...guide.tips], page, [], en));
  }
  if (Object.keys(CRM_PAGES).some((p) => !PAGE_GUIDES[p])) fail('crm: a titled page has no guide');
  // The manager's login hint: the two texts after the demo user picker.
  const auth = readFileSync(join(dir, 'ClientPage', 'Auth', 'AuthForm', 'AuthForm.jsx'), 'utf8');
  const hint = [...auth.matchAll(/t\('(Менеджер веде[^']*|Спробуйте:[^']*)'\)/g)].map((m) => m[1]);
  if (hint.length !== 2) fail('crm: login hint not found');
  out.push(...guidePassages('crm', 'login-manager', { uk: 'Роль менеджера', en: "The manager's role" }, hint, 'main', [], en));
  return out;
}

/** ERP menu pages with a guide: path → title (the menu's own names, English from en.js). */
const ERP_PAGES = {
  '/storage': 'Тканини',
  '/storage-product': 'Готова продукція',
  '/arrivalList': 'Надходження',
  '/incomingArrivalFabric': 'Внесення надходження тканини',
  '/incomingArrivalProduct': 'Внесення надходження товарів',
  '/vendorManagement': 'Постачальники',
  '/optionParts': 'Шаблони постільної білизни',
  '/newPrices': 'Ціни',
  '/pricelist': 'Прайслісти',
  '/sources': 'Джерела',
  '/payment-for-orders': 'Оплата замовлень',
  '/payment-for-vendors': 'Взаєморозрахунок з постачальниками',
  '/vendorList': 'Баланс',
  '/payment-for-crm': 'CRM платежі',
};
/** Roles whose menu shows each page (the ERP's Navigation.jsx): a guide is searched only for them. */
const WAREHOUSE = ['admin', 'storekeeper'];
const STOCK = ['admin', 'storekeeper', 'cutter', 'sewer', 'packer'];
const PRODUCTION = ['admin', 'cutter', 'sewer', 'packer'];
const MONEY = ['admin', 'accountant'];
const ERP_PAGE_ROLES = {
  '/storage': STOCK,
  '/storage-product': STOCK,
  '/arrivalList': WAREHOUSE,
  '/incomingArrivalFabric': WAREHOUSE,
  '/incomingArrivalProduct': WAREHOUSE,
  '/vendorManagement': WAREHOUSE,
  '/optionParts': PRODUCTION,
  '/newPrices': MONEY,
  '/pricelist': MONEY,
  '/sources': MONEY,
  '/payment-for-orders': MONEY,
  '/payment-for-vendors': MONEY,
  '/vendorList': MONEY,
  '/payment-for-crm': MONEY,
};

/** Paths that show the same guide as another one (no separate passage). */
const ERP_SAME = ['/kitTemplates', '/componentTemplates', '/componentTypes', '/kitSizes', '/kitOptions', '/componentOptions'];

/** Production pages: guides by role (ERP groups → the assistant's role ids). */
const ERP_PRODUCTION = {
  cutter: { groups: ['Закрійник'], roles: ['cutter'] },
  sewer: { groups: ['Швачка'], roles: ['sewer'] },
  packer: { groups: ['Пакувальник'], roles: ['packer'] },
  other: { groups: [], roles: ['admin', 'manager', 'accountant', 'storekeeper'] },
};

/** ERP demo users (AuthForm.jsx DEMO_ROLE_HINTS ids) → the assistant's role ids. */
const ERP_DEMO_ROLES = { 1: 'admin', 3: 'accountant', 4: 'storekeeper', 5: 'cutter', 6: 'sewer', 8: 'packer' };
const ROLE_TITLES = {
  admin: ['Роль адміністратора', "The administrator's role"],
  accountant: ['Роль бухгалтера', "The accountant's role"],
  storekeeper: ['Роль комірника', "The storekeeper's role"],
  cutter: ['Роль закрійника', "The cutter's role"],
  sewer: ['Роль швачки', "The seamstress's role"],
  packer: ['Роль пакувальника', "The packer's role"],
};

async function erpGuides() {
  const en = await english('erp');
  const dir = join(apps, 'ego_ERP_local', 'src', 'components');
  const { getPageGuide } = await importApp(join(dir, 'Common', 'PageGuide', 'pageGuides.js'));
  const title = (uk) => {
    if (!en[uk]) fail(`erp: no English for page title "${uk}"`);
    return { uk: `Сторінка "${uk}"`, en: `The ${en[uk]} page` };
  };
  const out = [];
  for (const [path, name] of Object.entries(ERP_PAGES)) {
    const guide = getPageGuide(path, []);
    if (!guide) fail(`erp: no guide for ${path}`);
    if (!ERP_PAGE_ROLES[path]) fail(`erp: no roles for ${path}`);
    out.push(...guidePassages('erp', `guide${path.replace(/\//g, '-')}`, title(name), [guide.summary, ...guide.tips], path, ERP_PAGE_ROLES[path], en));
  }
  for (const path of ERP_SAME) {
    if (getPageGuide(path, []) !== getPageGuide('/optionParts', [])) fail(`erp: ${path} has its own guide now – add it to ERP_PAGES`);
  }
  for (const [path, name] of [['/orders', 'Замовлення'], ['/order', 'Замовлення в роботі']]) {
    for (const [key, { groups, roles }] of Object.entries(ERP_PRODUCTION)) {
      const guide = getPageGuide(path, groups);
      if (!guide) continue;
      const t = path === '/orders' ? title(name) : { uk: 'Замовлення у виробництві (відкрите)', en: 'A production order (opened)' };
      out.push(...guidePassages('erp', `guide${path.replace(/\//g, '-')}-${key}`, t, [guide.summary, ...guide.tips], path, roles, en));
    }
  }
  // Login hints: what each demo role does and what to try.
  const auth = readFileSync(join(dir, 'Auth', 'AuthForm', 'AuthForm.jsx'), 'utf8');
  const hints = literal(auth, 'DEMO_ROLE_HINTS');
  for (const [id, texts] of Object.entries(hints)) {
    const role = ERP_DEMO_ROLES[id];
    if (!role) fail(`erp: demo user ${id} has no role id`);
    const [uk, enTitle] = ROLE_TITLES[role];
    out.push(...guidePassages('erp', `login-${role}`, { uk, en: enTitle }, texts, null, [role], en));
  }
  return out;
}

// ---- build

try {
  const passages = [
    ...(await crmGuides()),
    ...(await erpGuides()),
    ...['crm', 'erp'].flatMap((app) => ['uk', 'en'].flatMap((lang) => parseMarkdown(app, lang))),
  ];
  const ids = new Set();
  for (const p of passages) {
    if (ids.has(p.id)) fail(`duplicate id ${p.id}`);
    ids.add(p.id);
  }
  // Every markdown passage in both languages.
  for (const app of ['crm', 'erp']) {
    const of = (lang) => new Set(passages.filter((p) => p.app === app && p.lang === lang).map((p) => p.id.split(':')[2]));
    const uk = of('uk');
    const en = of('en');
    const odd = [...uk].filter((id) => !en.has(id)).concat([...en].filter((id) => !uk.has(id)));
    if (odd.length) fail(`${app}: passages in one language only: ${odd.join(', ')}`);
  }
  const json = `// Generated by scripts/build-knowledge.mjs – do not edit; run npm run build:knowledge.\nimport type { Passage } from './corpus.js';\n\nexport const CORPUS: Passage[] = ${JSON.stringify(passages, null, 2)};\n`;
  if (check) {
    const current = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
    if (current !== json) fail('lib/help/corpus.generated.ts is out of date – run npm run build:knowledge');
    console.log(`build-knowledge: up to date (${passages.length} passages)`);
  } else {
    writeFileSync(OUT, json);
    console.log(`build-knowledge: ${passages.length} passages written`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
