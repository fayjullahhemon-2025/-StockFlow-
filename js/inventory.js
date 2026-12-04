// inventory.js — Stock adjustments (+/-), threshold updates, stock status, history log
// Phase 1 stub. Implemented in Phase 4 (T4.1–T4.5). Invariant: stock never < 0 (IR-01).

export function adjustStock() {
  return { ok: false, error: 'adjustStock() not implemented — Phase 4' };
}

export function updateThreshold() {
  return { ok: false, error: 'updateThreshold() not implemented — Phase 4' };
}

export function getStockStatus(product) {
  if (!product) return 'Unknown';
  if (product.stock === 0) return 'Out of Stock';
  if (product.stock <= product.lowStockThreshold) return 'Low Stock';
  return 'In Stock';
}

export function getStockMovements(state, productId) {
  const movements = state?.stockMovements || [];
  if (!productId) return [...movements];
  return movements.filter((m) => m.productId === productId);
}
