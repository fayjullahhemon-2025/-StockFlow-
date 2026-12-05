# Product Requirements Document

**Product:** StockFlow — Smart Inventory & Order Management System
**Version:** 1.0 (MVP)
**Status:** Confirmed for implementation
**Sources:** `description.pdf` (assignment brief), `AGENTS.md` (engineering constraints)
**Date:** 2026-12-04

---

## 1. Product Overview

### 1.1 Product Name
**StockFlow** — Smart Inventory & Order Management System

### 1.2 Product Description
StockFlow is a client-side, single-page internal platform for an e-commerce business that lets an administrator manage products, monitor inventory, process customer orders, track stock movements, and view basic business analytics. All data persists in the browser via `localStorage`. There is no backend server.

### 1.3 Product Vision
Give a small e-commerce operation one lightweight, dependency-free tool where stock never silently goes negative, every order mutation is auditable, and business numbers on the dashboard always reflect live application state.

### 1.4 Main Objectives
1. Deliver a functional inventory and order management system (not a UI mockup) with correct business logic.
2. Enforce stock invariants: non-negative stock, atomic order deduction, idempotent cancellation, locked Completed status.
3. Provide dynamic dashboard analytics computed from current application state.
4. Record an activity log (description + ISO timestamp) for every meaningful mutation.
5. Ship a responsive, accessible UI (desktop, tablet, mobile) with loading, empty, error, and success states.
6. Document AI usage in `AI_USAGE.md` and submit via Git/GitHub with a live Vercel deployment.

### 1.5 Project Scope
**In scope (MVP):** Dashboard, Product Management, Inventory Management, Order Management, Activity Log, responsive UI/UX, `localStorage` persistence, README, AI_USAGE.md, screenshots, Vercel static deployment.

**Optional (bonus):** Smart low-stock alerts, CSV export for reports, CSV product import, dark mode.

**Out of scope:** See Section 15.

---

## 2. Problem Statement

### 2.1 Problems Being Solved
- Stock levels are tracked informally (spreadsheets, memory), so inventory drifts and goes negative.
- Orders are recorded without validating or deducting stock, causing oversells.
- Cancelling orders is error-prone; repeated cancels double-restore stock.
- There is no audit trail of who changed what and when.
- Business owners lack a live view of revenue, low-stock items, and top sellers.

### 2.2 Existing Pain Points
- Manual stock bookkeeping with no invariant enforcement.
- No structured order lifecycle (Pending → Processing → Completed / Cancelled).
- No separation between business logic and UI, making correctness hard to verify.
- No dynamic analytics; numbers go stale or are hardcoded.

### 2.3 Expected Outcomes
- Stock can never become negative through any manual adjustment or order path.
- Order creation atomically validates and deducts stock across all line items.
- Order cancellation restores stock exactly once, regardless of how many times it is triggered.
- Completed orders cannot regress to Pending.
- Every mutation is logged with description and timestamp.
- Dashboard KPIs are always computed from live state (Cancelled orders excluded from revenue and top-selling totals).

---

## 3. Target Users

### 3.1 User Personas

| Persona | Description | Needs |
|---|---|---|
| **Store Administrator (primary, only role)** | Internal staff member of a small e-commerce business who manages the product catalog, fulfills orders, and checks business health daily. | Fast CRUD for products, safe stock adjustments, order lifecycle management, glanceable dashboard, trustworthy audit log. |
| **Reviewer / Technical Interviewer** | Assessor reviewing the submission. | Clear code structure, documented AI usage, demonstrable business-rule correctness, working live deployment. |

### 3.2 User Needs
- Add, edit, delete, search, filter, and sort products without corrupting stock data.
- Increase/decrease stock safely with visible history of every adjustment.
- Create multi-item customer orders that respect available stock.
- Update order status through a safe lifecycle and cancel orders without double-restoring stock.
- See live dashboard metrics and recent activity at a glance.
- Use the system on mobile, tablet, and desktop.

### 3.3 User Expectations
- Immediate feedback (toasts) on success and failure.
- Confirmation dialogs before destructive actions (product deletion, order cancellation).
- Empty and loading states instead of blank screens.
- No real customer PII or credentials anywhere in the product.

---

## 4. User Roles & Permissions

StockFlow is a single-role, single-user internal tool. There is no authentication system in the MVP (no backend, `localStorage` only).

| Role | Definition | Permissions | Restrictions |
|---|---|---|---|
| **Admin (only role)** | Any user who opens the deployed application in their browser. | Full CRUD on products; all stock adjustments; create/view/search/filter orders; update status; cancel orders; view dashboard, activity log, stock movements. | Cannot violate business rules (negative stock, double restoration, Completed → Pending). Cannot access other browsers' `localStorage` (browser isolation is the only boundary). |

**Role-based access rules:**
- FR: No login, signup, or password flows in MVP (`TBD` — see Open Questions if auth is later required).
- FR: No multi-tenant or per-user data separation; data is per-browser-origin.
- FR: Never hardcode fake or real customer PII or credentials (forbidden by `AGENTS.md`).

---

## 5. Core Features

| ID | Feature | Priority | Dependencies |
|---|---|---|---|
| F1 | Project scaffold & Tailwind CLI setup | **Must Have** | None |
| F2 | Core state & `localStorage` persistence (`storage.js`) | **Must Have** | F1 |
| F3 | Product management (CRUD, search, filter, sort, validation) | **Must Have** | F2 |
| F4 | Inventory management (adjustments, thresholds, status, history) | **Must Have** | F3 |
| F5 | Order management (create, view, search, status, cancel) | **Must Have** | F4 |
| F6 | Activity log (automatic logging on all mutations) | **Must Have** | F3, F4, F5 |
| F7 | Dynamic dashboard (KPIs, recent orders, top sellers) | **Must Have** | F3, F5 |
| F8 | UI/UX polish (responsive, empty/loading states, toasts, confirm modals) | **Must Have** | F1–F7 |
| F9 | Documentation (`README.md`, `AI_USAGE.md`) & screenshots | **Must Have** | F8 |
| F10 | Vercel static deployment + Git/GitHub submission | **Must Have** | F9 |
| F11 | Smart low-stock alerts banner | Could Have (bonus) | F4, F7 |
| F12 | CSV export for reports | Could Have (bonus) | F7 |
| F13 | CSV product import | Could Have (bonus) | F3 |
| F14 | Dark mode | Could Have (bonus) | F1 |

**Feature descriptions:**
- **F1:** Configure `package.json` (`"type": "module"`, `dev`/`build` scripts for `@tailwindcss/cli`), `.gitignore`, `vercel.json`, `src/input.css`, base `index.html`; verify `css/output.css` compiles.
- **F2:** Unified `stockflow_v2` schema (`products`, `orders`, `stockMovements`, `activities`); safe `loadState()`/`saveState()` with `try/catch`; empty state on first launch (no seed - developer request, prompt #14).
- **F3:** Add/Edit/Delete products; search by name/SKU; category filter; sort by price/stock; validation of unique `id`, case-insensitive unique `sku`, non-negative `price`, `stock`, `lowStockThreshold`.
- **F4:** Manual stock ±, threshold updates, status classification (`In Stock` / `Low Stock` / `Out of Stock`), stock adjustment history; enforce `stock >= 0`.
- **F5:** Multi-item order creation with atomic stock deduction; order detail view; search/filter; status transitions blocking `Completed → Pending`; idempotent cancellation via `stockRestored` flag.
- **F6:** Log `description` + ISO `timestamp` for product create/update/delete, stock adjustment, order create, status change, cancellation.
- **F7:** Compute Total Products, Total Orders, Total Revenue, Low-Stock Products, Recent Orders, Top-Selling Products dynamically from `state`; exclude Cancelled orders from revenue and top-selling.
- **F8:** Responsive layouts (375px / 768px / 1280px+), empty/loading states, toasts, confirmation modals for destructive actions.

**Dependencies:** F2 blocks everything; F4 requires F3; F5 requires F4; F6/F7 require F3–F5; F8 progressively covers F1–F7; F9–F10 come last.

---

## 6. Functional Requirements

### 6.1 State & Persistence
| ID | Requirement |
|---|---|
| **FR-001** | The system SHALL store all application state under the single `localStorage` key `stockflow_v2` as a JSON object with collections `products`, `orders`, `stockMovements`, `activities`. |
| **FR-002** | On first launch (no stored key), the system SHALL start with an **empty state** for all four collections (no seed data - developer request supersedes the original seed requirement); first-run empty states with CTA buttons guide the user. |
| **FR-003** | `loadState()` and `saveState()` SHALL wrap all `localStorage` access in `try/catch` and fall back safely (empty state on unreadable/missing data; surface a user-visible error toast on write failure without crashing). |
| **FR-004** | Corrupt or partially invalid JSON in `stockflow_v2` SHALL NOT crash the app; the system SHALL recover with an empty state (seed data removed by developer request). |

### 6.2 Product Management
| ID | Requirement |
|---|---|
| **FR-010** | The system SHALL allow creating a product with fields: `id` (unique), `name`, `sku` (unique, case-insensitive), `category`, `price` (number ≥ 0), `stock` (integer ≥ 0), `lowStockThreshold` (integer ≥ 0). |
| **FR-011** | The system SHALL allow editing a product; the SKU uniqueness check SHALL exclude the product being edited. |
| **FR-012** | The system SHALL allow deleting a product after explicit user confirmation. |
| **FR-013** | The system SHALL reject product saves when `id` is not unique, `sku` collides case-insensitively with another product, or `price`/`stock`/`lowStockThreshold` are negative or non-numeric, returning `{ ok: false, error }`. |
| **FR-014** | The system SHALL support search by product `name` and `sku` (case-insensitive substring match). |
| **FR-015** | The system SHALL support filtering the product list by `category`. |
| **FR-016** | The system SHALL support sorting by `price` and by `stock` (ascending and descending). |
| **FR-017** | Search, filter, and sort SHALL operate on shallow copies (`[...products]`) and SHALL NOT mutate the stored array order. |
| **FR-018** | Product creation, update, and deletion SHALL each append an activity log entry. |

### 6.3 Inventory Management
| ID | Requirement |
|---|---|
| **FR-020** | The system SHALL allow manually increasing a product's stock by a positive integer amount. |
| **FR-021** | The system SHALL allow manually decreasing a product's stock by a positive integer amount, rejecting any adjustment that would make `stock < 0`. |
| **FR-022** | The system SHALL allow updating a product's `lowStockThreshold` (integer ≥ 0). |
| **FR-023** | The system SHALL classify stock status as: `Out of Stock` when `stock === 0`; `Low Stock` when `stock > 0 && stock <= lowStockThreshold`; `In Stock` when `stock > lowStockThreshold`. |
| **FR-024** | Every stock change (manual or order-driven) SHALL append a record to `stockMovements` containing `id`, `productId`, `productName`, `sku`, `delta`, `previousStock`, `newStock`, `reason`, `timestamp` (ISO). |
| **FR-025** | Manual stock adjustments SHALL append an activity log entry. |
| **FR-026** | The inventory view SHALL display current stock, status, threshold, and the stock adjustment history for each product. |

### 6.4 Order Management
| ID | Requirement |
|---|---|
| **FR-030** | The system SHALL allow creating an order with `customerName`, a non-empty `items` array (`productId`, `productName`, `quantity` integer > 0, `unitPrice` ≥ 0), computed `totalAmount`, `status: 'Pending'`, `stockRestored: false`, `createdAt` (ISO), and unique `id` (format e.g. `ORD-1001`). |
| **FR-031** | Order creation SHALL validate ALL line items for sufficient stock (`quantity <= product.stock` and `quantity > 0`) BEFORE deducting any stock (atomic validation). |
| **FR-032** | If any line item fails validation, the system SHALL reject the order with `{ ok: false, error }` and SHALL NOT mutate any product stock or create partial records. |
| **FR-033** | On successful creation, the system SHALL deduct each item's `quantity` from the corresponding product's `stock`, append a `stockMovements` record per product, and append an activity log entry. |
| **FR-034** | The system SHALL provide an order detail view listing all line items, quantities, unit prices, total, status, and timestamps. |
| **FR-035** | The system SHALL support searching and filtering orders (e.g., by customer name, order id, status). |
| **FR-036** | The system SHALL support status transitions among `Pending`, `Processing`, `Completed`, `Cancelled`, strictly blocking `Completed → Pending`. |
| **FR-037** | Cancelling a non-cancelled order SHALL restore each item's `quantity` to the corresponding product's `stock`, log stock movements and an activity entry, set `status = 'Cancelled'`, and set `stockRestored = true`. |
| **FR-038** | Cancelling an order when `status === 'Cancelled'` OR `stockRestored === true` SHALL NOT restore stock again (idempotent cancellation); it SHALL return a no-op result or a clear message. |
| **FR-039** | Order status changes and cancellations SHALL append activity log entries. |
| **FR-040** | `totalAmount` SHALL equal the sum of `quantity * unitPrice` across line items at creation time. |

### 6.5 Activity Log
| ID | Requirement |
|---|---|
| **FR-050** | The system SHALL log an activity with `id`, `description`, and `timestamp` (ISO string) for every: product creation, product update, product deletion, stock adjustment, order creation, order status change, and order cancellation. |
| **FR-051** | The activity view SHALL display entries in reverse-chronological order (newest first). |

### 6.6 Dashboard
| ID | Requirement |
|---|---|
| **FR-060** | The dashboard SHALL dynamically compute: Total Products, Total Orders, Total Revenue, Low-Stock Products count/list, Recent Orders, Top-Selling Products — directly from current `state`. |
| **FR-061** | Dashboard metrics SHALL NOT be hardcoded or cached as separate `localStorage` entries. |
| **FR-062** | `Total Revenue` SHALL exclude orders with `status === 'Cancelled'`. |
| **FR-063** | `Top-Selling Products` SHALL exclude quantities from `Cancelled` orders. |
| **FR-064** | `Low-Stock Products` SHALL include products where `0 < stock <= lowStockThreshold` (and may additionally surface `stock === 0` as out-of-stock, clearly distinguished). |

### 6.7 UI / Interaction
| ID | Requirement |
|---|---|
| **FR-070** | The application SHALL be a single-page shell with navigation between views: Dashboard, Products, Inventory, Orders, Activity Log. |
| **FR-071** | Business logic functions SHALL return `{ ok: true, data }` or `{ ok: false, error: "user-facing message" }` and SHALL NOT call `alert()` directly. |
| **FR-072** | The UI SHALL display success/error feedback via toast notifications. |
| **FR-073** | The UI SHALL require explicit confirmation before deleting a product or cancelling an order. |
| **FR-074** | All user-provided strings injected into `innerHTML` (`name`, `sku`, `customerName`, `reason`, etc.) SHALL be passed through `escapeHtml()` first (XSS protection). |
| **FR-075** | Lists/tables SHALL render empty states when no rows match; async-style operations SHALL show loading states where appropriate. |
| **FR-076** | The layout SHALL be responsive at mobile (375px), tablet (768px), and desktop (1280px+), using `overflow-x-auto` wrappers for wide tables. |
| **FR-077** | Tailwind class names SHALL NOT be constructed via string interpolation; explicit lookup maps SHALL be used so Tailwind CLI can detect all classes. |

### 6.8 Build, Docs & Submission
| ID | Requirement |
|---|---|
| **FR-080** | `npm run build` (via `@tailwindcss/cli`) SHALL compile `src/input.css` → `css/output.css` with no errors; `npm run dev` SHALL watch-compile. |
| **FR-081** | The app SHALL load as `<script type="module" src="./js/app.js">` with `"type": "module"` in `package.json`. |
| **FR-082** | `vercel.json` SHALL specify `{ "buildCommand": "npm run build", "outputDirectory": "." }`. |
| **FR-083** | `.gitignore` SHALL ignore `node_modules/`, `css/output.css`, `.env`, `.DS_Store` (and `description.pdf` as already present). |
| **FR-084** | The repository SHALL include `README.md` (setup instructions, features, business rules, architecture) and `AI_USAGE.md` containing at least 5 meaningful prompts, AI-generated snippets, manual modifications, testing steps, and one example of an incorrect AI suggestion and how it was handled. |
| **FR-085** | Screenshots of the application (desktop, tablet, mobile, key features) SHALL be captured under `screenshots/`. |
| **FR-086** | No real customer data or production credentials SHALL be present anywhere in the repository or application. |

### 6.9 Bonus Features (Could Have)
| ID | Requirement |
|---|---|
| **FR-090** | *(Bonus)* Smart low-stock alerts banner surfacing products at or below threshold. |
| **FR-091** | *(Bonus)* CSV export of reports (e.g., products, orders, low-stock). |
| **FR-092** | *(Bonus)* CSV product import with the same validation as manual add. |
| **FR-093** | *(Bonus)* Dark mode toggle. |

---

## 7. Non-Functional Requirements

| Category | ID | Requirement |
|---|---|---|
| **Security** | NFR-01 | No backend, no network calls for data; all data stays in `localStorage` for the browser origin. |
| **Security** | NFR-02 | Escape all user-controlled strings before DOM insertion (`escapeHtml`). |
| **Security** | NFR-03 | Never store, hardcode, or display real customer PII or credentials. |
| **Security** | NFR-04 | No Tailwind Play CDN; compile CSS locally via Tailwind CLI (avoids third-party script injection surface). |
| **Performance** | NFR-05 | All mutations and dashboard computations SHALL run synchronously against in-memory state with a single `saveState()` commit; the UI SHALL remain responsive with thousands of records (target: instant interactions on a mid-range device — no invented hard latency numbers). |
| **Performance** | NFR-06 | Avoid re-reading `localStorage` on every render; load once, mutate in memory, persist on commit. |
| **Accessibility** | NFR-07 | Semantic HTML landmarks (`nav`, `main`, headings), labelled form inputs, keyboard-reachable buttons/modals, and sufficient color contrast for status badges. |
| **Accessibility** | NFR-08 | Status is conveyed by text label (not color alone): `In Stock`, `Low Stock`, `Out of Stock`. |
| **Reliability** | NFR-09 | Every service call uses the structured result pattern; no unhandled exceptions reach the UI layer for expected validation failures. |
| **Reliability** | NFR-10 | `localStorage` failures (quota, private mode) are caught and surfaced as toasts; app continues in memory. |
| **Reliability** | NFR-11 | Business invariants (non-negative stock, idempotent cancel, status lock) hold under repeated/rapid user actions. |
| **Scalability** | NFR-12 | Architecture separates pure business logic (`products.js`, `inventory.js`, `orders.js`, `dashboard.js`, `activity.js`) from DOM (`ui.js`, `app.js`) so modules can grow independently. |
| **Scalability** | NFR-13 | State schema is versioned (`stockflow_v2`) to allow future migrations. |
| **Maintainability** | NFR-14 | ES6+ modules only; one concern per file per the repository layout in `AGENTS.md`. |
| **Maintainability** | NFR-15 | No framework dependencies; only `@tailwindcss/cli` and `tailwindcss` as build tooling. |
| **Maintainability** | NFR-16 | Consistent terminology (Product, Stock Movement, Order, Activity) across UI, code, and docs. |

---

## 8. User Flows

### 8.1 Flow A — Add a Product
1. Admin opens **Products** → clicks **Add Product**.
2. Fills name, SKU, category, price, stock, low-stock threshold → **Save**.
3. **Success path:** Validation passes → product appended → toast "Product created" → activity logged → table re-renders.
4. **Failure path:** Duplicate SKU / negative number / missing field → `{ ok: false, error }` → error toast → form retains input → no state change.

### 8.2 Flow B — Adjust Stock
1. Admin opens **Inventory** → selects product → enters delta (+/−) and reason → **Apply**.
2. **Success:** New stock ≥ 0 → stock updated → `stockMovements` record appended → activity logged → toast success.
3. **Failure:** Decrease would make stock negative → rejected → error toast → stock unchanged.

### 8.3 Flow C — Create an Order
1. Admin opens **Orders** → **Create Order** → enters customer name → adds line items (product + quantity).
2. System validates every item's quantity against current stock (all-or-nothing).
3. **Success:** Stock deducted atomically per item → movements + activity logged → order appears as `Pending` → toast success.
4. **Failure (insufficient stock):** Error names the failing product → no stock deducted → no order created.

### 8.4 Flow D — Update Order Status
1. Admin opens order detail → selects new status.
2. **Success:** Legal transition applied → activity logged → toast.
3. **Failure:** Attempt `Completed → Pending` → blocked with clear error → status unchanged.

### 8.5 Flow E — Cancel an Order (idempotent)
1. Admin clicks **Cancel** on a non-cancelled order → confirmation modal → **Confirm**.
2. Stock restored per line item → movements + activity logged → `status = 'Cancelled'`, `stockRestored = true`.
3. **Repeat cancel:** Second attempt detects `status === 'Cancelled'` or `stockRestored === true` → no stock restored → no duplicate movements.

### 8.6 Flow F — Review Dashboard
1. Admin opens **Dashboard** → KPIs computed from current state on render.
2. Recent orders and top-selling lists render; empty states shown when no data.

---

## 9. UI/UX Requirements

### 9.1 Design Direction
- Clean, dense, operational "admin console" aesthetic; neutral background, one accent color, clear typographic hierarchy.
- Tailwind CSS v4 compiled from `src/input.css` (`@import "tailwindcss"` + `@theme`/`@layer` customizations).
- Icon library optional (per assessment: CSS/icon libraries allowed); core logic stays vanilla JS.

### 9.2 Responsive Behavior
| Breakpoint | Expectations |
|---|---|
| Mobile (375px) | Single-column layouts; nav collapses to a usable mobile pattern; tables horizontally scrollable via `overflow-x-auto`; touch-friendly targets. |
| Tablet (768px) | Two-column dashboard cards where sensible; tables readable with fewer columns. |
| Desktop (1280px+) | Full multi-column dashboard grid; side-by-side forms/lists; full tables visible. |

### 9.3 Layout Expectations
- Top-level navigation: **Dashboard · Products · Inventory · Orders · Activity Log**.
- Consistent page header with title + primary action button.
- Tables: sticky header where practical, status badges, row actions (Edit, Delete, Cancel, etc.).
- Modals for: product form, order form, order detail, confirmation dialogs.
- Toast container (fixed corner) for success/error messages.

### 9.4 States
| State | Requirement |
|---|---|
| **Loading** | Show spinner/skeleton when initializing state or during any artificially deferred operation. |
| **Empty** | Illustration/line of text + call-to-action for zero products, zero orders, zero activities, no search results. |
| **Error** | Red toast/modal with the exact `{ error }` message from the service layer; form input preserved. |
| **Success** | Green toast confirming the action; list/dashboard refreshes. |
| **Confirmation** | Modal with clear consequence text before product delete and order cancel; Cancel/Dismiss safe by default (focus on safe action). |

### 9.5 Accessibility Requirements
- All inputs have associated `<label>` elements.
- Modals are keyboard-dismissible (Escape) and trap focus while open (or use native `<dialog>`).
- Status badges include text labels.
- Visible focus rings on interactive elements.
- Color contrast meets WCAG AA for body text and badges.

---

## 10. Business Logic & Rules

### 10.1 Product Rules
1. Unique `id` per product.
2. Unique `sku` case-insensitively; on edit, exclude self from the uniqueness check.
3. `price`, `stock`, `lowStockThreshold` must be valid numbers ≥ 0; `stock` and `lowStockThreshold` are integers.
4. Search/filter/sort run on shallow copies; never mutate stored order unintentionally.

### 10.2 Inventory Rules
1. **Non-negative stock invariant:** `stock` must never become `< 0`. Reject any manual adjustment or order-driven change that would violate this.
2. **Status classification:**
   - `stock === 0` → `Out of Stock`
   - `stock > 0 && stock <= lowStockThreshold` → `Low Stock`
   - `stock > lowStockThreshold` → `In Stock`
3. Every stock change (manual or order-driven) appends a `stockMovements` record with `delta`, `previousStock`, `newStock`, `reason`, `timestamp`.

### 10.3 Order Rules
1. **Atomic stock deduction:** validate all line items first, then deduct.
2. **Insufficient stock rejection:** never create an order if any `quantity > product.stock` or `quantity <= 0`.
3. **Restoration on cancel:** add each item's `quantity` back to `stock`.
4. **Idempotent cancellation:** restore stock at most once per order — guard: `order.status !== 'Cancelled' && !order.stockRestored`, then set `order.stockRestored = true`.
5. **Status lock:** `Completed → Pending` is strictly forbidden.
6. **Revenue rule:** `Cancelled` orders excluded from Total Revenue and Top-Selling Products.

### 10.4 Calculations
| Metric | Formula |
|---|---|
| Total Products | `state.products.length` |
| Total Orders | `state.orders.length` (all statuses) |
| Total Revenue | `Σ order.totalAmount` where `status !== 'Cancelled'` |
| Low-Stock Products | count of products with `0 < stock <= lowStockThreshold` (out-of-stock tracked separately or included with clear labeling) |
| Recent Orders | N most recent orders by `createdAt` descending (N is a UI constant, e.g., 5–10 — **TBD**, not specified in requirements) |
| Top-Selling Products | aggregate `quantity` per `productId` across non-cancelled orders, ranked descending |
| Order totalAmount | `Σ (quantity * unitPrice)` at creation |

### 10.5 Validation Rules (summary)
| Entity | Field | Rule |
|---|---|---|
| Product | `id` | required, unique |
| Product | `name` | required, non-empty |
| Product | `sku` | required, unique case-insensitive (exclude self on edit) |
| Product | `category` | required, non-empty |
| Product | `price` | required, number ≥ 0 |
| Product | `stock` | required, integer ≥ 0 |
| Product | `lowStockThreshold` | required, integer ≥ 0 |
| Order | `customerName` | required, non-empty |
| Order | `items` | required, ≥ 1 item |
| Order item | `quantity` | integer > 0 and ≤ current `product.stock` |
| Order item | `productId` | must reference an existing product |
| Stock adjustment | `delta` | positive integer for both + and − directions; resulting stock ≥ 0 |

### 10.6 Important System Conditions
- An empty state is persisted only when `stockflow_v2` is absent (first launch); no seed data ships with the app.
- All mutations follow: validate → mutate in memory → append logs → `saveState()` → re-render.
- Service functions never touch the DOM; `ui.js` never contains business rules.

---

## 11. Data Requirements

### 11.1 Main Entities (from confirmed schema)

**Product**
| Field | Type | Constraints |
|---|---|---|
| `id` | string | required, unique |
| `name` | string | required |
| `sku` | string | required, unique case-insensitive |
| `category` | string | required |
| `price` | number | ≥ 0 |
| `stock` | integer | ≥ 0 |
| `lowStockThreshold` | integer | ≥ 0 |

**Order**
| Field | Type | Constraints |
|---|---|---|
| `id` | string | required, unique (e.g., `ORD-1001`) |
| `customerName` | string | required |
| `items[]` | array | ≥ 1 |
| `items[].productId` | string | required, references Product |
| `items[].productName` | string | snapshot at creation |
| `items[].quantity` | integer | > 0 |
| `items[].unitPrice` | number | ≥ 0 |
| `totalAmount` | number | Σ quantity × unitPrice |
| `status` | enum | `'Pending' \| 'Processing' \| 'Completed' \| 'Cancelled'` |
| `stockRestored` | boolean | guards double restoration |
| `createdAt` | string | ISO timestamp |

**StockMovement**
| Field | Type | Constraints |
|---|---|---|
| `id` | string | required |
| `productId` | string | required |
| `productName` | string | denormalized snapshot |
| `sku` | string | denormalized snapshot |
| `delta` | number | + or − |
| `previousStock` | number | ≥ 0 |
| `newStock` | number | ≥ 0 |
| `reason` | string | required for manual adjustments |
| `timestamp` | string | ISO |

**Activity**
| Field | Type | Constraints |
|---|---|---|
| `id` | string | required |
| `description` | string | human-readable |
| `timestamp` | string | ISO |

### 11.2 Relationships
- `Order.items[].productId` → `Product.id` (logical reference; snapshots of name/price stored on the item).
- `StockMovement.productId` → `Product.id` (snapshots of name/sku stored).
- `Activity` is standalone (descriptions embed context).

### 11.3 Data Ownership
- Single source of truth: `localStorage['stockflow_v2']`, loaded into in-memory `state` at startup.
- No other storage keys may hold business data (dashboard metrics must not be cached separately).

### 11.4 Data Lifecycle
1. **Create:** via service functions with validation.
2. **Read:** on view render from in-memory `state`.
3. **Update:** in place (products, orders, thresholds).
4. **Delete:** products deletable (with confirmation); orders are never hard-deleted — they transition to `Cancelled`.
5. **Retention:** stock movements and activities accumulate (no pruning specified — **TBD** if archive/trim needed).
6. **Reset:** only by clearing site data or manually removing `stockflow_v2` (no in-app reset specified — **TBD**).

### 11.5 Schema Note
Do not invent additional entities (users, suppliers, warehouses, payments) — they are not in the requirements. The four collections above are complete for MVP.

---

## 12. API & Integration Requirements

### 12.1 External Integrations
**None.** The MVP is a fully static, client-side application.

### 12.2 Expected "API" Surface (internal module contracts)
Business modules export pure functions returning the structured result pattern:

```javascript
// Shape (conceptual — not a network API)
createProduct(input)      → { ok: true, data: product } | { ok: false, error: string }
updateProduct(id, patch)  → { ok: true, data: product } | { ok: false, error: string }
deleteProduct(id)         → { ok: true, data: null }    | { ok: false, error: string }
adjustStock(id, delta, reason) → { ok: true, data: movement } | { ok: false, error: string }
createOrder(input)        → { ok: true, data: order }   | { ok: false, error: string }
updateOrderStatus(id, status) → { ok: true, data: order } | { ok: false, error: string }
cancelOrder(id)           → { ok: true, data: order }   | { ok: false, error: string }
```

### 12.3 Authentication
**None in MVP** (no backend). Browser `localStorage` isolation is the only boundary. Any future auth is out of scope.

### 12.4 External Service Dependencies
| Service | Purpose | Status |
|---|---|---|
| Vercel | Static hosting | Required for submission |
| GitHub | Repository hosting | Required for submission |
| Tailwind CSS CLI | Local CSS build | Required (build-time only) |

**TBD:** CDN icon library (if used) — prefer self-hosted or npm package to avoid runtime CDN dependency.

---

## 13. Error Handling

### 13.1 Validation Errors
- Source: service functions (`products.js`, `inventory.js`, `orders.js`).
- Mechanism: return `{ ok: false, error: "Clear user-facing message" }`.
- UI: error toast (and inline field errors where helpful); form input preserved; no state mutation.

### 13.2 Authentication Errors
- Not applicable (no auth in MVP).

### 13.3 Network / Storage Failures
- `localStorage` read failure on load → `try/catch` → start with an empty state + informational toast.
- `localStorage` write failure (quota exceeded, private browsing) → `try/catch` → error toast "Unable to save changes" → in-memory state remains authoritative for the session.
- Static asset load failure (CSS/JS 404) → browser default error; deployment must include built `css/output.css` (built during Vercel build).

### 13.4 Server Errors
- Not applicable (no server). Deployment platform errors (Vercel) are operational, not application concerns.

### 13.5 Recovery Behavior
| Failure | Recovery |
|---|---|
| Corrupt `stockflow_v2` JSON | Catch → reset to empty defaults → toast informing data was reset |
| Duplicate SKU race (stale UI) | Validation re-checked at save time against latest in-memory state |
| Rapid double-click on Cancel | Idempotency guard (`status`/`stockRestored`) prevents double restore |
| Rapid double-click on order create | Validate-then-deduct pattern; second submit sees already-deducted stock and fails cleanly if insufficient |
| Delete product referenced by historical orders | **TBD** — decide: block delete if referenced by non-cancelled orders, or allow with snapshot references (see Open Questions) |

---

## 14. Acceptance Criteria

| ID | Feature | Given / When / Then |
|---|---|---|
| **AC-001** | Empty first launch | **Given** a browser with no `stockflow_v2` key, **When** the app loads, **Then** all collections are empty and each view shows a meaningful empty state with a CTA button (welcome hero + Add product / Create order). |
| **AC-002** | Persistence | **Given** products exist, **When** the page is reloaded, **Then** the same products (and all other state) are restored from `localStorage`. |
| **AC-003** | Create product | **Given** valid product fields, **When** the admin saves, **Then** the product appears in the table, a success toast shows, and an activity entry is logged. |
| **AC-004** | Duplicate SKU | **Given** a product with SKU `ABC-1`, **When** another product is saved with sku `abc-1`, **Then** the save fails with a clear error and no product is added. |
| **AC-005** | Edit SKU self-exclusion | **Given** product X with SKU `S1`, **When** X is edited keeping its own SKU `S1`, **Then** the save succeeds (self excluded from uniqueness check). |
| **AC-006** | Negative numbers | **When** price, stock, or threshold is saved as negative or non-numeric, **Then** the save is rejected with `{ ok: false, error }`. |
| **AC-007** | Search/filter/sort | **When** search, category filter, or sort is applied, **Then** only matching/ordered copies render and `state.products` array order is unchanged after clearing filters. |
| **AC-008** | Stock decrease safety | **Given** product stock = 5, **When** admin tries to decrease by 6, **Then** the adjustment is rejected, stock remains 5, and no `stockMovements` record is added. |
| **AC-009** | Stock increase | **Given** stock = 5, **When** admin increases by 3, **Then** stock = 8 and a movement with `delta: +3`, `previousStock: 5`, `newStock: 8` is logged. |
| **AC-010** | Status classification | **Given** `stock = 0`, **Then** status is `Out of Stock`; **given** `0 < stock <= threshold`, **then** `Low Stock`; **given** `stock > threshold`, **then** `In Stock`. |
| **AC-011** | Atomic order creation | **Given** an order with items A (stock sufficient) and B (stock insufficient), **When** the order is submitted, **Then** it is rejected, stock of A is unchanged, no order is created, and no movements are logged. |
| **AC-012** | Successful order deduction | **Given** sufficient stock across all items, **When** the order is created, **Then** each product's stock decreases by the ordered quantity, movements are logged, and order status is `Pending`. |
| **AC-013** | Quantity ≤ 0 | **When** any line item has `quantity <= 0`, **Then** order creation is rejected. |
| **AC-014** | Cancel restores stock | **Given** a `Pending` order that deducted stock, **When** it is cancelled (confirmed), **Then** stock is restored exactly per line item, `status = 'Cancelled'`, `stockRestored = true`, movements and activity are logged. |
| **AC-015** | Idempotent cancel | **Given** a cancelled order with `stockRestored = true`, **When** cancel is triggered again, **Then** stock is NOT restored again and no duplicate movements are added. |
| **AC-016** | Completed lock | **Given** an order with `status = 'Completed'`, **When** a transition to `Pending` is attempted, **Then** it is blocked with an error and status remains `Completed`. |
| **AC-017** | Legal status transitions | **When** statuses are updated among Pending/Processing/Completed (excluding Completed → Pending), **Then** the new status persists and an activity is logged. |
| **AC-018** | Revenue excludes cancelled | **Given** orders with mixed statuses including `Cancelled`, **When** the dashboard renders, **Then** Total Revenue sums only non-cancelled orders' `totalAmount`. |
| **AC-019** | Top-selling excludes cancelled | **Given** quantities on cancelled orders, **When** Top-Selling Products computes, **Then** cancelled quantities are excluded. |
| **AC-020** | Dynamic KPIs | **Given** a new product is added, **When** the dashboard re-renders, **Then** Total Products increments without any separate dashboard cache write. |
| **AC-021** | Activity coverage | **When** a product is created/updated/deleted, stock is adjusted, an order is created, its status changes, or it is cancelled, **Then** each action appends an activity with description and ISO timestamp. |
| **AC-022** | XSS escaping | **Given** a product name `<img src=x onerror=alert(1)>`, **When** it is rendered in the table, **Then** it displays as literal text and no script executes. |
| **AC-023** | Confirmation dialogs | **When** delete product or cancel order is initiated, **Then** a confirmation dialog appears; dismissing it performs no destructive action. |
| **AC-024** | Toasts | **When** any service returns `{ ok: true }` or `{ ok: false }`, **Then** a corresponding success or error toast is displayed. |
| **AC-025** | Empty states | **Given** zero products/orders/activities or zero search matches, **When** the view renders, **Then** a clear empty state with guidance is shown (not a blank table). |
| **AC-026** | Responsive | **When** the app is viewed at 375px, 768px, and 1280px widths, **Then** navigation, cards, and tables remain usable (tables scroll horizontally when needed). |
| **AC-027** | Tailwind build | **When** `npm run build` runs, **Then** `css/output.css` is generated with no CLI errors and classes used in HTML/JS are present in the output. |
| **AC-028** | No forbidden tech | **When** the codebase is reviewed, **Then** there are no React/Next/Vue/Svelte/Angular/jQuery dependencies and no `cdn.tailwindcss.com` usage. |
| **AC-029** | AI documentation | **When** `AI_USAGE.md` is reviewed, **Then** it contains ≥ 5 meaningful prompts, example AI-generated code, manual modifications, testing steps, and one incorrect AI suggestion with its resolution. |
| **AC-030** | No real PII | **When** app data and code are reviewed, **Then** no real customer data or production credentials appear. |

---

## 15. Out of Scope

### 15.1 Explicitly Excluded from This Release
- Backend server, REST/GraphQL APIs, databases.
- Authentication, authorization, multi-user accounts, roles beyond single Admin.
- Real payment processing, shipping integrations, tax calculation, multi-currency.
- Real customer PII, production credentials, external CRM/ERP integrations.
- Multi-warehouse / multi-location inventory.
- Product images upload, variant/SKU matrices, bundles/kits.
- Push notifications, email/SMS alerts.
- Offline service workers / PWA install experience (nice-to-have, not required).
- Automated unit/E2E test harness (assessment does not mandate a framework — manual testing documented in `AI_USAGE.md`).

### 15.2 Future Enhancements (Not Current Scope)
- Cloud sync / multi-device accounts.
- Role-based permissions (Viewer vs Admin).
- Supplier purchase orders and receiving.
- Advanced analytics (date-range revenue charts, forecasts).
- Bulk operations beyond CSV import (if bonus CSV import ships).
- Data archival/pruning policies for movements and activities.

### 15.3 Bonus Features (Optional — only after core rules verified)
- Smart low-stock alerts banner.
- CSV export for reports.
- CSV product import.
- Dark mode.

---

## 16. Assumptions & Constraints

### 16.1 Explicit Assumptions
1. **Single admin, no auth:** The "admin" in the brief is any user of the deployed app; no login is required (MVP has no backend).
2. **Seed data:** removed by developer request - the app starts empty; any demo data is entered by the user (must stay fictional, non-PII).
3. **Recent Orders count:** The exact N for "Recent Orders" is unspecified; assume a reasonable UI constant (e.g., 5 or 10) clearly labeled in code.
4. **Revenue currency:** No currency is specified; display amounts as plain numbers with a neutral formatting (e.g., `$` or currency-agnostic) — pick one and apply consistently.
5. **Order id format:** `ORD-1001` style sequential ids (as suggested in schema) are acceptable.
6. **Category values:** Free-form strings entered by the admin (filter derives distinct categories from data); no fixed enum required.
7. **Deleting a product referenced by orders:** Assume historical orders keep snapshots (`productName`, `unitPrice`) so deletion does not break order history; exact delete-referenced behavior flagged in Open Questions.
8. **"Loading states":** With synchronous `localStorage`, loading states apply to initial app boot and any perceived async UI moments; they must still exist in the UI kit per requirements.
9. **CSS/icon libraries:** Permitted by the brief; Tailwind (already mandated by `AGENTS.md`) is the CSS system; any icon approach must not violate the vanilla-JS rule.

### 16.2 Technical Constraints
| Constraint | Detail |
|---|---|
| Tech stack (strict) | HTML5, CSS3 via Tailwind CSS CLI v4, Vanilla JavaScript ES6+ Modules |
| Persistence | Browser `localStorage` only; key `stockflow_v2` |
| Forbidden | React, Next.js, Vue, Svelte, Angular, jQuery, any UI/state framework; Tailwind Play CDN |
| Build | `@tailwindcss/cli` compiling `src/input.css` → `css/output.css` |
| Module loading | `"type": "module"` + `<script type="module" src="./js/app.js">` |
| Deployment | Vercel: `buildCommand: "npm run build"`, `outputDirectory: "."` |
| Security | No real customer PII or credentials; XSS-escape user strings |
| Time limit | 48 hours from receipt of assignment |
| Submission | GitHub repo link, live deployment link, `README.md`, `AI_USAGE.md`, screenshots |
| Evaluation weight | Dashboard 15, Products 15, Inventory 20, Orders 20, Activity 10, UI/UX 10, Code quality/Git/AI 10 (= 100 marks) |
| Priority | Functional correctness and code understanding > visual perfection |

### 16.3 Budget & Timeline Constraints
- **Timeline:** 48-hour hard deadline for the assessment submission.
- **Budget:** No external paid services required; Vercel/GitHub free tiers are sufficient.

---

## 17. Open Questions

Items below were not fully specified in the source requirements. Defaults will be applied as stated; confirm if a different decision is required.

| # | Question | Impact | Proposed Default |
|---|---|---|---|
| OQ-1 | May a product be deleted if it is referenced by existing (non-cancelled) orders? | Medium — data integrity | Block deletion with an error listing referencing orders; allow only if no active references. Alternative: allow deletion relying on item snapshots. |
| OQ-2 | What is N for "Recent Orders" on the dashboard? | Low | Show the 5 most recent orders. |
| OQ-3 | Which currency symbol/format for prices and revenue? | Low | Use a single consistent prefix (e.g., `$`) with 2-decimal formatting. |
| OQ-4 | Should `Total Orders` count all statuses or exclude cancelled? | Low | Count all orders (revenue already excludes cancelled). |
| OQ-5 | Is there an in-app "reset to empty state" action? | Low | Not in MVP; document clearing `localStorage` in README. |
| OQ-6 | Should stock movements/activities be prunable or paginated? | Low | No pruning in MVP; show newest-first with optional "show more". |
| OQ-7 | Can status move `Pending → Completed` directly, or must it pass through `Processing`? | Medium | Allow any forward transition except `Completed → Pending`; `Cancelled` only from non-Completed states (confirm). |
| OQ-8 | May a `Completed` order be cancelled? | Medium | Default: no — only `Pending`/`Processing` may be cancelled; `Completed` is terminal except forbidden regression. |
| OQ-9 | Should out-of-stock products (`stock === 0`) appear in the Low-Stock Products KPI? | Low | Show Low Stock (`0 < stock ≤ threshold`) and Out of Stock as separate counts/lists on the dashboard. |
| OQ-10 | Any requirement for automated tests? | Low | Not required by the brief; document manual edge-case testing in `AI_USAGE.md`. |

No other critical ambiguities remain: tech stack, schema, business rules, modules, submission, and evaluation criteria are fully specified by `description.pdf` and `AGENTS.md`.

---

## 18. Success Metrics

Metrics are tied to the assessment's evaluation criteria and the product's correctness goals. **No numeric targets are invented** beyond those explicitly provided (100-mark rubric, 48-hour deadline).

| Metric | How Measured | Source |
|---|---|---|
| Dashboard & analytics correctness | All KPI acceptance criteria (AC-018–AC-020) pass; rubric score | Rubric: 15 marks |
| Product management completeness | AC-003–AC-007 pass; rubric score | Rubric: 15 marks |
| Inventory management correctness | AC-008–AC-010 pass (non-negative stock); rubric score | Rubric: 20 marks |
| Order management correctness | AC-011–AC-017 pass (atomicity, idempotency, status lock); rubric score | Rubric: 20 marks |
| Activity log coverage | AC-021 pass; every required mutation logged | Rubric: 10 marks |
| UI/UX & responsiveness | AC-024–AC-026 pass at 375/768/1280px; rubric score | Rubric: 10 marks |
| Code quality, Git, AI usage | AC-027–AC-030 pass; clean modular commits; complete `AI_USAGE.md` | Rubric: 10 marks |
| Business invariant integrity | Manual test matrix: negative stock attempts, double cancel, Completed → Pending all blocked | Core rules |
| Submission completeness | Repo link + live link + README + AI_USAGE + screenshots all present | Brief §6 |
| Deadline compliance | Submitted within 48 hours of receiving the assignment | Brief §8 |

---

*End of PRD. This document is the single source of truth for implementation. Any change request must update the corresponding FR/AC IDs here first.*
