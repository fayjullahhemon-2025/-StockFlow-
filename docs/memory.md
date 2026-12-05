# StockFlow — Project Memory

**Purpose:** Persistent context for AI coding assistants and reviewers. Read this first in any new session before touching code. Update this file when decisions change.

---

## 1. What This Project Is

| | |
|---|---|
| **Name** | StockFlow — Smart Inventory & Order Management System |
| **Type** | Job assessment (Full-stack Developer Intern) — 48-hour deadline |
| **What to build** | Functional internal platform: products, inventory, orders, stock movements, activity log, dynamic dashboard analytics |
| **Not a UI mockup** | Business logic correctness is explicitly required and weighted heavily |
| **Repo root** | `C:\Users\User\Desktop\StockFlow - Job assessment` |
| **Primary inputs** | `description.pdf` (assignment brief), `AGENTS.md` (engineering rules) |
| **This doc set** | `PRD.md`, `architecture.md`, `rules.md`, `design.md`, `task.md`, `memory.md` |

**Evaluation rubric (100 marks):** Dashboard 15 · Products 15 · Inventory 20 · Orders 20 · Activity 10 · UI/UX 10 · Code quality/Git/AI usage 10.
**Priority stated by brief:** functional correctness and code understanding > visual perfection.

---

## 2. Non-Negotiable Constraints (memory hooks)

1. **Stack:** HTML5 + CSS3 via **Tailwind CSS CLI v4** (`src/input.css` → `css/output.css`) + **Vanilla JS ES6+ modules** only.
2. **Persistence:** browser `localStorage` only, single key **`stockflow_v2`** (legacy seeded `stockflow_v1` purged on load). No backend, no DB. **App starts empty - no seed data (prompt #14).**
3. **Forbidden:** React, Next.js, Vue, Svelte, Angular, jQuery, any UI/state framework, **Tailwind Play CDN** (`cdn.tailwindcss.com`).
4. **No real customer PII or credentials** anywhere (the app ships no seed data; any user-entered demo data must be fictional).
5. **Deployment:** Vercel static — `buildCommand: "npm run build"`, `outputDirectory: "."`.
6. **AI usage is mandatory** and must be documented in `AI_USAGE.md` (≥5 prompts, snippets, modifications, tests, one bad AI suggestion + fix).
7. **Submission:** GitHub link + live link + README + AI_USAGE + screenshots.

---

## 3. Business Rules That Break the Build If Violated

> Full detail in `rules.md`. These five are the highest-severity invariants:

| # | Invariant | Trap to avoid |
|---|---|---|
| 1 | **`stock` never `< 0`** — reject any adjustment/order that would | Don't deduct first and check later |
| 2 | **Atomic order creation** — validate ALL items, then deduct ALL; failure = zero mutations | Partial deduction when item #2 fails |
| 3 | **Idempotent cancel** — guard `status !== 'Cancelled' && !stockRestored`, then latch `stockRestored = true` | Restoring stock on every cancel click |
| 4 | **`Completed → Pending` forbidden** | Permissive status dropdown |
| 5 | **Dashboard dynamic only** — compute from `state`; exclude Cancelled from revenue & top-selling | Cached KPI keys in localStorage |

**Status matrix:** `stock === 0` → Out of Stock · `0 < stock ≤ threshold` → Low Stock · `stock > threshold` → In Stock.

**Activity logging required for exactly:** product create/update/delete, stock adjustment, order create, order status change, order cancellation — each with `description` + ISO `timestamp`.

---

## 4. Architecture Decisions (locked)

| Decision | Choice |
|---|---|
| Pattern | SPA, layered: `app.js` orchestrates; services pure; `ui.js` renders; `storage.js` sole localStorage owner |
| Service return shape | `{ ok: true, data }` \| `{ ok: false, error: "user message" }` — **no `alert()` in logic** |
| XSS | `escapeHtml()` on every user string before `innerHTML` |
| Tailwind safety | Never interpolate dynamic class names; use lookup maps |
| State flow | load once → mutate memory → `saveState()` after each success → re-render |
| Order snapshots | `items[].productName` + `unitPrice` copied at creation |
| Order ids | `ORD-1001` style |
| Destructive UX | Confirm modals for product delete + order cancel |
| Bonus (only after core green) | Low-stock banner, CSV export, CSV import, dark mode |

Module contracts: see `architecture.md` §3. File tree: `architecture.md` §2.

---

## 5. Build & Commands

```bash
npm install          # installs tailwindcss + @tailwindcss/cli + vitest (dev)
npm run build        # compiles src/input.css -> css/output.css (required before deploy)
npm run dev          # watch mode (script names per package.json Phase 1 setup)
npm test             # vitest run — 192 tests / 388 assertions in tests/*.test.mjs
```

- `package.json` must keep `"type": "module"`.
- Entry: `<script type="module" src="./js/app.js">`.
- `css/output.css` is **gitignored** (built on Vercel).
- `vitest` is a **devDependency added on developer request** (user prompt #11) for unit testing only — not a UI/state framework, not in the runtime bundle; Vercel only runs `npm run build`.
- Test convention: `describe → it → AAA (Arrange/Act/Assert) → expect` in `tests/*.test.mjs` (`.mjs` = explicit ESM).

---

## 6. Current Progress Snapshot

| Phase | Status |
|---|---|
| Docs (PRD, architecture, rules, design, task, memory) | ✅ Complete (in `docs/`) |
| P1 Scaffold & Tailwind | ✅ Complete — scripts, input.css, index.html shell, vercel.json, .gitignore, 8 module stubs; `npm run build` clean (output.css ~22KB) |
| P2 storage.js | ✅ Complete — seed/load/save, corrupt-JSON recovery, app boot + minimal dashboard KPIs; 17/17 logic tests passed (AC-001/002, FR-003/004, DR-02); seed data later removed - prompt #14 |
| P3 products.js | ✅ Complete — CRUD + validation, search/filter/sort on copies, Products UI (toolbar/table/modal/empty), confirm delete, activity C/U/D, XSS escape; 33/33 tests passed (AC-003…007, AC-022) |
| P4 inventory.js | ✅ Complete — adjustStock (IR-01/04/06), updateThreshold (IR-05), status matrix, movement helper (shared w/ orders + product-edit stock changes), Inventory UI (table, adjust/threshold/history modals, status chips, movements panel); 54/54 tests passed (AC-008…010, IR-01…06, FR-024) |
| P5 orders.js | ✅ Complete — atomic createOrder (validate-all → deduct-all, aggregate dup-rows), status transitions w/ Completed lock, idempotent cancelOrder (alreadyCancelled flag), search/filter, Orders UI (toolbar, table, create modal w/ dynamic items, detail w/ status controls, confirm cancel); 100/100 tests passed (AC-011…017, OR-01…10); OQ-1 implemented (delete blocked while referenced by non-cancelled order) |
| P6 activity + dashboard | ✅ Complete — Activity Log view (newest-first, search, empty states, type dots), dashboard finalized (5th Out-of-Stock KPI per OQ-9, recent-order dates, low-stock badges), logging audit (7 mutation types verified), localStorage confined to storage.js; 43/43 tests passed (AC-018…021, DR-01…05, AR-01…03) |
| P7 polish, AI_USAGE, README, screenshots, deploy | 🟡 Partial — done: responsive/UX pass (boot skeletons FR-075, scrollable tall modals, audits clean: no dynamic Tailwind / forbidden tech / alert / PII), **Vitest migration** (user prompt #11: 6 suites, AAA format, 192 tests/388 expects, `npm test` → `vitest run`, plain-Node scripts deleted), **dark theme + sidebar** (user prompt #12: slate palette everywhere, left sidebar nav with inlined Lucide icons — downloaded at build time, no runtime CDN, KPI icon chips, active nav via unlayered `aria-current` rule to beat utility sort order), **motion + toast + mobile drawer** (user prompt #13: reduced-motion-guarded transitions/animations for views/modals/toasts, toast rebuilt with icon/close/progress-bar/hover-pause, hamburger+X drawer with backdrop/inert/scroll-lock), **empty first-run states + seed removal** (user prompt #14: storage key -> `stockflow_v2` with legacy `stockflow_v1` purge on load, `seedState()` deleted, hero/CTA empty states across all five views incl. dashboard welcome hero, CTA delegation in app.js, storage/dashboard/products tests rewritten, README/architecture/PRD updated), README.md, AI_USAGE.md (14 prompts, snippets, 11 modifications, testing, 2 incorrect-AI examples). Excluded by user: screenshots (T7.25) + deploy (T7.27) |

**Next action:** When requested — T7.25 screenshots (desktop/tablet/mobile + features) and T7.27 Vercel deploy + live link. Everything else for Phase 7 is committed.

---

## 7. Open Decisions (defaults in effect — see PRD §17)

| # | Topic | Default until changed |
|---|---|---|
| OQ-1 | Delete product referenced by active orders | ✅ Implemented in P5 — `deleteProduct` blocked while any non-cancelled order references the product |
| OQ-2 | Recent Orders N | 5 |
| OQ-3 | Currency format | Consistent `$` with 2 decimals |
| OQ-4 | Total Orders counts all statuses | Yes (all) |
| OQ-5 | In-app reset to empty state | No; document clearing storage (`stockflow_v2`) in README |
| OQ-6 | Prune movements/activities | No pruning in MVP |
| OQ-7 | Pending → Completed direct? | Allowed |
| OQ-8 | Cancel a Completed order? | Not allowed (Completed terminal) |
| OQ-9 | Out-of-stock in Low-Stock KPI? | Separate lists/counts |
| OQ-10 | Automated test framework | None required by brief; Vitest adopted later on developer request (dev-only, 192 tests) |
| OQ-11 | Visual theme | ✅ Dark theme + left sidebar with inlined Lucide icons (user prompt #12); icons fetched from unpkg at development time and embedded as static SVG — zero runtime network dependency |

---

## 8. Documentation Map (where to look)

| Question | File |
|---|---|
| Full requirements, FR/AC IDs, acceptance criteria | `PRD.md` |
| Module layout, data flow, contracts | `architecture.md` |
| Business rules, invariant checklist, pseudocode | `rules.md` |
| Visual system, components, breakpoints, microcopy | `design.md` |
| What to do next, order, exit gates, risks | `task.md` |
| Session context, locked decisions, progress | `memory.md` (this file) |
| Engineering constraints from assessment org | `AGENTS.md` |
| Original assignment brief | `description.pdf` (gitignored) |

---

## 9. Session Handoff Checklist

When resuming work:
1. Read `memory.md` (this file) → check §6 progress.
2. Open `task.md` → next incomplete task in current phase.
3. Implement per `architecture.md` contracts; obey `rules.md` invariants.
4. Verify against matching ACs in `PRD.md` §14.
5. Run `npm run build`; commit with clear message.
6. Update §6 of this file when a phase completes.

When making a requirement change:
1. Update `PRD.md` FR/AC first (single source of truth).
2. Propagate to `rules.md` / `architecture.md` / `design.md` / `task.md` as needed.
3. Note the decision in §7 of this file.

---

## 10. AI Collaboration Policy (from brief)

- AI assistants **must** be used; understanding and testing of AI-generated code is **your** responsibility.
- Document in `AI_USAGE.md`: ≥5 meaningful prompts · example AI code · your modifications · how you tested · one incorrect AI suggestion and how you handled it.
- Be ready to explain every line in a technical interview.
- When AI suggests something that violates §3 invariants above, **reject and correct it** — log it as the required "incorrect AI suggestion" example if it happened.
- **Lesson (P5/P7):** AI-written *tests* are untrusted until manually re-derived — two wrong arithmetic expectations (order total 43.25 vs actual 42.75; cancel-restore 13 vs correct 10) would have failed correct code. Always recompute expected values by hand.

---

*Keep this file short and current. It is the on-ramp for every future session.*
