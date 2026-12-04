// orders.js — Order creation, status transitions, cancellation & stock restoration
// Phase 5 (T5.1–T5.5). Returns { ok, data | error } (XR-01). Mutates state in memory;
// caller commits via saveState (app.js commit()).
// Rules: OR-01 atomic deduction · OR-02 insufficient stock · OR-03 no partial writes ·
// OR-04 restore on cancel · OR-05 idempotent cancel latch · OR-06 Completed terminal ·
// OR-07 totals · OR-08 item snapshots · OR-09 Pending/false defaults · OR-10 no cancel Completed.

import { logActivity } from './activity.js';
import { recordStockMovement } from './inventory.js';

export const ORDER_STATUSES = ['Pending', 'Processing', 'Completed', 'Cancelled'];

/** Allowed transitions (rules.md §4.1). Completed and Cancelled are terminal. */
export const ALLOWED_TRANSITIONS = {
  Pending: ['Processing', 'Completed'],
  Processing: ['Completed'],
  Completed: [],
  Cancelled: [],
};

/** ORD-1001 style: max existing numeric suffix + 1. */
function generateOrderId(state) {
  const orders = state.orders ?? [];
  let next = 1001;
  for (const order of orders) {
    const match = /^ORD-(\d+)$/.exec(String(order.id ?? ''));
    if (match) next = Math.max(next, Number(match[1]) + 1);
  }
  let id = `ORD-${next}`;
  while (orders.some((o) => o.id === id)) {
    next += 1;
    id = `ORD-${next}`;
  }
  return id;
}

/**
 * Create an order with atomic stock deduction (FR-030…033 / Flow C).
 * Phase A validates EVERY line item (existence, qty integer > 0, aggregate qty ≤ stock)
 * with ZERO mutations; Phase B deducts, logs movements, appends the order, logs activity.
 * @param {object} state
 * @param {{customerName: string, items: {productId: string, quantity: number}[]}} input
 * @returns {{ok:true, data:object} | {ok:false, error:string}}
 */
export function createOrder(state, input) {
  if (!state || !Array.isArray(state.products) || !Array.isArray(state.orders)) {
    return { ok: false, error: 'Application state is unavailable.' };
  }

  // ---- Phase A: validate all — no writes yet (OR-01, OR-03) ----
  const customerName = String(input?.customerName ?? '').trim();
  if (!customerName) {
    return { ok: false, error: 'Customer name is required.' };
  }

  const rawItems = Array.isArray(input?.items) ? input.items : [];
  if (rawItems.length === 0) {
    return { ok: false, error: 'Add at least one line item.' };
  }

  const resolved = [];
  for (const raw of rawItems) {
    const productId = String(raw?.productId ?? '');
    const product = state.products.find((p) => p.id === productId);
    if (!product) {
      return { ok: false, error: 'One of the selected products no longer exists.' };
    }
    const quantity = Number(raw?.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      return {
        ok: false,
        error: `Quantity for "${product.name}" must be a whole number greater than 0.`,
      };
    }
    resolved.push({ product, quantity });
  }

  // Aggregate per product so duplicate rows cannot bypass the stock check (IR-01).
  const requiredByProduct = new Map();
  for (const { product, quantity } of resolved) {
    requiredByProduct.set(product.id, (requiredByProduct.get(product.id) || 0) + quantity);
  }
  for (const [productId, required] of requiredByProduct) {
    const product = state.products.find((p) => p.id === productId);
    if (required > product.stock) {
      return {
        ok: false,
        error: `Insufficient stock for "${product.name}": requested ${required}, only ${product.stock} available.`,
      };
    }
  }

  // ---- Phase B: deduct all (OR-01), then persist order (OR-07…09) ----
  const id = generateOrderId(state);
  const items = resolved.map(({ product, quantity }) => ({
    productId: product.id,
    productName: product.name,
    quantity,
    unitPrice: product.price,
  }));

  for (const item of items) {
    const product = state.products.find((p) => p.id === item.productId);
    const previousStock = product.stock;
    product.stock -= item.quantity; // IR-01 safe: validated above
    recordStockMovement(state, {
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      delta: -item.quantity,
      previousStock,
      newStock: product.stock,
      reason: `Order ${id} deduction`,
    });
  }

  const totalCents = items.reduce((sum, item) => sum + item.quantity * Math.round(item.unitPrice * 100), 0);
  const order = {
    id,
    customerName,
    items,
    totalAmount: totalCents / 100,
    status: 'Pending',
    stockRestored: false,
    createdAt: new Date().toISOString(),
  };

  state.orders.push(order);
  logActivity(
    state,
    `Order created: ${id} — ${items.length} line item${items.length === 1 ? '' : 's'}, total ${order.totalAmount.toFixed(2)}`
  );
  return { ok: true, data: order };
}

/**
 * Change order status among Pending/Processing/Completed (FR-036 / OR-06).
 * Cancellation is NOT a status change — it must go through cancelOrder so stock
 * is restored; `Cancelled` is rejected here to prevent bypassing restoration.
 * @param {object} state
 * @param {string} orderId
 * @param {'Pending'|'Processing'|'Completed'} status
 * @returns {{ok:true, data:object} | {ok:false, error:string}}
 */
export function updateOrderStatus(state, orderId, status) {
  if (!state || !Array.isArray(state.orders)) {
    return { ok: false, error: 'Application state is unavailable.' };
  }

  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return { ok: false, error: 'Order not found.' };

  if (!ORDER_STATUSES.includes(status)) {
    return { ok: false, error: 'Invalid order status.' };
  }
  if (status === 'Cancelled') {
    return {
      ok: false,
      error: 'Use cancellation to move an order to Cancelled — stock must be restored.',
    };
  }
  if (order.status === status) {
    return { ok: true, data: order }; // no-op, no duplicate activity
  }

  const allowed = ALLOWED_TRANSITIONS[order.status] ?? [];
  if (!allowed.includes(status)) {
    if (order.status === 'Completed') {
      return { ok: false, error: 'Completed orders are final — status cannot be changed.' };
    }
    if (order.status === 'Cancelled') {
      return { ok: false, error: 'Cancelled orders cannot be reactivated.' };
    }
    return {
      ok: false,
      error: `Cannot change status from "${order.status}" to "${status}".`,
    };
  }

  const previous = order.status;
  order.status = status;
  logActivity(state, `Order status changed: ${order.id} ${previous} → ${status}`);
  return { ok: true, data: order };
}

/**
 * Cancel an order idempotently (FR-037…039 / OR-04, OR-05, OR-10).
 * - Already cancelled / stockRestored → ok no-op, restores NOTHING (sets alreadyCancelled).
 * - Completed → rejected (terminal).
 * - Otherwise restores stock once per line item, latches stockRestored, logs movements + activity.
 * @returns {{ok:true, data:object, alreadyCancelled?:boolean} | {ok:false, error:string}}
 */
export function cancelOrder(state, orderId) {
  if (!state || !Array.isArray(state.orders)) {
    return { ok: false, error: 'Application state is unavailable.' };
  }

  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return { ok: false, error: 'Order not found.' };

  // OR-05 idempotency gate — zero mutations on repeat cancels (AC-015).
  if (order.status === 'Cancelled' || order.stockRestored) {
    return { ok: true, data: order, alreadyCancelled: true };
  }

  // OR-10: Completed is terminal.
  if (order.status === 'Completed') {
    return { ok: false, error: 'Completed orders cannot be cancelled.' };
  }

  // OR-04: restore stock once per line item.
  for (const item of order.items) {
    const product = state.products.find((p) => p.id === item.productId);
    if (!product) continue; // product removed outside active orders — snapshot keeps history
    const previousStock = product.stock;
    product.stock += item.quantity; // IR-01 safe (increasing)
    recordStockMovement(state, {
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      delta: item.quantity,
      previousStock,
      newStock: product.stock,
      reason: `Order ${order.id} cancellation restore`,
    });
  }

  order.status = 'Cancelled';
  order.stockRestored = true; // OR-05 latch
  logActivity(state, `Order cancelled: ${order.id} — stock restored`);
  return { ok: true, data: order };
}

/** Case-insensitive search on order id and customer name (FR-035). Returns a copy. */
export function searchOrders(orders, query) {
  const list = [...(orders ?? [])];
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (o) =>
      String(o.id ?? '').toLowerCase().includes(q) ||
      String(o.customerName ?? '').toLowerCase().includes(q)
  );
}

/** Filter by status (FR-035). 'All' returns a copy unfiltered. */
export function filterOrdersByStatus(orders, status) {
  const list = [...(orders ?? [])];
  if (!status || status === 'All') return list;
  return list.filter((o) => o.status === status);
}

/** Detail lookup (architecture §3.4). */
export function getOrder(state, id) {
  return (state?.orders ?? []).find((o) => o.id === id) ?? null;
}
