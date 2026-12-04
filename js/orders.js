// orders.js — Order creation, status transitions, cancellation & stock restoration
// Phase 1 stub. Implemented in Phase 5 (T5.1–T5.5).
// Invariants: atomic deduction (OR-01), idempotent cancel (OR-05), Completed lock (OR-06).

export function createOrder() {
  return { ok: false, error: 'createOrder() not implemented — Phase 5' };
}

export function updateOrderStatus() {
  return { ok: false, error: 'updateOrderStatus() not implemented — Phase 5' };
}

export function cancelOrder() {
  return { ok: false, error: 'cancelOrder() not implemented — Phase 5' };
}

export function searchOrders(orders, query, statusFilter) {
  let list = [...(orders || [])];
  if (statusFilter && statusFilter !== 'All') {
    list = list.filter((o) => o.status === statusFilter);
  }
  if (query) {
    const q = String(query).toLowerCase();
    list = list.filter(
      (o) =>
        String(o.id || '').toLowerCase().includes(q) ||
        String(o.customerName || '').toLowerCase().includes(q)
    );
  }
  return list;
}

export function getOrder(state, orderId) {
  return (state?.orders || []).find((o) => o.id === orderId) || null;
}
