// products.js — Product CRUD, validation, search, category filter, price/stock sort
// Phase 1 stub. Implemented in Phase 3 (T3.1–T3.5). Returns { ok, data | error } (XR-01).

export function createProduct() {
  return { ok: false, error: 'createProduct() not implemented — Phase 3' };
}

export function updateProduct() {
  return { ok: false, error: 'updateProduct() not implemented — Phase 3' };
}

export function deleteProduct() {
  return { ok: false, error: 'deleteProduct() not implemented — Phase 3' };
}

export function searchProducts(products) {
  return [...(products || [])];
}

export function filterByCategory(products, category) {
  const list = [...(products || [])];
  if (!category || category === 'All') return list;
  return list.filter((p) => p.category === category);
}

export function sortProducts(products, key, dir = 'asc') {
  const list = [...(products || [])];
  const factor = dir === 'desc' ? -1 : 1;
  return list.sort((a, b) => factor * ((a[key] ?? 0) - (b[key] ?? 0)));
}
