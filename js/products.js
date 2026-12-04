// products.js — Product CRUD, validation, search, category filter, price/stock sort
// Phase 3 (T3.1–T3.5). Returns { ok, data | error } (XR-01). Mutates state in memory;
// caller commits via saveState (app.js commit()).
// Rules: PR-01 unique id · PR-02 case-insensitive unique sku (exclude self on edit) ·
// PR-03…05 non-negative numbers · PR-06 queries on copies.

import { logActivity } from './activity.js';
import { recordStockMovement } from './inventory.js';

function generateId(state) {
  let id;
  do {
    id = `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
  } while (state.products.some((p) => p.id === id));
  return id;
}

/**
 * Validate product fields against state (PR-01…05).
 * @param {object} input raw field values
 * @param {object} state application state
 * @param {string|null} excludeId product id to exclude from sku uniqueness (edit)
 * @returns {{ok:true, data:object} | {ok:false, error:string}}
 */
export function validateProductInput(input, state, excludeId = null) {
  const name = String(input?.name ?? '').trim();
  const sku = String(input?.sku ?? '').trim();
  const category = String(input?.category ?? '').trim();

  if (!name) return { ok: false, error: 'Product name is required.' };
  if (!sku) return { ok: false, error: 'SKU is required.' };
  if (!category) return { ok: false, error: 'Category is required.' };

  const price = Number(input?.price);
  const stock = Number(input?.stock);
  const threshold = Number(input?.lowStockThreshold);

  if (!Number.isFinite(price) || price < 0) {
    return { ok: false, error: 'Price must be a number greater than or equal to 0.' };
  }
  if (!Number.isInteger(stock) || stock < 0) {
    return { ok: false, error: 'Stock must be an integer greater than or equal to 0.' };
  }
  if (!Number.isInteger(threshold) || threshold < 0) {
    return {
      ok: false,
      error: 'Low-stock threshold must be an integer greater than or equal to 0.',
    };
  }

  // PR-02: case-insensitive unique sku; exclude self when editing
  const skuLower = sku.toLowerCase();
  const duplicate = (state?.products ?? []).some(
    (p) => p.id !== excludeId && String(p.sku).toLowerCase() === skuLower
  );
  if (duplicate) {
    return { ok: false, error: 'SKU already exists. Use a different SKU.' };
  }

  return {
    ok: true,
    data: {
      name,
      sku,
      category,
      price,
      stock,
      lowStockThreshold: threshold,
    },
  };
}

/**
 * Create a product (FR-010). Logs activity (FR-018 / AR-01).
 * @returns {{ok:true, data:object} | {ok:false, error:string}}
 */
export function createProduct(state, input) {
  if (!state || !Array.isArray(state.products)) {
    return { ok: false, error: 'Application state is unavailable.' };
  }

  const validation = validateProductInput(input, state, null);
  if (!validation.ok) return validation;

  const product = {
    id: generateId(state),
    ...validation.data,
  };

  state.products.push(product);
  logActivity(state, `Product created: ${product.name} (SKU: ${product.sku})`);
  return { ok: true, data: product };
}

/**
 * Update a product (FR-011). Self-excluding sku check (PR-02).
 * @returns {{ok:true, data:object} | {ok:false, error:string}}
 */
export function updateProduct(state, id, patch) {
  if (!state || !Array.isArray(state.products)) {
    return { ok: false, error: 'Application state is unavailable.' };
  }

  const product = state.products.find((p) => p.id === id);
  if (!product) return { ok: false, error: 'Product not found.' };

  const validation = validateProductInput({ ...product, ...patch }, state, id);
  if (!validation.ok) return validation;

  const previousStock = product.stock;

  product.name = validation.data.name;
  product.sku = validation.data.sku;
  product.category = validation.data.category;
  product.price = validation.data.price;
  product.stock = validation.data.stock;
  product.lowStockThreshold = validation.data.lowStockThreshold;

  // FR-024: a stock change via product edit must also append a movement (IR-03, IR-06).
  if (product.stock !== previousStock) {
    recordStockMovement(state, {
      productId: product.id,
      productName: product.name,
      sku: product.sku,
      delta: product.stock - previousStock,
      previousStock,
      newStock: product.stock,
      reason: 'Product edit',
    });
  }

  logActivity(state, `Product updated: ${product.name} (SKU: ${product.sku})`);
  return { ok: true, data: product };
}

/**
 * Delete a product by id (FR-012). Confirmation is handled in the UI (XR-05).
 * Historical orders keep name/price snapshots (OQ-1 default: simple delete in MVP).
 * @returns {{ok:true, data:object} | {ok:false, error:string}}
 */
export function deleteProduct(state, id) {
  if (!state || !Array.isArray(state.products)) {
    return { ok: false, error: 'Application state is unavailable.' };
  }

  const index = state.products.findIndex((p) => p.id === id);
  if (index === -1) return { ok: false, error: 'Product not found.' };

  // OQ-1 default: block deletion when a non-cancelled order references the product,
  // so cancellation can always restore stock (OR-04) and history stays consistent.
  const referencingOrder = (state.orders ?? []).find(
    (o) => o.status !== 'Cancelled' && (o.items ?? []).some((item) => item.productId === id)
  );
  if (referencingOrder) {
    return {
      ok: false,
      error: `Cannot delete "${state.products[index].name}" — referenced by order ${referencingOrder.id}.`,
    };
  }

  const [removed] = state.products.splice(index, 1);
  logActivity(state, `Product deleted: ${removed.name} (SKU: ${removed.sku})`);
  return { ok: true, data: removed };
}

/** Case-insensitive substring search on name and sku (FR-014). Returns a copy (PR-06). */
export function searchProducts(products, query) {
  const list = [...(products ?? [])];
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return list;
  return list.filter(
    (p) =>
      String(p.name ?? '').toLowerCase().includes(q) ||
      String(p.sku ?? '').toLowerCase().includes(q)
  );
}

/** Filter by category (FR-015). Returns a copy (PR-06). 'All' = no filter. */
export function filterByCategory(products, category) {
  const list = [...(products ?? [])];
  if (!category || category === 'All') return list;
  return list.filter((p) => p.category === category);
}

/**
 * Sort by price, stock, name, sku, or category (FR-016). Returns a copy (PR-06).
 * @param {'price'|'stock'|'name'|'sku'|'category'} key
 * @param {'asc'|'desc'} dir
 */
export function sortProducts(products, key, dir = 'asc') {
  const list = [...(products ?? [])];
  const factor = dir === 'desc' ? -1 : 1;

  if (key === 'name' || key === 'sku' || key === 'category') {
    return list.sort(
      (a, b) => factor * String(a[key] ?? '').localeCompare(String(b[key] ?? ''))
    );
  }

  // price, stock, numeric fallback
  return list.sort(
    (a, b) => factor * ((Number(a[key]) || 0) - (Number(b[key]) || 0))
  );
}

/** Distinct categories for filter dropdown, sorted (FR-015). */
export function getProductCategories(products) {
  const set = new Set();
  for (const p of products ?? []) {
    const cat = String(p.category ?? '').trim();
    if (cat) set.add(cat);
  }
  return [...set].sort((a, b) => a.localeCompare(b));
}
