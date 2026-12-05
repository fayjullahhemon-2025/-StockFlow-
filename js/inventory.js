// inventory.js — Stock adjustments (+/-), threshold updates, stock status, history log
// Phase 4 (T4.1–T4.3). Returns { ok, data | error } (XR-01). Mutates state in memory;
// caller commits via saveState (app.js commit()).
// Rules: IR-01 non-negative stock · IR-02 status matrix · IR-03 movement logging ·
// IR-04 adjustment validation · IR-05 threshold validation · IR-06 history integrity.

import { logActivity } from './activity.js';

/**
 * Three-way stock status matrix (IR-02 / FR-023).
 * stock === 0 → Out of Stock · 0 < stock <= threshold → Low Stock · stock > threshold → In Stock.
 * @param {object} product
 * @returns {'In Stock'|'Low Stock'|'Out of Stock'|'Unknown'}
 */
export function getStockStatus(product) {
  if (!product) return 'Unknown';
  if (product.stock === 0) return 'Out of Stock';
  if (product.stock <= product.lowStockThreshold) return 'Low Stock';
  return 'In Stock';
}

/**
 * Append a stockMovements record (IR-03 / FR-024). Shared with orders.js (Phase 5).
 * Caller must have already applied the stock change; `newStock` must equal
 * `previousStock + delta` (IR-06).
 * @returns {object} the appended movement
 */
export function recordStockMovement(state, { productId, productName, sku, delta, previousStock, newStock, reason, timestamp }) {
  if (!Array.isArray(state?.stockMovements)) state.stockMovements = [];
  const movement = {
    id: `sm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`,
    productId,
    productName,
    sku,
    delta,
    previousStock,
    newStock,
    reason: String(reason ?? ''),
    timestamp: timestamp || new Date().toISOString(),
  };
  state.stockMovements.push(movement);
  return movement;
}

/**
 * Manually adjust a product's stock (FR-020 / FR-021 / Flow B).
 * - `delta` must be a non-zero integer (sign gives direction) (IR-04).
 * - Rejects any adjustment that would make `stock < 0` (IR-01) — validated BEFORE mutate.
 * - On success: updates stock, appends movement (IR-03, IR-06), logs activity (FR-025).
 * @param {object} state
 * @param {string} productId
 * @param {number} delta signed non-zero integer
 * @param {string} reason required audit reason
 * @returns {{ok:true, data:object} | {ok:false, error:string}}
 */
export function adjustStock(state, productId, delta, reason) {
  if (!state || !Array.isArray(state.products)) {
    return { ok: false, error: 'Application state is unavailable.' };
  }

  const product = state.products.find((p) => p.id === productId);
  if (!product) return { ok: false, error: 'Product not found.' };

  const amount = Number(delta);
  if (!Number.isInteger(amount) || amount === 0) {
    return { ok: false, error: 'Adjustment amount must be a non-zero whole number.' };
  }

  const cleanReason = String(reason ?? '').trim();
  if (!cleanReason) {
    return { ok: false, error: 'A reason for the stock adjustment is required.' };
  }

  const previousStock = product.stock;
  const newStock = previousStock + amount;
  if (newStock < 0) {
    return {
      ok: false,
      error: `Cannot decrease "${product.name}" below 0 — current stock is ${previousStock}.`,
    };
  }

  product.stock = newStock;
  const movement = recordStockMovement(state, {
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    delta: amount,
    previousStock,
    newStock,
    reason: cleanReason,
  });
  logActivity(
    state,
    `Stock adjusted: ${product.name} ${amount > 0 ? `+${amount}` : amount} (${cleanReason})`
  );
  return { ok: true, data: movement };
}

/**
 * Update a product's low-stock threshold (FR-022 / IR-05): integer >= 0.
 * Status is derived live from the matrix, so no status field is stored.
 * @param {object} state
 * @param {string} productId
 * @param {number} threshold
 * @returns {{ok:true, data:object} | {ok:false, error:string}}
 */
export function updateThreshold(state, productId, threshold) {
  if (!state || !Array.isArray(state.products)) {
    return { ok: false, error: 'Application state is unavailable.' };
  }

  const product = state.products.find((p) => p.id === productId);
  if (!product) return { ok: false, error: 'Product not found.' };

  const value = Number(threshold);
  if (!Number.isInteger(value) || value < 0) {
    return { ok: false, error: 'Low-stock threshold must be an integer greater than or equal to 0.' };
  }

  product.lowStockThreshold = value;
  logActivity(state, `Stock threshold updated: ${product.name} → ${value}`);
  return { ok: true, data: product };
}

/**
 * Stock movement history, newest first (FR-024 / FR-026).
 * @param {object} state
 * @param {string} [productId] optional filter for a single product
 * @returns {object[]} copy — never mutates stored order
 */
export function getStockMovements(state, productId) {
  const movements = [...(state?.stockMovements ?? [])];
  const filtered = productId
    ? movements.filter((m) => m.productId === productId)
    : movements;
  // Newest first; same-millisecond ties fall back to insertion order (later = newer).
  const index = new Map(filtered.map((m, i) => [m, i]));
  return filtered.sort(
    (a, b) => String(b.timestamp ?? '').localeCompare(String(a.timestamp ?? '')) || index.get(b) - index.get(a)
  );
}
