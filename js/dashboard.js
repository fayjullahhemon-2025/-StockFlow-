// dashboard.js — Dynamic KPIs, low-stock list, recent orders, top-selling calculation
// Phase 1 stub. Implemented in Phase 6 (T6.4–T6.5).
// Rules: compute from state only (DR-01); exclude Cancelled from revenue/top-selling (DR-02…03).

export function computeMetrics(state) {
  const products = state?.products || [];
  const orders = state?.orders || [];
  const nonCancelled = orders.filter((o) => o.status !== 'Cancelled');

  const totalRevenue = nonCancelled.reduce((sum, o) => sum + (Number(o.totalAmount) || 0), 0);

  const lowStock = products.filter(
    (p) => p.stock > 0 && p.stock <= p.lowStockThreshold
  );
  const outOfStock = products.filter((p) => p.stock === 0);

  const recentOrders = [...orders]
    .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
    .slice(0, 5);

  const unitsByProduct = new Map();
  const nameSnapshots = new Map();
  for (const order of nonCancelled) {
    for (const item of order.items || []) {
      const key = item.productId;
      unitsByProduct.set(key, (unitsByProduct.get(key) || 0) + (Number(item.quantity) || 0));
      if (item.productName && !nameSnapshots.has(key)) {
        nameSnapshots.set(key, item.productName);
      }
    }
  }
  const topSelling = [...unitsByProduct.entries()]
    .map(([productId, units]) => {
      const product = products.find((p) => p.id === productId);
      return {
        productId,
        productName: product?.name || nameSnapshots.get(productId) || productId,
        units,
      };
    })
    .sort((a, b) => b.units - a.units)
    .slice(0, 5);

  return {
    totalProducts: products.length,
    totalOrders: orders.length,
    totalRevenue,
    lowStockCount: lowStock.length,
    lowStock,
    outOfStockCount: outOfStock.length,
    outOfStock,
    recentOrders,
    topSelling,
  };
}
