import { describe, test, it, expect } from 'vitest';
import { computeMetrics } from '../js/dashboard.js';
import { logActivity, getRecentActivities } from '../js/activity.js';
import * as products from '../js/products.js';
import * as inv from '../js/inventory.js';
import * as orders from '../js/orders.js';
import { seedState } from '../js/storage.js';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const jsDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'js');

// helper: p1 low (3≤5), p2 out (0), p3 in (50>5)
function freshState() {
  return {
    products: [
      { id: 'p1', name: 'Widget', sku: 'W-1', category: 'Test', price: 10, stock: 3, lowStockThreshold: 5 },
      { id: 'p2', name: 'Gadget', sku: 'G-1', category: 'Test', price: 20, stock: 0, lowStockThreshold: 5 },
      { id: 'p3', name: 'Doohickey', sku: 'D-1', category: 'Test', price: 5, stock: 50, lowStockThreshold: 5 },
    ],
    orders: [],
    stockMovements: [],
    activities: [],
  };
}

const isoDaysAgo = (days) => new Date(Date.now() - days * 86400000).toISOString();

describe('computeMetrics — AC-018 / DR-02 revenue rules', () => {
  it('should exclude Cancelled orders from Total Revenue', () => {
    // Arrange — 100 + 50 + 25 = 175; cancelled 999 must NOT count
    const s = freshState();
    s.orders = [
      { id: 'ORD-1001', customerName: 'A', items: [], totalAmount: 100, status: 'Completed', stockRestored: false, createdAt: isoDaysAgo(5) },
      { id: 'ORD-1002', customerName: 'B', items: [], totalAmount: 50, status: 'Processing', stockRestored: false, createdAt: isoDaysAgo(4) },
      { id: 'ORD-1003', customerName: 'C', items: [], totalAmount: 25, status: 'Pending', stockRestored: false, createdAt: isoDaysAgo(3) },
      { id: 'ORD-1004', customerName: 'D', items: [], totalAmount: 999, status: 'Cancelled', stockRestored: true, createdAt: isoDaysAgo(2) },
    ];
    // Act
    const m = computeMetrics(s);
    // Assert
    expect(m.totalRevenue).toBe(175);
    expect(m.totalOrders).toBe(4); // counts all statuses
  });
});

describe('computeMetrics — AC-019 / DR-03 top-selling rules', () => {
  it('should exclude cancelled quantities from top-selling totals', () => {
    // Arrange — Doohickey: 2 (Completed) + 10 (Cancelled) → must be 2
    const s = freshState();
    s.orders = [
      { id: 'ORD-1001', customerName: 'A', items: [{ productId: 'p3', productName: 'Doohickey', quantity: 2, unitPrice: 5 }], totalAmount: 10, status: 'Completed', stockRestored: false, createdAt: isoDaysAgo(5) },
      { id: 'ORD-1002', customerName: 'B', items: [{ productId: 'p3', productName: 'Doohickey', quantity: 10, unitPrice: 5 }], totalAmount: 50, status: 'Cancelled', stockRestored: true, createdAt: isoDaysAgo(4) },
      { id: 'ORD-1003', customerName: 'C', items: [{ productId: 'p1', productName: 'Widget', quantity: 7, unitPrice: 10 }], totalAmount: 70, status: 'Pending', stockRestored: false, createdAt: isoDaysAgo(3) },
      { id: 'ORD-1004', customerName: 'D', items: [{ productId: 'p2', productName: 'Gadget', quantity: 50, unitPrice: 20 }], totalAmount: 1000, status: 'Cancelled', stockRestored: true, createdAt: isoDaysAgo(2) },
    ];
    // Act
    const m = computeMetrics(s);
    const byName = Object.fromEntries(m.topSelling.map((t) => [t.productName, t.units]));
    // Assert
    expect(byName['Doohickey']).toBe(2);
    expect('Gadget' in byName).toBe(false); // only in cancelled orders
    expect(byName['Widget']).toBe(7);
  });
});

describe('computeMetrics — AC-020 / DR-01 dynamic KPIs', () => {
  it('should increment Total Products on recompute after a create', () => {
    // Arrange
    const s = freshState();
    const before = computeMetrics(s);
    // Act
    products.createProduct(s, { name: 'Extra', sku: 'EX-1', category: 'Test', price: 1, stock: 9, lowStockThreshold: 1 });
    const after = computeMetrics(s);
    // Assert
    expect(after.totalProducts).toBe(before.totalProducts + 1);
    expect(after).not.toBe(before); // fresh object every call — no cache
  });

  it('should not mutate state while computing', () => {
    // Arrange
    const s = freshState();
    const before = JSON.stringify(s);
    // Act
    computeMetrics(s);
    // Assert
    expect(JSON.stringify(s)).toBe(before);
  });

  it('should drop revenue and top-selling quantity when an order is cancelled', () => {
    // Arrange
    const s = freshState();
    s.orders = [
      { id: 'ORD-1001', customerName: 'A', items: [{ productId: 'p3', productName: 'Doohickey', quantity: 1, unitPrice: 5 }], totalAmount: 5, status: 'Pending', stockRestored: false, createdAt: isoDaysAgo(1) },
      { id: 'ORD-1002', customerName: 'B', items: [], totalAmount: 40, status: 'Completed', stockRestored: false, createdAt: isoDaysAgo(2) },
    ];
    const revenueBefore = computeMetrics(s).totalRevenue;
    // Act
    orders.cancelOrder(s, 'ORD-1001');
    const revenueAfter = computeMetrics(s).totalRevenue;
    // Assert
    expect(revenueBefore).toBe(45);
    expect(revenueAfter).toBe(40);
    expect(computeMetrics(s).topSelling.find((t) => t.productId === 'p3')).toBeUndefined();
  });
});

describe('computeMetrics — DR-04 low vs out-of-stock separation', () => {
  it('should count low-stock and out-of-stock separately', () => {
    // Arrange
    const s = freshState(); // p1 low, p2 out, p3 in
    // Act
    const m = computeMetrics(s);
    // Assert
    expect(m.lowStockCount).toBe(1);
    expect(m.lowStock).toHaveLength(1);
    expect(m.lowStock[0].name).toBe('Widget');
    expect(m.outOfStockCount).toBe(1);
    expect(m.outOfStock).toHaveLength(1);
    expect(m.outOfStock[0].name).toBe('Gadget');
  });

  it('should never place an out-of-stock product in the low-stock list', () => {
    // Arrange
    const s = freshState();
    // Act
    const m = computeMetrics(s);
    // Assert
    expect(m.lowStock.some((p) => p.stock === 0)).toBe(false);
  });

  it('should count stock === threshold as low but stock 0 as out (boundary)', () => {
    // Arrange — move p3 to the boundary (50 → 5, threshold 5)
    const s = freshState();
    s.products[2].stock = 5;
    s.products[2].lowStockThreshold = 5;
    // Act
    const m = computeMetrics(s);
    // Assert
    expect(m.lowStockCount).toBe(2);
    expect(m.outOfStockCount).toBe(1);
  });
});

describe('computeMetrics — DR-05 recent orders', () => {
  it('should return at most 5 recent orders, newest first', () => {
    // Arrange — 7 orders, i=1 oldest … i=7 newest
    const s = freshState();
    for (let i = 1; i <= 7; i += 1) {
      s.orders.push({
        id: `ORD-10${String(i).padStart(2, '0')}`,
        customerName: `C${i}`,
        items: [],
        totalAmount: i,
        status: 'Pending',
        stockRestored: false,
        createdAt: isoDaysAgo(8 - i),
      });
    }
    // Act
    const m = computeMetrics(s);
    // Assert
    expect(m.recentOrders).toHaveLength(5);
    expect(m.recentOrders[0].id).toBe('ORD-1007');
    expect(m.recentOrders[4].id).toBe('ORD-1003');
  });
});

describe('T7.18 — dashboard recomputes after every mutation type (DR-01)', () => {
  it('should track KPIs through create → restock → order → status → cancel → threshold', () => {
    // Arrange
    const s = seedState();
    let m = computeMetrics(s);
    const p0 = m.totalProducts;
    const o0 = m.totalOrders;
    const r0 = m.totalRevenue;
    const low0 = m.lowStockCount;

    // Act 1 — product create
    products.createProduct(s, { name: 'Fresh', sku: 'FR-1', category: 'Cat', price: 3, stock: 3, lowStockThreshold: 5 });
    m = computeMetrics(s);
    // Assert
    expect(m.totalProducts).toBe(p0 + 1);
    expect(m.lowStockCount).toBe(low0 + 1);

    // Act 2 — restock above threshold
    const fresh = s.products.find((p) => p.sku === 'FR-1');
    inv.adjustStock(s, fresh.id, 100, 'restock');
    m = computeMetrics(s);
    expect(m.lowStockCount).toBe(low0);

    // Act 3 — order create (record baseline units first)
    const target = s.products.find((p) => p.stock >= 2 && p.price > 0);
    const unitsFor = (state, id) =>
      state.orders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + (o.items || []).filter((i) => i.productId === id).reduce((x, i) => x + i.quantity, 0), 0);
    const baselineUnits = unitsFor(s, target.id);
    const created = orders.createOrder(s, { customerName: 'Metric', items: [{ productId: target.id, quantity: 2 }] });
    const total = created.data.totalAmount;
    m = computeMetrics(s);
    expect(m.totalOrders).toBe(o0 + 1);
    expect(Math.abs(m.totalRevenue - (r0 + total))).toBeLessThan(0.001);
    expect(m.topSelling.some((t) => t.productId === target.id)).toBe(true);

    // Act 4 — status change reflected in recent orders
    orders.updateOrderStatus(s, created.data.id, 'Processing');
    m = computeMetrics(s);
    expect(m.recentOrders[0].id).toBe(created.data.id);
    expect(m.recentOrders[0].status).toBe('Processing');

    // Act 5 — cancel drops revenue back to baseline
    orders.cancelOrder(s, created.data.id);
    m = computeMetrics(s);
    expect(m.totalOrders).toBe(o0 + 1);
    expect(Math.abs(m.totalRevenue - r0)).toBeLessThan(0.001);
    expect(unitsFor(s, target.id)).toBe(baselineUnits);

    // Act 6 — threshold update flips classification
    const inStock = s.products.find((p) => p.stock > p.lowStockThreshold && p.stock > 0);
    const lowBefore = computeMetrics(s).lowStockCount;
    inv.updateThreshold(s, inStock.id, inStock.stock);
    m = computeMetrics(s);
    expect(m.lowStockCount).toBe(lowBefore + 1);
  });
});

describe('activity log — AR-01…03', () => {
  it('should produce an entry with id, description and ISO timestamp', () => {
    // Arrange
    const s = { activities: [] };
    // Act
    const entry = logActivity(s, 'Test entry');
    // Assert
    expect(typeof entry.id).toBe('string');
    expect(entry.id.length).toBeGreaterThan(0);
    expect(entry.description).toBe('Test entry');
    expect(Number.isNaN(Date.parse(entry.timestamp))).toBe(false);
    expect(s.activities).toHaveLength(1);
  });

  it('should safely no-op on a null state', () => {
    // Arrange / Act / Assert
    expect(logActivity(null, 'x')).toBeNull();
  });

  it('should return activities newest first with explicit timestamps (AR-03)', () => {
    // Arrange
    const s = { activities: [] };
    logActivity(s, 'old');
    s.activities[0].timestamp = '2026-01-01T00:00:00.000Z';
    logActivity(s, 'new');
    s.activities[1].timestamp = '2026-06-01T00:00:00.000Z';
    logActivity(s, 'mid');
    s.activities[2].timestamp = '2026-03-01T00:00:00.000Z';
    // Act
    const list = getRecentActivities(s, 10);
    // Assert
    expect(list.map((a) => a.description).join(',')).toBe('new,mid,old');
  });

  it('should respect the n limit', () => {
    // Arrange
    const s = { activities: [] };
    logActivity(s, 'a');
    logActivity(s, 'b');
    // Act / Assert
    expect(getRecentActivities(s, 1)).toHaveLength(1);
  });

  it('should break same-millisecond ties with insertion order (later = newer)', () => {
    // Arrange — identical timestamps
    const s = { activities: [] };
    logActivity(s, 'first');
    s.activities[0].timestamp = '2026-06-01T00:00:00.000Z';
    logActivity(s, 'second');
    s.activities[1].timestamp = '2026-06-01T00:00:00.000Z';
    // Act
    const list = getRecentActivities(s, 10);
    // Assert
    expect(list[0].description).toBe('second');
    expect(list[1].description).toBe('first');
  });
});

describe('AC-021 — all seven mutation types log an activity', () => {
  it('should log create, update, adjust, threshold, order create, status change, cancel, delete', () => {
    // Arrange
    const s = freshState();
    const count = () => s.activities.length;
    const last = () => s.activities[s.activities.length - 1]?.description ?? '';
    const isoOk = (a) => !Number.isNaN(Date.parse(a.timestamp));

    // Act + Assert — product create
    let n = count();
    const created = products.createProduct(s, { name: 'New Thing', sku: 'NT-1', category: 'Test', price: 5, stock: 7, lowStockThreshold: 2 });
    expect(count()).toBe(n + 1);
    expect(last()).toMatch(/Product created/);
    expect(isoOk(s.activities.at(-1))).toBe(true);

    // product update
    n = count();
    products.updateProduct(s, created.data.id, { price: 6 });
    expect(count()).toBe(n + 1);
    expect(last()).toMatch(/Product updated/);
    expect(isoOk(s.activities.at(-1))).toBe(true);

    // stock adjustment
    n = count();
    inv.adjustStock(s, created.data.id, -2, 'test reason');
    expect(count()).toBe(n + 1);
    expect(last()).toMatch(/Stock adjusted/);
    expect(isoOk(s.activities.at(-1))).toBe(true);

    // threshold update
    n = count();
    inv.updateThreshold(s, created.data.id, 4);
    expect(count()).toBe(n + 1);
    expect(last()).toMatch(/threshold/i);

    // order create
    n = count();
    const order = orders.createOrder(s, { customerName: 'Act Buyer', items: [{ productId: created.data.id, quantity: 1 }] });
    expect(count()).toBe(n + 1);
    expect(last()).toMatch(/Order created/);
    expect(isoOk(s.activities.at(-1))).toBe(true);

    // status change
    n = count();
    orders.updateOrderStatus(s, order.data.id, 'Processing');
    expect(count()).toBe(n + 1);
    expect(last()).toMatch(/status changed/);
    expect(isoOk(s.activities.at(-1))).toBe(true);

    // order cancel
    n = count();
    orders.cancelOrder(s, order.data.id);
    expect(count()).toBe(n + 1);
    expect(last()).toMatch(/Order cancelled/);
    expect(isoOk(s.activities.at(-1))).toBe(true);

    // product delete
    n = count();
    products.deleteProduct(s, created.data.id);
    expect(count()).toBe(n + 1);
    expect(last()).toMatch(/Product deleted/);
    expect(isoOk(s.activities.at(-1))).toBe(true);

    // every row has AR-02 shape
    expect(s.activities.every((a) => a.id && a.description && !Number.isNaN(Date.parse(a.timestamp)))).toBe(true);
  });
});

describe('DR-01 / FR-061 — source audits (no caching, localStorage confined)', () => {
  it('should reference localStorage only in storage.js', () => {
    // Arrange
    const files = readdirSync(jsDir).filter((f) => f.endsWith('.js'));
    // Act
    const withLocalStorage = files.filter((f) => readFileSync(join(jsDir, f), 'utf8').includes('localStorage'));
    // Assert
    expect(withLocalStorage).toEqual(['storage.js']);
  });

  it('should only write STORAGE_KEY from storage.js', () => {
    // Arrange
    const storageSrc = readFileSync(join(jsDir, 'storage.js'), 'utf8');
    // Act
    const setItemKeys = [...storageSrc.matchAll(/localStorage\.setItem\(\s*([^,]+)/g)].map((m) => m[1].trim());
    // Assert
    expect(setItemKeys.length).toBeGreaterThan(0);
    expect(setItemKeys.every((k) => k === 'STORAGE_KEY')).toBe(true);
  });

  it('should keep dashboard.js free of storage access and imports', () => {
    // Arrange
    const dashSrc = readFileSync(join(jsDir, 'dashboard.js'), 'utf8');
    // Act / Assert
    expect(dashSrc.includes('localStorage')).toBe(false);
    expect(dashSrc.includes('storage.js')).toBe(false);
  });
});

describe('seed data sanity (AC-001 / AC-018 on first launch)', () => {
  it('should seed 10 products and 5 orders', () => {
    // Arrange
    const seed = seedState();
    // Act
    const m = computeMetrics(seed);
    // Assert
    expect(m.totalProducts).toBe(10);
    expect(m.totalOrders).toBe(5);
  });

  it('should compute seed revenue excluding the cancelled order', () => {
    // Arrange
    const seed = seedState();
    // Act
    const m = computeMetrics(seed);
    const expected = seed.orders.filter((o) => o.status !== 'Cancelled').reduce((sum, o) => sum + o.totalAmount, 0);
    // Assert
    expect(m.totalRevenue).toBe(expected);
  });

  it('should include both low-stock and out-of-stock products in the seed', () => {
    // Arrange
    const seed = seedState();
    // Act
    const m = computeMetrics(seed);
    // Assert
    expect(m.lowStockCount).toBeGreaterThan(0);
    expect(m.outOfStockCount).toBeGreaterThan(0);
  });

  it('should keep seed stock movements arithmetically valid (IR-06)', () => {
    // Arrange
    const seed = seedState();
    // Act / Assert
    expect(seed.stockMovements.every((x) => x.previousStock + x.delta === x.newStock)).toBe(true);
  });
});
