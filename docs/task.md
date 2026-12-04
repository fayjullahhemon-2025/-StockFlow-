# StockFlow — Task Plan & Implementation Roadmap

**Time budget:** 48 hours from receipt of assignment (`description.pdf` §8).
**Ordering rule:** Phases are strictly sequential — lower-level data models and business invariants must be verified before dependent modules are built (`AGENTS.md` §2).
**Traceability:** Each task maps to PRD FR/AC IDs and rules IDs.

---

## 0. Phase Overview (Gantt-style)

```
H0────H6────H12────H18────H24────H30────H36────H42────H48
 │ P1 │ P2  │  P3   │  P4   │  P5   │  P6   │  P7  │ Polish│
 │Scaf│State│ Product│Inventory│ Orders│Dash+Act│Docs  │Submit │
```

| Phase | Title | Est. window | Exit criteria |
|---|---|---|---|
| P1 | Scaffold & Tailwind CLI | H0–H3 | `npm run build` compiles cleanly |
| P2 | State & persistence | H3–H7 | Seed + load/save + corrupt recovery works |
| P3 | Product management | H7–H13 | AC-003…007 pass |
| P4 | Inventory management | H13–H19 | AC-008…010 pass (non-negative stock) |
| P5 | Order management | H19–H27 | AC-011…017 pass (atomic + idempotent) |
| P6 | Activity log & dashboard | H27–H32 | AC-018…021 pass |
| P7 | UI polish, tests, docs, submit | H32–H48 | AC-022…030 pass; submission complete |

**Buffer rule:** If behind at H32, cut all bonus features (F11–F14) immediately; core correctness beats visual perfection (`description.pdf` §8).

---

## Phase 1 — Project Scaffold & Tailwind CLI Setup

| ID | Task | Done when | Refs |
|---|---|---|---|
| T1.1 | Configure `package.json`: `"type": "module"`, scripts `dev`/`build` for `@tailwindcss/cli` (`-i src/input.css -o css/output.css`, dev adds `--watch`) | `npm run build` exits 0 | FR-080, FR-081 |
| T1.2 | Create `src/input.css` with `@import "tailwindcss";` + `@theme`/`@layer` hooks | File exists; import valid for v4 | FR-080 |
| T1.3 | Create base `index.html`: meta viewport, title StockFlow, nav shell, view containers, modal root, toast root, `<script type="module" src="./js/app.js">` | Page opens; script loads without 404 | FR-070, FR-081 |
| T1.4 | Finalize `.gitignore`: `node_modules/`, `css/output.css`, `.env`, `.DS_Store` (+ existing entries) | Matches AGENTS §3 | FR-083 |
| T1.5 | Create `vercel.json`: `{ "buildCommand": "npm run build", "outputDirectory": "." }` | Valid JSON | FR-082 |
| T1.6 | Create stub `js/*.js` modules (empty exports) matching repo layout | All 8 files exist | architecture §2 |
| T1.7 | Commit scaffold to Git with clear message | Clean `git status` | — |

**Exit gate:** `npm run dev` watches and rebuilds; `css/output.css` generated; blank shell renders.

---

## Phase 2 — Core State & `localStorage` Persistence (`js/storage.js`)

| ID | Task | Done when | Refs |
|---|---|---|---|
| T2.1 | Define `STORAGE_KEY = 'stockflow_v1'` and default empty state shape | Shape matches PRD §11 | FR-001 |
| T2.2 | Implement `seedState()` with realistic non-PII products (varied categories, mixed stock levels incl. low/out), sample orders (mixed statuses incl. one cancelled), matching stockMovements, activities | First launch shows data; AC-001 | FR-002, XR-04 |
| T2.3 | Implement `loadState()` with `try/catch`: missing → seed; corrupt JSON → reseed + flag; valid → parse | AC-001, AC-002; FR-004 | FR-003 |
| T2.4 | Implement `saveState(state)` with `try/catch` (quota/private mode) returning success/failure | Failure returns `{ ok:false }` without throw to UI | FR-003 |
| T2.5 | Wire `app.js` boot: `loadState()` → in-memory `state` → initial Dashboard render | Reload preserves data | AC-002 |
| T2.6 | **Manual test:** seed, add raw bad JSON to key, reload, verify recovery | Documented in notes | FR-004 |

**Exit gate:** AC-001, AC-002 pass.

---

## Phase 3 — Product Management (`js/products.js` + Product UI)

| ID | Task | Done when | Refs |
|---|---|---|---|
| T3.1 | Implement validation helper (name, sku, category, price/stock/threshold ≥ 0, integer rules) | Unit-style manual checks | PR-03…05 |
| T3.2 | `createProduct` — unique id + case-insensitive unique sku; return `{ ok, data\|error }` | AC-003, AC-004 | FR-010, PR-01…02 |
| T3.3 | `updateProduct` — self-excluding sku uniqueness; patch only allowed fields | AC-005 | FR-011, PR-02 |
| T3.4 | `deleteProduct` — remove by id (confirmation handled in UI) | AC-023 (with UI) | FR-012 |
| T3.5 | `searchProducts` (name/sku, case-insensitive), `filterByCategory`, `sortProducts` on copies | AC-007 | FR-014…017, PR-06 |
| T3.6 | Products view UI: toolbar, table, Add/Edit modal, empty states | Renders seed products | FR-070, FR-075 |
| T3.7 | Wire events in `app.js`; toasts on success/error; confirm modal for delete | AC-003, AC-023, AC-024 | XR-01, XR-05 |
| T3.8 | Log activities on create/update/delete via `activity.js` stub | Activity rows appear | FR-018, AR-01 |
| T3.9 | Escape all product fields in `ui.js` (`escapeHtml`) | AC-022 | XR-02 |
| T3.10 | **Manual test matrix:** duplicate sku, negative price, edit-self sku, search/filter/sort stability | All pass | AC-004…007 |

**Exit gate:** AC-003…007, AC-022 pass. Commit.

---

## Phase 4 — Inventory Management (`js/inventory.js` + Inventory UI)

| ID | Task | Done when | Refs |
|---|---|---|---|
| T4.1 | `getStockStatus(product)` implementing the three-way matrix | AC-010 | IR-02 |
| T4.2 | `adjustStock(id, delta, reason)` — integer delta, reject if `newStock < 0`, append movement + activity | AC-008, AC-009 | IR-01, IR-03…06 |
| T4.3 | `updateThreshold(id, threshold)` — integer ≥ 0 | Threshold changes status live | IR-05 |
| T4.4 | Inventory UI: list with status badges, Adjust modal (amount + reason + new-stock preview), threshold editor | Usable end-to-end | FR-026 |
| T4.5 | Stock adjustment history panel (stockMovements, newest first) | History visible | FR-024, FR-026 |
| T4.6 | Status filter chips (All / In / Low / Out) + search | Filters work | FR-023 |
| T4.7 | **Invariant tests:** decrease below 0; delta 0/non-integer; threshold −1; movement arithmetic `prev+delta=new` | All rejected/consistent | IR-01, IR-06 |

**Exit gate:** AC-008…010 pass. **Critical gate: non-negative stock verified.** Commit.

---

## Phase 5 — Order Management (`js/orders.js` + Order UI)

| ID | Task | Done when | Refs |
|---|---|---|---|
| T5.1 | `createOrder` Phase A — validate all items (existence, qty > 0, qty ≤ stock) with **zero mutations** on failure | AC-011, AC-013 | OR-01…03 |
| T5.2 | `createOrder` Phase B — deduct stock, append movements, create order (`Pending`, `stockRestored:false`), compute `totalAmount`, log activity | AC-012 | OR-01, OR-07…09 |
| T5.3 | `updateOrderStatus` — legal transitions; **hard block Completed → Pending** | AC-016, AC-017 | OR-06 |
| T5.4 | `cancelOrder` — idempotency gate (`status !== 'Cancelled' && !stockRestored`); restore stock once; latch flag; movements + activity | AC-014, AC-015 | OR-04, OR-05 |
| T5.5 | `searchOrders` / status filter | Works on copies | FR-035 |
| T5.6 | Orders UI: toolbar, table, status badges, detail view | Navigable | FR-034…035 |
| T5.7 | Create Order modal: customer, dynamic line items (product select + qty), live total, per-item errors | AC-011…013 | FR-030…033 |
| T5.8 | Confirm modal for cancel with restore copy; block/hide cancel on Completed | AC-014, AC-023 | OR-10, XR-05 |
| T5.9 | **Adversarial tests:** double-click cancel; cancel twice; one-of-two items insufficient; qty 0; qty −2; Completed→Pending attempt | AC-011, AC-015, AC-016 | OR-01…06 |

**Exit gate:** AC-011…017 pass. **Critical gate: atomicity + idempotency + status lock verified.** Commit.

---

## Phase 6 — Activity Log & Dynamic Dashboard

| ID | Task | Done when | Refs |
|---|---|---|---|
| T6.1 | Finalize `logActivity(state, description)` (id + ISO timestamp) | Called from all services | AR-01…02 |
| T6.2 | Audit coverage: product C/U/D, stock adjust, order create, status change, cancel all log | AC-021 | AR-01 |
| T6.3 | Activity view: newest-first list, empty state, optional filter | AC-021 | FR-051 |
| T6.4 | `computeMetrics(state)`: totals, revenue (exclude Cancelled), low-stock list, recent orders, top-selling (exclude Cancelled) | AC-018…020 | DR-01…05 |
| T6.5 | Dashboard UI: KPI cards, recent orders table, top-selling list, low-stock panel | Live updates after mutations | FR-060…064 |
| T6.6 | Verify **no** dashboard data written to separate `localStorage` keys | Key audit | DR-01 |
| T6.7 | **Metric tests:** cancel order → revenue drops; re-add product → Total Products increments; top-selling excludes cancelled qty | AC-018…020 | DR-02…03 |

**Exit gate:** AC-018…021 pass. Commit.

---

## Phase 7 — UI/UX Polish, Edge-Case Testing & Documentation

### 7A — UX polish (parallelizable)
| ID | Task | Refs |
|---|---|---|
| T7.1 | Responsive pass at 375 / 768 / 1280: nav, KPIs, tables (`overflow-x-auto`), modals | AC-026, FR-076 |
| T7.2 | Empty states for all lists; loading state on boot; toast system consistent | AC-025, FR-075, FR-072 |
| T7.3 | Confirmation modals: delete product, cancel order (focus safe action) | AC-023, XR-05 |
| T7.4 | Focus rings, labels, `aria-live` on toasts, badge text labels | NFR-07…08 |
| T7.5 | Audit: no dynamic Tailwind interpolation; all classes present in `output.css` | AC-027, FR-077 |
| T7.6 | Audit: no forbidden tech / Play CDN / real PII | AC-028, AC-030, XR-03…04 |

### 7B — Full regression (edge cases)
| ID | Case | Expected |
|---|---|---|
| T7.7 | Stock decrease below 0 | Rejected; stock unchanged |
| T8.8 | Order with mixed sufficient/insufficient items | Whole order rejected; zero mutations |
| T7.9 | Cancel order twice (or double-click) | Stock restored exactly once |
| T7.10 | Completed → Pending | Blocked with error |
| T7.11 | Duplicate SKU case variants (`ABC` / `abc`) | Rejected |
| T7.12 | Edit product keeping own SKU | Allowed |
| T7.13 | XSS payload in product name / customer name | Rendered as text |
| T7.14 | Corrupt `stockflow_v1` | Reseed/recover; no crash |
| T7.15 | `localStorage` write failure (simulate) | Error toast; session continues |
| T7.16 | Search/filter/sort then clear | Original order intact |
| T7.17 | Cancel already-cancelled order | Info toast; no stock change |
| T7.18 | Dashboard after each mutation | KPIs correct without reload |

### 7C — Bonus (ONLY if all core gates green)
| ID | Task | Priority |
|---|---|---|
| T7.19 | Smart low-stock alerts banner (FR-090) | Could |
| T7.20 | CSV export reports (FR-091) | Could |
| T7.21 | CSV product import w/ validation (FR-092) | Could |
| T7.22 | Dark mode (FR-093) | Could |

### 7D — Documentation & submission
| ID | Task | Done when | Refs |
|---|---|---|---|
| T7.23 | `README.md`: setup (`npm install`, `npm run build`/`dev`), features, business rules, architecture, deploy notes | Reviewer can run from clone | FR-084 |
| T7.24 | `AI_USAGE.md`: ≥5 meaningful prompts, AI snippets, manual modifications, testing steps, ≥1 incorrect AI suggestion + fix | All 5 required elements present | FR-084, rubric |
| T7.25 | Capture screenshots → `screenshots/`: desktop, tablet, mobile + feature shots (dashboard, products, inventory, orders, activity) | Required for submission | FR-085 |
| T7.26 | Final `npm run build`; verify `output.css`; fix any lint/console errors | Clean build | FR-080 |
| T7.27 | Push to GitHub; enable Vercel deploy; verify live URL | Live link works | Brief §6 |
| T7.28 | Self-review against evaluation rubric (100 marks) + invariant checklist (`rules.md` §9) | Checklist all checked | §18 PRD |
| T7.29 | Prep talking points for technical interview (why atomicity, idempotency, XSS, Tailwind CLI) | Ready to explain | Brief §8 |

**Final exit:** All Must-Have ACs pass; submission artifacts (repo, live link, README, AI_USAGE, screenshots) complete before H48.

---

## Task Dependency Graph

```
T1.* ──► T2.* ──► T3.* ──► T4.* ──► T5.* ──► T6.* ──► T7.1–7.18 ──► T7.23–7.29
                      │                │
                      └── activity stubs feed T6
                                              │
                                       T7.19–7.22 (bonus, optional)
```

---

## Definition of Done (per phase)

1. Code implemented per module contract (`architecture.md` §3).
2. Relevant ACs from `PRD.md` §14 manually verified and noted.
3. Relevant invariants from `rules.md` §9 checked.
4. No `console.log` debris; no `alert()` in services; `escapeHtml` applied.
5. `npm run build` succeeds.
6. Git commit with descriptive message.

---

## Risk Register

| Risk | Likelihood | Mitigation |
|---|---|---|
| Time overrun on UI polish | High | Cut bonus features; reuse component patterns; prioritize ACs |
| Breaking stock invariants while adding features | Medium | Re-run `rules.md` checklist after each phase |
| Double-submit races (cancel/create) | Medium | Disable buttons during submit + logic-level guards (OR-05) |
| Tailwind classes missing from build | Medium | Lookup maps only; visual QA each breakpoint |
| localStorage quota with large movement history | Low | Catch write errors; document (no pruning in MVP) |
| Forgetting activity logging on a path | Medium | T6.2 audit table lists all seven mutation types |
