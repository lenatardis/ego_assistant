# ego_assistant

The AI assistant of the Ego ERP and CRM demos ([ERP](https://lenatardis.github.io/ego_ERP_local/), [CRM](https://lenatardis.github.io/ego_CRM_local/)): one Vercel Function that holds the Gemini keys. The apps stay static on GitHub Pages with their mock backend (MSW); the assistant's data lookups run **in the visitor's browser**, against the same mock API the app uses, so it answers from that visitor's own demo data. The function only passes messages between the browser and Gemini, and searches the help.

```
browser (ERP or CRM)                       this function                 Gemini
1. question ── POST /api/chat ──────────▶  limits check
                                           question + tools ───────────▶
                                           ◀───── "call find_orders(…)"
2. ◀── {type: tools, calls, state, token}
3. runs find_orders against MSW
4. ── POST {token, state, results} ─────▶  token + state check
                                           tool results ───────────────▶
                                           ◀──────────────── answer text
5. ◀── {type: answer, text, links}
```

Live at `https://egoassistant.vercel.app/api/chat` (Vercel, Frankfurt), used by both demos on GitHub Pages.

- **Tools** (declared in `lib/tools.ts`, run by the apps – `src/assistant/crmTools.js`, `src/assistant/erpTools.js`):
  - CRM (manager): `find_orders`, `get_order`, `kit_prices`, `stock`.
  - ERP, by role – the same pages the role's menu shows: `crm_bills`, `bank_payments`, `prices` (admin, accountant); `vendors` (admin, accountant, storekeeper); `arrivals` (admin, storekeeper); `stock` (admin, storekeeper, cutter, seamstress, packer); `production` (admin and the three production roles). Gemini only gets the role's tools, and the app refuses any other.
  - Results are ready-made lines in the visitor's language with the pages' own labels; catalog words match in Ukrainian and English.
- **Help search** (`search_help`, run here): a knowledge base per app and language – how the apps work (`knowledge/<app>.<lang>.md`) plus the apps' own page guides and login hints – embedded with `gemini-embedding-2`, kept in Neon (`help_chunks`), ranked by cosine similarity (`MIN_SCORE` 0.60). ERP passages carry roles: each role searches only its own (152 passages in all).
- **Round token** (`lib/token.ts`): a question counts once against the limits; at most 5 Gemini calls per question; the state the browser carries between rounds can't be changed (its hash is signed).
- **Limits** (`lib/limits.ts`, Neon `assistant_requests`): 10 questions per visitor and 30 per address per hour (common to both apps), 100 per app per Google day (free tier: 500 Gemini requests a day per project ÷ up to 5 calls per question). Each app has its own Google project and key. A Gemini 503 / 504 is retried once after 1.5 s.
- **Read only.** Tools are declared here per app and role, run in the app, validated, capped, and never return text people typed.

## API

`POST /api/chat`, JSON, from the demos' origin only.

| Request | Body |
|---|---|
| new question | `{app: "crm" \| "erp", lang: "uk" \| "en", role, visitor, messages: [{role: "user" \| "assistant", text}]}` |
| next round | `{app, lang, role, visitor, token, state, results: [{key, result}]}` – `state` and `token` exactly as received |

Answers: `{type: "answer", text, links: [{page, label}]}` (the app builds a link from its page key) or `{type: "tools", calls: [{key, name, args}], state, token}`. Errors: `403` origin, `400` / `413` / `415` body, `404` off (no key), `409` expired or changed round, `429 {error: "limit", reason: "visitor" | "address" | "daily"}`, `503` busy (try again), `502` unavailable.

## Work

```bash
npm install
npm test                  # PGlite + a fake Gemini
npm run typecheck
npm run build:knowledge   # after editing knowledge/*.md or the apps' guides (needs ../ego_CRM_local, ../ego_ERP_local)
npm run check:knowledge
cp .env.example .env && npm run dev   # local function on :3100, real keys and database
```

Vercel: framework preset "Other", region `fra1` (`vercel.json`), environment variables as in `.env.example` (without `ASSISTANT_TEST_TOOL`); every push to `main` deploys. The tables are created on first use. The apps get the address at build time (`REACT_APP_ASSISTANT_URL` / `VITE_ASSISTANT_URL` in their `deploy.yml`; locally `.env.local`).

After editing a knowledge file or an app's page guides: `npm run build:knowledge`, commit `lib/help/corpus.generated.ts`, push – the first help question after the deploy embeds only the changed passages.
