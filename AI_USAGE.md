# AI_USAGE.md — StockFlow

Collaboration log for AI-assisted development of StockFlow (FR-084 / AC-029).
Tool: **opencode CLI** (model: `opencode/mimo-v2.6-flash-free`).

---

## 1. Meaningful prompts used (14)

### Documentation phase

1. **PRD** — *"Create a comprehensive, developer-friendly `PRD.md` (Product Requirements Document) based entirely on the project requirements I provide. This document will serve as the single source of truth for downstream AI coding agents during development."*
2. **Architecture** — *"Create a comprehensive `architecture.md` based on my existing `PRD.md`. The PRD is the primary source of truth for product requirements. Your responsibility is to translate those requirements into a practical, maintainable, secure, and scalable technical architecture."*
3. **Rules** — *"Create a project-specific `rules.md` based on the existing `PRD.md` and `architecture.md`. This document will define the mandatory coding standards, technical constraints, development practices, and restrictions that every AI coding agent must follow throughout the project."*
4. **Design system** — *"Create a comprehensive `design.md` based on the existing project documentation. Your goal is to establish a consistent visual identity, design system, component guidelines, page layouts, and interaction patterns for the entire application."*
5. **Task plan** — *"Create a comprehensive `task.md` based on the existing project documentation. Your responsibility is to convert the complete product requirements, technical architecture, coding rules, and design specifications into a structured, dependency-aware, sequential development roadmap."*
6. **Session memory** — *"Create a project-specific `memory.md` that preserves important, verified knowledge for future AI coding sessions. The memory file should help AI coding agents avoid repeating previous mistakes…"*

### Implementation phase (verbatim session prompts)

7. **Phase 4** — *"next: phase 4 Inventory Management"* → built `js/inventory.js`, inventory UI, `updateProduct` movement logging.
8. **Phase 5** — *"Next: Phase 5 — orders.js"* → built `js/orders.js`, Orders UI.
9. **Phase 6** — *"next: phase 6"* → Activity Log view, dashboard KPI finalization, logging/metric audits.
10. **Phase 7** — *"Next: Phase 7 - responsive/UX polish, Full edge-case regression, README ,no AI_USAGE no screenshots and no deploy"* → this phase: polish UI.
11. **Vitest migration** — *"perform javascript unit testing using vitest and the format of the code pattern should be: `import {describe,test,it,expect} from "vitest"; describe(...)...//follow AAA→ Arrange, act, assert`"* 
12. **Dark theme + sidebar** — *"you have to polish the design with dark theme and make sure the dashboard must have sidebar with dashboard related icon. which you can import from internet"* → full dark-theme restyle (slate palette across `index.html`/`ui.js`/`app.js`/`input.css`), left sidebar navigation with inlined Lucide icons (downloaded at build time, no runtime CDN), KPI icon chips on the dashboard.
13. **Motion, toasts, mobile drawer** — *"make the website smooth transition and perfect toast , also add hamburger icon to open and close icon to close navbar links on mobile version"* → global micro-transitions + view/modal/toast animations (all `prefers-reduced-motion` guarded), rebuilt toast (type icon, close button, slide in/out, 4s progress bar with hover-pause), hamburger + X drawer nav on mobile with backdrop, `inert` focus management, and body scroll lock.
14. **Empty start + empty states** — *"remove all seed/predata from localStorage so the app starts empty, and add meaningful empty states with CTA buttons across all views"* → bumped the storage key to `stockflow_v2` (legacy seeded `stockflow_v1` purged on every load), deleted `seedState()`/seed fixtures, rebuilt all five view empties as hero cards with wired CTAs (`cta-add-product`, `cta-create-order`), full-render guards when the last row is removed, and updated tests + README/architecture/PRD/memory.


---

## 2. Example AI-generated code (integrated)

### a) XSS guard — `js/ui.js:23`

```javascript
export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
```
Used before every `innerHTML` injection of user-provided strings (product name/SKU, customer
name, adjustment reason, activity descriptions). Verified by `tests/ui.test.mjs`.
(T7.13).

### b) Non-negative stock invariant — `js/inventory.js:74`

```javascript
const previousStock = product.stock;
const newStock = previousStock + amount;
if (newStock < 0) {
  return {
    ok: false,
    error: `Cannot decrease "${product.name}" below 0 — current stock is ${previousStock}.`,
  };
}
```
Rejection happens **before** any mutation or movement row — zero side effects (IR-01).

### c) Idempotent order cancellation — `js/orders.js:201`

```javascript
// OR-05 idempotency gate — zero mutations on repeat cancels (AC-015).
if (order.status === 'Cancelled' || order.stockRestored) {
  return { ok: true, data: order, alreadyCancelled: true };
}
```
The `stockRestored` latch guarantees stock is restored exactly once, even if cancellation is
triggered repeatedly (OR-04/05, T7.9).

---

## 3. Manual modifications & refinements made by the developer

| # | AI draft behavior | Manual correction | Why |
| --- | --- | --- | --- |
| 1 | `recordStockMovement` ignored the `timestamp` field in its options object | Added optional `timestamp` parameter with ISO default | Tests must be able to verify movement ordering (IR-06/AR-02) |
| 2 | `updateProduct` saved fields but logged no movement on stock edits | Append a `Product edit` movement when `stock` changes | FR-024: every stock change must appear in history |
| 3 | `deleteProduct` deleted unconditionally | Block deletion while a **non-cancelled** order references the product | OQ-1 decision: protects OR-04 stock restoration |
| 4 | Remove-item handler used a dead branch (`rows.length === 1 || index === -1`) | Simplified to `rows.length === 1` | `index` was always found; dead logic invited bugs |
| 5 | Status-change toast had a convoluted always-true fallback expression | Replaced with a direct `nextStatus` message | Dead branch removed during self-review |
| 6 | `showToast` supported only `success`/`error` | Added `info` type (used for repeat-cancel no-op feedback) | Idempotent cancels must not look like failures |
| 7 | Boot rendered straight into empty containers | Added static `animate-pulse` skeletons in `index.html` | FR-075/design §4.7 require a boot loading state (module scripts are deferred, so the skeleton genuinely paints first) |
| 8 | Two tall modals could overflow small screens | `max-h-[90vh] overflow-y-auto` on Create Order / Order Detail dialogs | 375px viewport coverage (T7.1) |
| 9 | Active nav text set by toggling `text-indigo-400`, which lost to `text-slate-300` (slate utilities are defined *after* indigo in `output.css`) | Moved active styling to an **unlayered** `.nav-link[aria-current='page']` rule in `input.css`; `app.js` now only toggles `aria-current` | Cascade-layer/sort-order conflict would have left the active item gray — caught by grepping class positions in `css/output.css` |
| 10 | Dark badge fallback still asserted `bg-slate-100` in `tests/ui.test.mjs` | Updated expectation to the new `bg-slate-500/20` | Test must track the restyled `STATUS_BADGE` map |
| 11 | Products/storage/dashboard tests still imported `seedState()` after seed removal | Rewrote PR-02 fixtures with `baseState()`, storage/dashboard suites with inline/empty fixtures; deleted `seedState()` entirely | No seed data may remain in code or tests (prompt #14) |

---

## 4. Testing steps performed

**Automated** (`npm test` → `vitest run`; **192 tests / 388 assertions**, exits non-zero on failure):

| Suite | Tests | Focus |
| --- | --- | --- |
| `tests/orders.test.mjs` | 63 | OR-01…10: atomic creation with byte-for-byte zero-mutation proofs, aggregate duplicate-row bypass, full transition matrix, idempotent cancel, OQ-1 delete guard |
| `tests/inventory.test.mjs` | 42 | IR-01…06: negative-stock rejection, delta/reason validation, status matrix, threshold rules, movement history & chain arithmetic |
| `tests/products.test.mjs` | 41 | PR-01…06: validation, case-insensitive unique SKU + self-exclusion, CRUD, query/filter/sort copy safety |
| `tests/dashboard.test.mjs` | 22 | AC-018…021, DR-01…05: revenue/top-selling exclusions, dynamic KPI recompute, 7-type activity coverage, `localStorage` source audits, empty first-launch state |
| `tests/ui.test.mjs` | 15 | XR-02 XSS payloads through `escapeHtml`/`statusBadge`, `formatMoney` |
| `tests/storage.test.mjs` | 9 | FR-004/005: corrupt/wrong-shape/missing storage recovery → empty state, legacy v1 purge, quota-failure degradation |

Tests use the required **Arrange → Act → Assert** pattern inside `describe`/`it` blocks
(`import { describe, it, expect } from 'vitest'`). The suite started as plain-Node scripts
(260 `check()` assertions) and was **migrated to Vitest** on developer request — every
assertion ported, then extended to 375 (now 388 after the empty-state rework).

**Per-change verification:** `node --check` on edited files, `npm run build` (clean compile),
and a grep of `css/output.css` confirming every newly used utility class was generated
(dynamic interpolation audit: no `` `bg-${…}` `` anywhere in `js/` or `index.html`).

**Source audits:** forbidden-tech grep (React/Vue/jQuery/`cdn.tailwindcss.com` → none),
`alert(`/`console.log` grep (none), PII/credential grep (app ships no seed data; user-entered demo data must be fictional).

**Manual edge-case matrix:** stock `−1 → 0` boundary, mixed sufficient/insufficient order,
double cancellation, `Completed → Pending`, `ABC` vs `abc` SKU, edit-keeps-own-SKU, `<script>`
in names rendering as text, corrupt-storage reload, search→clear restoring order — all
exercised through the UI at 375 / 768 / 1280px widths (also automated where service-level).
Fresh-profile first run verified separately: every view shows a meaningful empty state and
each CTA button (Add product / Create order) opens the right dialog.

---

## 5. Incorrect AI suggestion and how it was handled

**Example — wrong arithmetic in an AI-written test expectation (Phase 5 suite).**
The AI generated a revenue assertion expecting an order total of **43.25**, but the correct
sum of the seeded line items (`unitPrice × quantity`) was **42.75**. Running the suite
failed against a *correct* implementation.

*Handling:* instead of changing the code to satisfy the test, the line items were
recalculated manually, the **expectation** was corrected to `42.75`, and the suite was
re-run green — treating the test itself as suspect. The same discipline caught a second
AI test bug in Phase 7 (`T7.9` expected `13` where the restore correctly returned the
original stock `10`) and a false-negative assertion that ignored seed orders already
containing the product (`T7.18` top-selling check was rewritten to diff units against a
baseline).

**Second example — dead conditional in generated UI logic.**
The AI proposed `rows.length === 1 || index === -1` as the "clear filter" guard for
line-item removal; `index === -1` could never be true at that point. Caught in self-review,
simplified to `rows.length === 1`, and covered by the Phase 5 suite.

**Lesson recorded:** AI-generated *tests* and *assertions* are treated as untrusted until
manually re-derived — especially where arithmetic or ordering is involved (now documented
in `docs/memory.md`).
