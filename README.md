# StockFlow

Internal **Inventory & Order Management System** for an e-commerce business. A single-page
application built with **HTML5, Tailwind CSS v4 (CLI), and vanilla ES6 modules** — no frontend
frameworks, no backend, no database. All state persists in the browser under a single
`localStorage` key (`stockflow_v2`). The app **starts empty** — no seed data — and guides
new users with first-run empty states and call-to-action buttons.

## Features

| Module | What it does |
| --- | --- |
| **Dashboard** | Live KPIs computed from current state: Total Products, Total Orders, Total Revenue, Low-Stock, Out-of-Stock counts, Recent Orders, Top-Selling Products. |
| **Products** | Add / edit / delete with validation (unique id, case-insensitive unique SKU, non-negative price/stock/threshold), search by name or SKU, category filter, sort by price or stock. |
| **Inventory** | Manual stock increase/decrease with required reason, low-stock threshold updates, live status classification (`In Stock` / `Low Stock` / `Out of Stock`), full stock movement history. |
| **Orders** | Multi-item order creation with atomic stock deduction, order detail view, search/filter, status transitions (`Pending → Processing → Completed`), idempotent cancellation with one-time stock restoration. |
| **Activity Log** | Newest-first audit trail of every mutation (product create/update/delete, stock adjustment, order create/status change/cancellation) with searchable descriptions. |

Cross-cutting: responsive layouts (375 / 768 / 1280px+), boot skeletons, first-run empty
states with CTAs (dashboard welcome hero, add-product / create-order prompts), smooth
motion (reduced-motion aware), icon sidebar with mobile drawer, toasts with progress bar,
confirmation modals before destructive actions, XSS escaping of all user-provided strings.

## Getting started

**Prerequisites:** Node.js 18+ and npm.

```bash
npm install        # installs @tailwindcss/cli + tailwindcss
npm run build      # compiles src/input.css → css/output.css
```

Because the app uses native ES modules, opening `index.html` via `file://` is blocked by
the browser. Serve the folder with any static server:

```bash
npx serve .
# or: python -m http.server 8080
```

Then open the printed URL (e.g. `http://localhost:3000`).

| Script | Purpose |
| --- | --- |
| `npm run build` | One-shot Tailwind build (required after pulling changes; also runs on Vercel). |
| `npm run dev` | Watch mode — recompiles CSS on change. |
| `npm test` | Runs the Vitest suite — **192 tests / 388 assertions** (see *Testing*). |

### Reset the app

There is no in-app reset action (OQ-5). To wipe your data and return to the empty first-run
state, run in the browser console and reload:

```js
localStorage.removeItem('stockflow_v2');
```

## Business rules (strictly enforced)

- **Products** — unique `id`; unique `sku` (case-insensitive, self-excluding on edit);
  `price`, `stock`, `lowStockThreshold` must be numbers `≥ 0`; search/filter/sort operate on
  copies and never mutate stored order.
- **Inventory** — stock can **never** go below `0` (rejected with no mutation and no
  movement row). Status is derived live: `0 → Out of Stock`, `0 < stock ≤ threshold → Low
  Stock`, otherwise `In Stock`. Every stock change appends to `stockMovements`.
- **Orders** — creation is **atomic**: every line item is validated (existence, integer
  quantity `> 0`, aggregate quantity `≤ stock`) *before* any deduction. Cancellation restores
  stock **once** (`stockRestored` latch; repeat cancels are no-ops). `Completed` is terminal
  (no status change, no cancellation). `Cancelled` can only be reached through the
  cancellation path so restoration can never be bypassed.
- **Dashboard** — every metric is recomputed from current state on render (no cached
  counters). `Cancelled` orders are excluded from revenue and top-selling totals.
- **Activity log** — all seven mutation types append a description + ISO timestamp.
- **Products referenced by active (non-cancelled) orders cannot be deleted**, so stock
  restoration always has a target.

The full invariant checklist lives in [`docs/rules.md` §9](docs/rules.md).

## Architecture

```text
StockFlow/
├── index.html            # SPA shell: left sidebar (icon nav), view panels, modal/toast roots, boot skeletons
├── package.json          # "type": "module", Tailwind CLI + test scripts
├── vercel.json           # buildCommand: "npm run build", outputDirectory: "."
├── src/input.css         # @import "tailwindcss" + @source scanning (index.html, js/**)
├── css/output.css        # generated — gitignored, built on deploy
├── js/
│   ├── app.js            # entry: load state, bind events, commit(), render routing
│   ├── storage.js        # ONLY module touching localStorage: load/save/validation, legacy-key purge
│   ├── products.js       # product CRUD + validation + query helpers (pure, state-first)
│   ├── inventory.js      # stock adjustments, thresholds, status, movement log
│   ├── orders.js         # atomic order creation, transitions, idempotent cancel
│   ├── activity.js       # activity rows (description + ISO timestamp)
│   ├── dashboard.js      # computeMetrics(state) — pure KPI derivation
│   └── ui.js             # DOM rendering, escapeHtml, toasts, confirm modal
├── tests/                # Vitest unit tests (describe → it → AAA → expect)
├── docs/                 # PRD, architecture, rules, design, task plan, memory
└── AI_USAGE.md           # AI collaboration log (prompts, snippets, fixes, tests)
```

**Data flow:** every service function takes `state` first, mutates it in memory, and returns
`{ ok: true, data }` or `{ ok: false, error }`. The UI shows `error` as a toast (never
`alert()`), then calls `commit()` in `app.js`, which serializes state through
`storage.saveState()` and re-renders. All user strings are passed through `escapeHtml()`
before `innerHTML`.

## Data model (`localStorage` key `stockflow_v2`)

```jsonc
{
  "products":       [{ "id", "name", "sku", "category", "price", "stock", "lowStockThreshold" }],
  "orders":         [{ "id", "customerName", "items": [{ "productId", "productName", "quantity", "unitPrice" }],
                       "totalAmount", "status", "stockRestored", "createdAt" }],
  "stockMovements": [{ "id", "productId", "productName", "sku", "delta", "previousStock", "newStock", "reason", "timestamp" }],
  "activities":     [{ "id", "description", "timestamp" }]
}
```

Corrupt or missing data is detected on load and reset to an **empty state** (no seed); the
legacy `stockflow_v1` seeded key is purged on every load. Failed writes (quota/private
mode) degrade to session-only state with a user-facing toast.

## Testing

```bash
npm test        # vitest run
```

Unit tests use **Vitest** with the Arrange → Act → Assert pattern:

```js
import { describe, it, expect } from 'vitest';

describe('adjustStock', () => {
  it('should reject a decrease that would push stock below zero', () => {
    // Arrange
    const state = freshState();
    // Act
    const result = adjustStock(state, 'p1', -20, 'damage');
    // Assert
    expect(result.ok).toBe(false);
    expect(state.products[0].stock).toBe(10);
    expect(state.stockMovements).toHaveLength(0);
  });
});
```

| Suite | Tests | Covers |
| --- | --- | --- |
| `tests/orders.test.mjs` | 63 | Atomic creation (zero-mutation proofs), quantity validation, full transition matrix, idempotent cancel, OQ-1 guard, lifecycle |
| `tests/inventory.test.mjs` | 42 | Non-negative stock invariant, delta/reason validation, status matrix, threshold rules, movement history & arithmetic |
| `tests/products.test.mjs` | 41 | Validation, unique SKU (case-insensitive, self-excluding), CRUD, delete guard, search/filter/sort copy safety |
| `tests/dashboard.test.mjs` | 22 | KPI math, cancelled-order exclusions, dynamic recompute, activity coverage, source audits, empty first-launch state |
| `tests/ui.test.mjs` | 15 | XSS escaping (`escapeHtml`, `statusBadge`), `formatMoney` |
| `tests/storage.test.mjs` | 9 | Corrupt/wrong-shape/missing storage recovery → empty state, legacy v1 purge, quota-failure degradation |

**388 assertions total** — covering every item in the invariant checklist (`docs/rules.md` §9).
Suites run in parallel workers; each exits non-zero on failure.

## Deployment (Vercel)

`vercel.json`:

```json
{ "buildCommand": "npm run build", "outputDirectory": "." }
```

`css/output.css` is gitignored and regenerated during the deploy build, so the repository
never ships stale CSS. Any static host works — the app is 100% client-side.

## Documentation

- [`docs/PRD.md`](docs/PRD.md) — requirements & acceptance criteria
- [`docs/architecture.md`](docs/architecture.md) — technical design
- [`docs/rules.md`](docs/rules.md) — mandatory coding standards & business invariants
- [`docs/design.md`](docs/design.md) — design system & interaction patterns
- [`docs/task.md`](docs/task.md) — phased implementation plan
- [`docs/memory.md`](docs/memory.md) — session progress & lessons learned
- [`AI_USAGE.md`](AI_USAGE.md) — AI collaboration log
