# StockFlow — UI/UX Design Specification

**Normative sources:** `description.pdf` §2.F (UI/UX requirements), `PRD.md` §9, `AGENTS.md` §6.
**Stack:** Tailwind CSS v4 (CLI-compiled from `src/input.css`). No Play CDN. No UI frameworks.

---

## 1. Design Direction

| Aspect | Decision |
|---|---|
| Archetype | Internal **admin console** — dense, operational, task-first (not a marketing site) |
| Personality | Calm, trustworthy, precise; stock accuracy over decoration |
| Color system | Neutral gray scale (backgrounds, borders, text) + **one primary accent** (indigo/blue) for buttons, active nav, links |
| Status colors | Green = In Stock / success; Amber = Low Stock / warning; Red = Out of Stock / error / destructive; Slate = neutral badges |
| Typography | System font stack (Tailwind defaults) or Roboto if self-hosted; clear size hierarchy: page title → section → body → caption |
| Spacing | 4/8px grid; consistent section padding (`p-4 md:p-6`); table row padding uniform |
| Shape | Subtle rounded cards (`rounded-lg`), 1px borders (`border`), light shadows only on modals |
| Icons | Optional icon library permitted by brief; prefer inline SVG or a lightweight set; must not require a JS framework |
| Elevation | Flat surfaces; shadow reserved for modals/dropdowns (`shadow-lg`) |

**Forbidden:** dynamic Tailwind class interpolation (`` `bg-${color}-500` ``) — use explicit lookup maps so the CLI detects all classes (`AGENTS.md` §6).

---

## 2. Information Architecture & Navigation

### 2.1 Views (SPA tabs)
```
StockFlow
├── Dashboard      (default landing)
├── Products
├── Inventory
├── Orders
└── Activity Log
```

### 2.2 Global Shell

```
┌──────────────────────────────────────────────────────────────┐
│  ◆ StockFlow          Dashboard  Products  Inventory  …      │  ← header/nav
├──────────────────────────────────────────────────────────────┤
│                                                              │
│   Page title                                [Primary Action] │
│   ─────────────────────────────────────────────────────────  │
│   Content (cards / tables / forms)                           │
│                                                              │
├──────────────────────────────────────────────────────────────┤
│  toast area (fixed)                                          │  ← toasts
└──────────────────────────────────────────────────────────────┘
```

- **Desktop (≥1280px):** horizontal nav in header; content max-width comfortable (`max-w-7xl mx-auto`).
- **Tablet (≥768px):** horizontal nav retained; grids collapse to 2-col.
- **Mobile (≥375px):** nav collapses to a hamburger or horizontal scrollable tab bar; touch targets ≥44px; primary actions full-width where needed.

### 2.3 Routing
Hash-free simple view switching via JS (`showView('products')`); only one main view visible at a time; nav item gets active style (accent bg/text).

---

## 3. Page Specifications

### 3.1 Dashboard
**Purpose:** glanceable business health.

| Region | Content |
|---|---|
| KPI row | Cards: **Total Products**, **Total Orders**, **Total Revenue**, **Low-Stock Products** (each: label, big number, subtle icon) |
| Secondary row | **Out of Stock** count (optional per OQ-9), quick low-stock list link |
| Recent Orders | Table/list: id, customer, total, status badge, date (N=5 default) |
| Top-Selling Products | Ranked list: product name, units sold (non-cancelled only) |
| Low-Stock panel | Products with `0 < stock ≤ threshold`: name, stock, threshold, status badge |

**States:**
- Empty: "No orders yet — create your first order" CTA.
- Values always computed live from state (never placeholder numbers after boot).

### 3.2 Products
**Purpose:** catalog CRUD + discovery.

| Element | Spec |
|---|---|
| Toolbar | Search input (name/SKU), category `<select>`, sort control (Price / Stock × Asc/Desc), **+ Add Product** button |
| Table columns | Name, SKU, Category, Price, Stock, Threshold, Status badge, Actions (Edit, Delete) |
| Row actions | Edit → modal form; Delete → confirm modal |
| Add/Edit modal | Fields: name, sku, category, price, stock, lowStockThreshold; Cancel/Save; inline field errors + error toast |
| Bulk | None in MVP |

**States:** empty catalog; no search matches ("No products match your filters" + Clear filters); validation errors preserve input.

### 3.3 Inventory
**Purpose:** stock control + audit of adjustments.

| Element | Spec |
|---|---|
| Product list/table | Name, SKU, current stock, threshold, **status badge**, Adjust action |
| Adjust modal | Direction (+/−) or signed amount, reason (required), live "new stock" preview; reject negative preview in red |
| Threshold editor | Inline or modal: update `lowStockThreshold` |
| History | Expandable section or side panel: `stockMovements` for product (or global recent movements): delta, prev → new, reason, timestamp |
| Filters | Status filter: All / In Stock / Low Stock / Out of Stock; search by name/SKU |

**States:** no adjustments yet ("No stock movements recorded"); rejected decrease shows error toast and leaves form open.

### 3.4 Orders
**Purpose:** order lifecycle management.

| Element | Spec |
|---|---|
| Toolbar | Search (id/customer), status filter (All/Pending/Processing/Completed/Cancelled), **+ Create Order** |
| Table | Order ID, Customer, Items count, Total, Status badge, Created, Actions (View, Cancel) |
| Create modal | Customer name; dynamic line-item rows (product select + qty); running total; validation errors per item; Submit disabled until valid |
| Detail view/modal | Line items table (product, qty, unit price, line total), total, status, created date, stock movements triggered (optional), status update controls, Cancel button |
| Status control | Dropdown/buttons for legal transitions; Completed → Pending hidden/blocked with explanation |
| Cancel | Confirm modal with consequence copy: "Stock will be restored for N items" |

**States:** empty orders; insufficient-stock error names the product; double-cancel shows info toast "already cancelled — stock not restored again".

### 3.5 Activity Log
**Purpose:** audit trail.

| Element | Spec |
|---|---|
| List | Reverse-chronological: description, relative/absolute timestamp (ISO shown or localized) |
| Filter | Optional text filter; optional type chips if descriptions are structured |
| Pagination | "Load more" if list grows (no hard page size requirement) |

**States:** empty ("No activity yet").

---

## 4. Shared Components

### 4.1 Buttons
| Variant | Use | Classes (indicative) |
|---|---|---|
| Primary | Create/Save/Submit | `bg-indigo-600 text-white hover:bg-indigo-700` |
| Secondary | Cancel/Close | `bg-white border border-gray-300 hover:bg-gray-50` |
| Destructive | Delete/Cancel order | `bg-red-600 text-white hover:bg-red-700` |
| Ghost | Row icon actions | `text-gray-500 hover:text-gray-800` |
| Disabled | Invalid submit | `opacity-50 cursor-not-allowed` |

All buttons: `rounded-md px-4 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500`.

### 4.2 Status Badges (text + color, never color alone)
| Status | Badge |
|---|---|
| In Stock | `bg-green-100 text-green-800` — "In Stock" |
| Low Stock | `bg-amber-100 text-amber-800` — "Low Stock" |
| Out of Stock | `bg-red-100 text-red-800` — "Out of Stock" |
| Pending | `bg-slate-100 text-slate-800` — "Pending" |
| Processing | `bg-blue-100 text-blue-800` — "Processing" |
| Completed | `bg-green-100 text-green-800` — "Completed" |
| Cancelled | `bg-gray-200 text-gray-600 line-through-none` — "Cancelled" |

**Lookup map example (required pattern):**
```javascript
const STATUS_BADGE = {
  'In Stock':    'bg-green-100 text-green-800',
  'Low Stock':   'bg-amber-100 text-amber-800',
  'Out of Stock':'bg-red-100 text-red-800',
  'Pending':     'bg-slate-100 text-slate-800',
  'Processing':  'bg-blue-100 text-blue-800',
  'Completed':   'bg-green-100 text-green-800',
  'Cancelled':   'bg-gray-200 text-gray-600',
};
// badge html: <span class="badge ${STATUS_BADGE[status]}">  — values are full static strings
```

### 4.3 Forms
- Every input: visible `<label>`, `id`, error slot beneath field.
- Inputs: `border border-gray-300 rounded-md px-3 py-2 w-full focus:ring-indigo-500 focus:border-indigo-500`.
- Errors: `text-red-600 text-sm` + `border-red-500` on input.
- Numeric inputs: `type="number" min="0" step="1"` for stock/threshold/qty; `min="0" step="0.01"` for price.
- Required fields marked or enforced.

### 4.4 Modals
- Backdrop: `bg-black/50`; panel: `bg-white rounded-lg shadow-xl p-6 w-full max-w-md` (wider `max-w-lg` for order forms).
- Header (title + X), body, footer (Cancel + Confirm/Save).
- Escape closes; backdrop click closes non-destructive modals; focus moves into modal on open.
- Destructive confirms: consequence sentence + red confirm button; safe default focus on Cancel.

### 4.5 Toasts
- Fixed `top-4 right-4 z-50` stack; auto-dismiss ~3–5s; optional dismiss X.
- Success: green left border/background; Error: red; Info: slate.
- Announce via `role="status"` / `aria-live="polite"`.

### 4.6 Tables
- Wrapper: `overflow-x-auto` (mandatory for mobile).
- `<table class="min-w-full divide-y divide-gray-200">` with `thead` sticky where practical.
- Header cells: `text-left text-xs font-medium text-gray-500 uppercase tracking-wider`.
- Row hover: `hover:bg-gray-50`.
- Empty tbody → span full colspan with empty-state component.

### 4.7 Empty / Loading / Error States
| State | Pattern |
|---|---|
| Empty | Centered: icon/emoji-free simple SVG optional, title, one-line description, optional CTA button |
| Loading | Spinner (`animate-spin`) or skeleton pulses on initial boot render |
| Error | Error toast (service messages) + inline field errors; page-level error banner only for storage failure |
| Success | Success toast; optimistic list refresh |

---

## 5. Responsive Breakpoints

| Token | Width | Behavior |
|---|---|---|
| Base | 375px+ | Single column; stacked KPI cards (1-col); nav collapsed (menu button or scrollable tabs); tables scroll-x; modals nearly full-width (`w-[calc(100vw-2rem)]`) |
| `sm` | 640px | 2-col KPI where fits |
| `md` | 768px | Side-by-side form layouts; 2-col dashboard panels; horizontal nav visible |
| `lg` | 1024px | 3–4 col KPI grid |
| `xl` | 1280px+ | Full desktop: 4-col KPIs, wide tables fully visible, max-w container |

**Checklist:** verify Products table, Order create modal, Dashboard KPIs, and nav at 375 / 768 / 1280.

---

## 6. Interaction & Motion

| Interaction | Behavior |
|---|---|
| Hover | Buttons/rows subtle shade change; no layout shift |
| Focus | Always visible ring (`focus:ring-2 focus:ring-indigo-500`) |
| Destructive click | Always confirm modal first |
| Save/submit | Brief disabled state to prevent double-submit (also guarded in logic) |
| Transitions | Optional 150ms opacity/transform on toasts & modals; respect `prefers-reduced-motion` |
| Double-cancel | Logic no-op + info toast (see rules OR-05) |

---

## 7. Accessibility Requirements (mapped)

| Requirement | Implementation |
|---|---|
| AC labels | `<label for>` on all inputs |
| Keyboard | All actions reachable via Tab/Enter/Escape; modals focusable |
| Non-color status | Text labels inside every badge (FR/IR status, order status) |
| Contrast | AA for body text (gray-600+ on white) and badge text |
| Live feedback | Toasts `aria-live="polite"` |
| Semantic structure | `<nav>`, `<main>`, one `<h1>` per view, heading hierarchy |
| Images | Meaningful `alt` or decorative `alt=""` |
| Tables | Header cells associated; captions optional |

---

## 8. Content & Microcopy Guidelines

- **Tone:** concise, operational, factual. No marketing fluff.
- **Error messages:** state what failed + what to do next. Examples:
  - "SKU already exists. Use a different SKU."
  - "Insufficient stock for 'Wireless Mouse' (available: 3, requested: 5)."
  - "Stock cannot go below 0. Decrease amount: 6, current stock: 5."
  - "Completed orders cannot be moved back to Pending."
  - "This order was already cancelled — stock was not restored again."
- **Confirmations:**
  - Delete: "Delete 'X'? This cannot be undone." [Keep] [Delete]
  - Cancel order: "Cancel order ORD-1001? Stock will be restored for N item(s)." [Keep order] [Cancel order]
- **Empty states:** "No products yet. Add your first product to get started."
- **Numbers:** prices 2 decimals; quantities integers; timestamps locale-readable with ISO in `title` attr.

---

## 9. Visual Hierarchy Per View (summary)

1. **Page title** (`h1`, `text-2xl font-semibold`)
2. **Subtitle/caption** optional (`text-sm text-gray-500`)
3. **Primary action** top-right
4. **KPI cards / toolbar**
5. **Primary content table/list**
6. **Secondary panels** (history, top-selling)

---

## 10. Do / Don't

| Do | Don't |
|---|---|
| Use static Tailwind class strings / lookup maps | Interpolate dynamic Tailwind class names |
| Wrap tables in `overflow-x-auto` | Let tables break viewport width |
| Show empty/loading/error/success states | Leave blank regions |
| Confirm destructive actions | Delete/cancel on first click |
| Escape user content before `innerHTML` | Insert raw user strings |
| Keep business logic out of UI files | Put validation rules inside `ui.js` |
| Support 375 / 768 / 1280 | Design desktop-only |
| Status badges with text | Color-only status indication |

---

## 11. Bonus Design Notes (only if bonus features ship)

| Feature | Design hint |
|---|---|
| Low-stock alerts | Dismissible banner under nav: amber bg, "N products low on stock — Review" link to Inventory filtered view |
| CSV export | Secondary toolbar button per report view; downloads via `Blob` + anchor |
| CSV import | Products toolbar "Import CSV"; modal with file picker, column help, preview + validation errors before commit |
| Dark mode | Toggle in header; `dark` class on `<html>`; define dark variants in `input.css` `@custom-variant` (Tailwind v4); persist preference in `localStorage` (separate UI key is acceptable — not business data) |
