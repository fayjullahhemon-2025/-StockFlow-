# StockFlow — Business Rules & Invariants

**Normative source:** `description.pdf` §2 (modules + order business rules), `AGENTS.md` §5, `PRD.md` §10.
These rules are **mandatory**. Any code path that violates them is a defect.

---

## 1. Rule Index by Module

| Module | Rule IDs |
|---|---|
| Products | PR-01 … PR-06 |
| Inventory | IR-01 … IR-06 |
| Orders | OR-01 … OR-10 |
| Dashboard & Analytics | DR-01 … DR-05 |
| Activity Log | AR-01 … AR-03 |
| Cross-cutting | XR-01 … XR-05 |

---

## 2. Product Management Rules (`js/products.js`)

| ID | Rule | Enforcement |
|---|---|---|
| **PR-01** | Every product has a **unique `id`**. | Generate id at create; reject duplicates. |
| **PR-02** | `sku` is **unique case-insensitively**. On edit, **exclude the product itself** from the check. | `products.some(p => p.id !== id && p.sku.toLowerCase() === sku.toLowerCase())` → reject. |
| **PR-03** | `price` must be a valid number **≥ 0**. | Reject negatives/NaN/Infinity/non-numeric. |
| **PR-04** | `stock` must be an integer **≥ 0**. | Reject negatives/non-integers. |
| **PR-05** | `lowStockThreshold` must be an integer **≥ 0**. | Reject negatives/non-integers. |
| **PR-06** | Search, category filter, and sort (price/stock) operate on **shallow copies** (`[...products]`) and must **not mutate** the stored array order. | Never `sort()`/`splice()` the original in place for view queries. |

**Required product fields:** `id`, `name`, `sku`, `category`, `price`, `stock`, `lowStockThreshold`.

---

## 3. Inventory Management Rules (`js/inventory.js`)

| ID | Rule | Enforcement |
|---|---|---|
| **IR-01 — Non-negative stock invariant** | `stock` must **NEVER** become `< 0`. Any manual adjustment or order-driven change that would drop stock below 0 is **rejected**. | Before applying: `if (newStock < 0) return { ok:false, error }`. |
| **IR-02 — Status classification** | See matrix below. | Single `getStockStatus(product)` helper used everywhere. |
| **IR-03 — Movement logging** | Every stock change (manual **or** order-driven) appends a `stockMovements` record. | Call from `adjustStock` and from `orders.js` deduction/restore paths. |
| **IR-04 — Adjustment validation** | Manual deltas are positive integers (direction via sign); resulting stock ≥ 0; `reason` recorded. | Validate before mutate. |
| **IR-05 — Threshold validation** | `lowStockThreshold` updates are integers ≥ 0. | Validate before mutate. |
| **IR-06 — History integrity** | Each movement stores `delta`, `previousStock`, `newStock` such that `previousStock + delta === newStock`. | Compute `newStock` from actual current stock. |

### 3.1 Stock Status Matrix (IR-02)

| Condition | Status |
|---|---|
| `stock === 0` | **Out of Stock** |
| `stock > 0 && stock <= lowStockThreshold` | **Low Stock** |
| `stock > lowStockThreshold` | **In Stock** |

---

## 4. Order Management Rules (`js/orders.js`)

| ID | Rule | Enforcement |
|---|---|---|
| **OR-01 — Atomic stock deduction** | Creating an order validates that **ALL** line items have sufficient stock **first**, then deducts `quantity` from each product's `stock` and logs movements. | Two-phase: validate loop → deduct loop. No deductions during validation. |
| **OR-02 — Insufficient stock rejection** | Never create an order if any item has `quantity > product.stock` **or** `quantity <= 0`. | Reject with `{ ok:false, error }` naming the failing product. |
| **OR-03 — No partial orders** | If any validation fails, **zero** mutations occur: no stock change, no movement, no order record. | All validation before first write. |
| **OR-04 — Stock restoration on cancel** | Cancelling adds each item's `quantity` back to the corresponding product's `stock`. | Per-item `stock += quantity` + movement `delta: +quantity`. |
| **OR-05 — Idempotent cancellation** | Cancelling an already-cancelled order (or repeated cancel triggers) **MUST NOT** restore stock more than once. | Guard: `if (order.status !== 'Cancelled' && !order.stockRestored) { …restore…; order.stockRestored = true }`. |
| **OR-06 — Status transition lock** | Once `Completed`, an order **CANNOT** move back to `Pending`. | Explicit block in `updateOrderStatus`; return `{ ok:false, error }`. |
| **OR-07 — Order totals** | `totalAmount = Σ (quantity * unitPrice)` computed at creation. | Compute once; store on order. |
| **OR-08 — Item snapshots** | Line items store `productName` and `unitPrice` snapshots at creation (survive later product edits/deletes). | Copy from product at create time. |
| **OR-09 — Initial state** | New orders start as `Pending` with `stockRestored: false`. | Defaults on create. |
| **OR-10 — Cancellation scope** | Cancellation is available for non-`Completed` orders by default (see PRD OQ-8); `Completed` is terminal. | UI hides/blocks cancel on Completed unless requirements change. |

### 4.1 Allowed Status Model

```
Pending ──► Processing ──► Completed   (terminal; cannot return to Pending)
   │            │
   └────► Cancelled ◄──────┘           (stock restored once; stockRestored=true)
```

| Transition | Allowed? |
|---|---|
| Pending → Processing | ✅ |
| Pending → Completed | ✅ (direct allowed unless OQ-7 changes) |
| Pending → Cancelled | ✅ (restore stock) |
| Processing → Completed | ✅ |
| Processing → Cancelled | ✅ (restore stock) |
| Completed → Pending | ❌ **FORBIDDEN (OR-06)** |
| Completed → Processing | ❌ treat as forbidden (Completed is terminal) |
| Completed → Cancelled | ❌ per OR-10 default |
| Cancelled → anything | ❌ no un-cancel in MVP |
| Cancelled → Cancelled | no-op (OR-05) |

### 4.2 Cancellation Pseudocode (canonical)

```javascript
function cancelOrder(state, orderId) {
  const order = findOrder(state, orderId);
  if (!order) return { ok: false, error: 'Order not found' };

  // OR-05: idempotency gate
  if (order.status === 'Cancelled' || order.stockRestored) {
    return { ok: true, data: order }; // already done — restore NOTHING
  }

  // OR-10: cannot cancel completed (default)
  if (order.status === 'Completed') {
    return { ok: false, error: 'Completed orders cannot be cancelled' };
  }

  // OR-04: restore stock once
  for (const item of order.items) {
    const product = findProduct(state, item.productId);
    if (product) {
      const previousStock = product.stock;
      product.stock += item.quantity;               // IR-01 safe (increasing)
      pushMovement(state, {
        productId: product.id, productName: product.name, sku: product.sku,
        delta: +item.quantity, previousStock, newStock: product.stock,
        reason: `Order ${order.id} cancellation restore`,
        timestamp: new Date().toISOString(),
      });
    }
  }

  order.status = 'Cancelled';
  order.stockRestored = true;                        // OR-05 latch
  logActivity(state, `Order ${order.id} cancelled — stock restored`);
  return { ok: true, data: order };
}
```

---

## 5. Dashboard & Analytics Rules (`js/dashboard.js`)

| ID | Rule | Enforcement |
|---|---|---|
| **DR-01 — Dynamic only** | Total Products, Total Orders, Total Revenue, Low-Stock Products, Recent Orders, Top-Selling Products are computed **directly from current `state`** on every render. Never hardcoded; never cached in a separate `localStorage` key. | Pure `computeMetrics(state)`. |
| **DR-02 — Revenue exclusion** | **Cancelled** orders are excluded from Total Revenue. | Filter `status !== 'Cancelled'` before summing `totalAmount`. |
| **DR-03 — Top-selling exclusion** | **Cancelled** order quantities are excluded from Top-Selling Products. | Aggregate only non-cancelled orders. |
| **DR-04 — Low-stock definition** | Low-Stock list: `0 < stock <= lowStockThreshold`. Out-of-stock (`stock === 0`) surfaced separately or clearly distinguished (PRD OQ-9). | Same helper as IR-02. |
| **DR-05 — Recent orders** | Recent Orders = newest by `createdAt` descending (N = UI constant, default 5 per PRD OQ-2). | `[...orders].sort(byCreatedAtDesc).slice(0, N)`. |

### 5.1 Metric Formulas

| Metric | Formula |
|---|---|
| Total Products | `state.products.length` |
| Total Orders | `state.orders.length` |
| Total Revenue | `Σ o.totalAmount` for `o.status !== 'Cancelled'` |
| Low-Stock Products | `products.filter(p => p.stock > 0 && p.stock <= p.lowStockThreshold)` |
| Out of Stock | `products.filter(p => p.stock === 0)` |
| Recent Orders | top N by `createdAt` desc |
| Top-Selling Products | `Σ item.quantity` per `productId` over non-cancelled orders, ranked desc |

---

## 6. Activity Log Rules (`js/activity.js`)

| ID | Rule | Enforcement |
|---|---|---|
| **AR-01 — Coverage** | Log an activity for **every**: product creation, product update, product deletion, stock adjustment, order creation, order status change, order cancellation. | Call `logActivity` inside each service success path. |
| **AR-02 — Shape** | Each activity has `id`, human-readable `description`, ISO `timestamp`. | Enforced by `logActivity` helper. |
| **AR-03 — Display order** | Shown newest-first. | Sort by `timestamp` desc on render. |

**Example descriptions:**
- `Product created: Wireless Mouse (SKU: WM-001)`
- `Product updated: Wireless Mouse`
- `Product deleted: Wireless Mouse (SKU: WM-001)`
- `Stock adjusted: Wireless Mouse −5 (Damaged unit)`
- `Order created: ORD-1001 —3 items, total 89.97`
- `Order status changed: ORD-1001 Pending → Processing`
- `Order cancelled: ORD-1001 — stock restored`

---

## 7. Cross-Cutting Rules

| ID | Rule | Source |
|---|---|---|
| **XR-01** | Service functions return `{ ok: true, data }` or `{ ok: false, error: "clear user-facing message" }` — **no `alert()`** in business logic. | AGENTS §6 |
| **XR-02** | Escape all user strings (`name`, `sku`, `customerName`, `reason`, …) with `escapeHtml()` before `innerHTML`. | AGENTS §6 |
| **XR-03** | No forbidden tech: React, Next.js, Vue, Svelte, Angular, jQuery, Tailwind Play CDN. Vanilla ES6+ modules only. | description §3, AGENTS §1 |
| **XR-04** | No real customer PII or production credentials anywhere. | description §8, AGENTS §1 |
| **XR-05** | Confirmation modal required before destructive actions: product deletion, order cancellation. | description §2.F |

---

## 8. Validation Quick Reference

| Entity | Field | Rule |
|---|---|---|
| Product | id | required, unique |
| Product | name | required, non-empty |
| Product | sku | required, unique case-insensitive (exclude self on edit) |
| Product | category | required, non-empty |
| Product | price | number ≥ 0 |
| Product | stock | integer ≥ 0 |
| Product | lowStockThreshold | integer ≥ 0 |
| Stock adjustment | delta | integer ≠ 0; resulting stock ≥ 0 |
| Stock adjustment | reason | required (recorded on movement) |
| Order | id | required, unique (`ORD-####` style) |
| Order | customerName | required, non-empty |
| Order | items | array length ≥ 1 |
| Order item | productId | must exist in `state.products` |
| Order item | quantity | integer > 0 AND ≤ product.stock at creation |
| Order item | unitPrice | number ≥ 0 (snapshot) |
| Order | status | one of Pending / Processing / Completed / Cancelled |
| Order | stockRestored | boolean; latched true after first restore |

---

## 9. Invariant Checklist (run before every release)

- [ ] Attempted stock decrease below 0 → rejected, stock unchanged, no movement (IR-01)
- [ ] Order with one insufficient item → whole order rejected, zero mutations (OR-01…03)
- [ ] Successful order → stock reduced on all items, movements logged (OR-01)
- [ ] Cancel once → stock restored, `stockRestored = true` (OR-04/05)
- [ ] Cancel twice → second call restores **nothing** (OR-05)
- [ ] Completed → Pending attempt → blocked (OR-06)
- [ ] Revenue after cancelling a paid order → decreases correctly (DR-02)
- [ ] Top-selling after cancel → quantities excluded (DR-03)
- [ ] Dashboard numbers update after each mutation with no cache key (DR-01)
- [ ] Every mutation produced an activity row with ISO timestamp (AR-01/02)
- [ ] Product name containing `<script>` renders as text (XR-02)
- [ ] Duplicate sku `ABC` vs `abc` rejected (PR-02)
- [ ] Edit product keeping its own sku → allowed (PR-02 self-exclusion)
- [ ] Search/sort/filter clears → original product order intact (PR-06)
