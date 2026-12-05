import { describe, test, it, expect } from 'vitest';
import {
  createOrder,
  updateOrderStatus,
  cancelOrder,
  searchOrders,
  filterOrdersByStatus,
  getOrder,
  ALLOWED_TRANSITIONS,
} from '../js/orders.js';
import * as products from '../js/products.js';

// helper: pA stock 10 @10.5, pB stock 5 @7.25, pC stock 0
function freshState() {
  return {
    products: [
      { id: 'pA', name: 'Alpha', sku: 'A-1', category: 'Test', price: 10.5, stock: 10, lowStockThreshold: 2 },
      { id: 'pB', name: 'Beta', sku: 'B-1', category: 'Test', price: 7.25, stock: 5, lowStockThreshold: 2 },
      { id: 'pC', name: 'Gamma', sku: 'C-1', category: 'Test', price: 3, stock: 0, lowStockThreshold: 1 },
    ],
    orders: [],
    stockMovements: [],
    activities: [],
  };
}

const snapshot = (s) => JSON.stringify(s);
const arithmeticOk = (s) => s.stockMovements.every((m) => m.previousStock + m.delta === m.newStock);

describe('createOrder — atomic creation (AC-012, OR-07…09)', () => {
  it('should create an order with status Pending and stockRestored false', () => {
    // Arrange
    const s = freshState();
    // Act
    const res = createOrder(s, { customerName: 'Jordan Lee', items: [{ productId: 'pA', quantity: 2 }, { productId: 'pB', quantity: 3 }] });
    // Assert
    expect(res.ok).toBe(true);
    expect(res.data.status).toBe('Pending');
    expect(res.data.stockRestored).toBe(false);
  });

  it('should deduct stock from every line item', () => {
    // Arrange
    const s = freshState();
    // Act
    createOrder(s, { customerName: 'Jordan Lee', items: [{ productId: 'pA', quantity: 2 }, { productId: 'pB', quantity: 3 }] });
    // Assert
    expect(s.products[0].stock).toBe(8);  // 10 − 2
    expect(s.products[1].stock).toBe(2);  // 5 − 3
  });

  it('should log one negative-delta movement per item with valid arithmetic', () => {
    // Arrange
    const s = freshState();
    // Act
    createOrder(s, { customerName: 'Jordan Lee', items: [{ productId: 'pA', quantity: 2 }, { productId: 'pB', quantity: 3 }] });
    // Assert
    expect(s.stockMovements).toHaveLength(2);
    expect(s.stockMovements.every((m) => m.delta < 0)).toBe(true);
    expect(arithmeticOk(s)).toBe(true);
  });

  it('should compute totalAmount as Σ quantity × unitPrice (OR-07)', () => {
    // Arrange — 2×10.5 + 3×7.25 = 42.75
    const s = freshState();
    // Act
    const res = createOrder(s, { customerName: 'Jordan Lee', items: [{ productId: 'pA', quantity: 2 }, { productId: 'pB', quantity: 3 }] });
    // Assert
    expect(res.data.totalAmount).toBe(42.75);
  });

  it('should snapshot productName and unitPrice on each item (OR-08)', () => {
    // Arrange
    const s = freshState();
    // Act
    const res = createOrder(s, { customerName: 'Jordan Lee', items: [{ productId: 'pA', quantity: 2 }, { productId: 'pB', quantity: 3 }] });
    // Assert
    expect(res.data.items[0].productName).toBe('Alpha');
    expect(res.data.items[1].productName).toBe('Beta');
    expect(res.data.items[0].unitPrice).toBe(10.5);
    expect(res.data.items[1].unitPrice).toBe(7.25);
  });

  it('should generate ORD-#### ids that increment sequentially', () => {
    // Arrange
    const s = freshState();
    // Act
    const first = createOrder(s, { customerName: 'A', items: [{ productId: 'pA', quantity: 1 }] });
    const second = createOrder(s, { customerName: 'B', items: [{ productId: 'pA', quantity: 1 }] });
    // Assert
    expect(first.data.id).toMatch(/^ORD-\d+$/);
    expect(second.data.id).not.toBe(first.data.id);
    expect(Number(second.data.id.slice(4))).toBeGreaterThan(Number(first.data.id.slice(4)));
  });

  it('should store a parseable createdAt timestamp', () => {
    // Arrange
    const s = freshState();
    // Act
    const res = createOrder(s, { customerName: 'A', items: [{ productId: 'pA', quantity: 1 }] });
    // Assert
    expect(Number.isNaN(Date.parse(res.data.createdAt))).toBe(false);
  });

  it('should log an "Order created" activity naming the order id', () => {
    // Arrange
    const s = freshState();
    // Act
    const res = createOrder(s, { customerName: 'A', items: [{ productId: 'pA', quantity: 1 }] });
    // Assert
    expect(s.activities.some((a) => a.description.includes(`Order created: ${res.data.id}`))).toBe(true);
  });

  it('should find the order via getOrder and return null on a miss', () => {
    // Arrange
    const s = freshState();
    const res = createOrder(s, { customerName: 'A', items: [{ productId: 'pA', quantity: 1 }] });
    // Act / Assert
    expect(getOrder(s, res.data.id)).toBe(res.data);
    expect(getOrder(s, 'ORD-9999')).toBeNull();
  });
});

describe('createOrder — insufficient stock & atomicity (AC-011, OR-01…03)', () => {
  it('should reject a mixed sufficient/insufficient order naming the short product', () => {
    // Arrange
    const s = freshState();
    const before = snapshot(s);
    // Act — pA sufficient, pB short (6 > 5)
    const res = createOrder(s, { customerName: 'Test Buyer', items: [{ productId: 'pA', quantity: 5 }, { productId: 'pB', quantity: 6 }] });
    // Assert
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/Beta/);
    expect(snapshot(s)).toBe(before); // zero mutations
  });

  it('should leave both stocks, orders, movements and activities untouched on rejection', () => {
    // Arrange
    const s = freshState();
    // Act
    createOrder(s, { customerName: 'Test Buyer', items: [{ productId: 'pA', quantity: 5 }, { productId: 'pB', quantity: 6 }] });
    // Assert
    expect(s.products[0].stock).toBe(10);
    expect(s.products[1].stock).toBe(5);
    expect(s.orders).toHaveLength(0);
    expect(s.stockMovements).toHaveLength(0);
    expect(s.activities).toHaveLength(0);
  });

  it('should reject an out-of-stock product (qty > 0 stock)', () => {
    // Arrange
    const s = freshState();
    const before = snapshot(s);
    // Act
    const res = createOrder(s, { customerName: 'X', items: [{ productId: 'pC', quantity: 1 }] });
    // Assert
    expect(res.ok).toBe(false);
    expect(snapshot(s)).toBe(before);
  });

  it('should aggregate duplicate rows so split quantities cannot bypass stock', () => {
    // Arrange — pB stock 5; rows 3 + 3 = 6 > 5 must fail
    const s = freshState();
    const before = snapshot(s);
    // Act
    const res = createOrder(s, { customerName: 'Dup', items: [{ productId: 'pB', quantity: 3 }, { productId: 'pB', quantity: 3 }] });
    // Assert
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/Beta/);
    expect(snapshot(s)).toBe(before);
  });

  it('should accept duplicate rows whose aggregate fits the stock', () => {
    // Arrange — pA stock 10; rows 4 + 4 = 8 ≤ 10
    const s = freshState();
    // Act
    const res = createOrder(s, { customerName: 'Dup', items: [{ productId: 'pA', quantity: 4 }, { productId: 'pA', quantity: 4 }] });
    // Assert
    expect(res.ok).toBe(true);
    expect(s.products[0].stock).toBe(2); // 10 − 8 aggregate
  });
});

describe('createOrder — quantity & input validation (AC-013, OR-02)', () => {
  it.each([
    ['zero', 0],
    ['negative', -2],
    ['fractional', 1.5],
    ['NaN', NaN],
  ])('should reject a %s quantity', (_label, quantity) => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(createOrder(s, { customerName: 'X', items: [{ productId: 'pA', quantity }] }).ok).toBe(false);
  });

  it('should accept a numeric-string quantity via coercion', () => {
    // Arrange
    const s = freshState();
    // Act
    const res = createOrder(s, { customerName: 'X', items: [{ productId: 'pA', quantity: '3' }] });
    // Assert
    expect(res.ok).toBe(true);
  });

  it('should leave zero mutations after failed quantity validation', () => {
    // Arrange
    const s = freshState();
    const before = snapshot(s);
    // Act
    createOrder(s, { customerName: 'X', items: [{ productId: 'pA', quantity: 0 }] });
    // Assert
    expect(snapshot(s)).toBe(before);
  });

  it('should reject an empty customer name', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(createOrder(s, { customerName: '  ', items: [{ productId: 'pA', quantity: 1 }] }).ok).toBe(false);
  });

  it('should reject an empty items array', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(createOrder(s, { customerName: 'X', items: [] }).ok).toBe(false);
  });

  it('should reject a missing items array', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(createOrder(s, { customerName: 'X' }).ok).toBe(false);
  });

  it('should reject an unknown productId', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(createOrder(s, { customerName: 'X', items: [{ productId: 'nope', quantity: 1 }] }).ok).toBe(false);
  });

  it('should reject a null state', () => {
    // Arrange / Act / Assert
    expect(createOrder(null, { customerName: 'X', items: [] }).ok).toBe(false);
  });

  it('should leave zero mutations after all failed validations', () => {
    // Arrange
    const s = freshState();
    const before = snapshot(s);
    // Act
    createOrder(s, { customerName: '  ', items: [{ productId: 'pA', quantity: 1 }] });
    createOrder(s, { customerName: 'X', items: [] });
    createOrder(s, { customerName: 'X' });
    createOrder(s, { customerName: 'X', items: [{ productId: 'nope', quantity: 1 }] });
    createOrder(s, { customerName: 'X', items: [{ productId: 'pC', quantity: 1 }] });
    // Assert
    expect(snapshot(s)).toBe(before);
  });
});

describe('updateOrderStatus — transitions (AC-016, AC-017, OR-06)', () => {
  it('should allow Pending → Processing and log it', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'St', items: [{ productId: 'pA', quantity: 1 }] }).data;
    // Act
    const res = updateOrderStatus(s, o.id, 'Processing');
    // Assert
    expect(res.ok).toBe(true);
    expect(o.status).toBe('Processing');
    expect(s.activities.some((a) => a.description.includes('Pending → Processing'))).toBe(true);
  });

  it('should allow Processing → Completed', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'St', items: [{ productId: 'pA', quantity: 1 }] }).data;
    updateOrderStatus(s, o.id, 'Processing');
    // Act
    const res = updateOrderStatus(s, o.id, 'Completed');
    // Assert
    expect(res.ok).toBe(true);
    expect(o.status).toBe('Completed');
  });

  it('should no-op on same-status without logging a duplicate activity', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'St', items: [{ productId: 'pA', quantity: 1 }] }).data;
    updateOrderStatus(s, o.id, 'Completed');
    const n = s.activities.length;
    // Act
    const res = updateOrderStatus(s, o.id, 'Completed');
    // Assert
    expect(res.ok).toBe(true);
    expect(s.activities).toHaveLength(n);
  });

  it('should BLOCK Completed → Pending with zero mutations', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'St', items: [{ productId: 'pA', quantity: 1 }] }).data;
    updateOrderStatus(s, o.id, 'Completed');
    const before = snapshot(s);
    // Act
    const res = updateOrderStatus(s, o.id, 'Pending');
    // Assert
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/final|Completed/i);
    expect(o.status).toBe('Completed');
    expect(snapshot(s)).toBe(before);
  });

  it('should block Completed → Processing', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'St', items: [{ productId: 'pA', quantity: 1 }] }).data;
    updateOrderStatus(s, o.id, 'Completed');
    // Act / Assert
    expect(updateOrderStatus(s, o.id, 'Processing').ok).toBe(false);
  });

  it('should block Completed → Cancelled via status (must use cancelOrder)', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'St', items: [{ productId: 'pA', quantity: 1 }] }).data;
    updateOrderStatus(s, o.id, 'Completed');
    // Act / Assert
    expect(updateOrderStatus(s, o.id, 'Cancelled').ok).toBe(false);
  });

  it('should reject an invalid status value', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'St', items: [{ productId: 'pA', quantity: 1 }] }).data;
    // Act / Assert
    expect(updateOrderStatus(s, o.id, 'Shipped').ok).toBe(false);
  });

  it('should reject an unknown order id', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(updateOrderStatus(s, 'ORD-4040', 'Processing').ok).toBe(false);
  });

  it('should reject a null state', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'St', items: [{ productId: 'pA', quantity: 1 }] }).data;
    // Act / Assert
    expect(updateOrderStatus(null, o.id, 'Processing').ok).toBe(false);
  });
});

describe('status transition matrix (rules.md §4.1)', () => {
  function orderInStatus(from) {
    const s = freshState();
    const o = createOrder(s, { customerName: 'M', items: [{ productId: 'pA', quantity: 1 }] }).data;
    if (from !== 'Pending') {
      o.status = from;
      o.stockRestored = from === 'Cancelled';
    }
    return { s, o };
  }

  it.each([
    ['Pending', 'Processing', true],
    ['Pending', 'Completed', true],
    ['Processing', 'Completed', true],
    ['Processing', 'Pending', false],
    ['Cancelled', 'Pending', false],
    ['Cancelled', 'Processing', false],
    ['Cancelled', 'Completed', false],
  ])('%s → %s should be %s', (from, to, shouldAllow) => {
    // Arrange
    const { s, o } = orderInStatus(from);
    // Act
    const res = updateOrderStatus(s, o.id, to);
    // Assert
    expect(res.ok).toBe(shouldAllow);
  });

  it('should match the ALLOWED_TRANSITIONS map to the matrix', () => {
    // Arrange / Act / Assert
    expect(ALLOWED_TRANSITIONS).toEqual({
      Pending: ['Processing', 'Completed'],
      Processing: ['Completed'],
      Completed: [],
      Cancelled: [],
    });
  });
});

describe('cancelOrder — restoration (AC-014, OR-04)', () => {
  it('should restore stock for every line item', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'Canceller', items: [{ productId: 'pA', quantity: 4 }, { productId: 'pB', quantity: 2 }] }).data;
    // Act
    const res = cancelOrder(s, o.id);
    // Assert
    expect(res.ok).toBe(true);
    expect(o.status).toBe('Cancelled');
    expect(o.stockRestored).toBe(true);
    expect(s.products[0].stock).toBe(10); // 6 → 10
    expect(s.products[1].stock).toBe(5);  // 3 → 5
  });

  it('should add one positive-delta restore movement per item', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'Canceller', items: [{ productId: 'pA', quantity: 4 }, { productId: 'pB', quantity: 2 }] }).data;
    const afterCreate = s.stockMovements.length;
    // Act
    cancelOrder(s, o.id);
    // Assert
    expect(s.stockMovements).toHaveLength(afterCreate + 2);
    expect(s.stockMovements.slice(afterCreate).every((m) => m.delta > 0)).toBe(true);
    expect(s.stockMovements.slice(-2).every((m) => m.reason.includes(o.id))).toBe(true);
    expect(arithmeticOk(s)).toBe(true);
  });

  it('should log an "Order cancelled" activity', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'Canceller', items: [{ productId: 'pA', quantity: 1 }] }).data;
    // Act
    cancelOrder(s, o.id);
    // Assert
    expect(s.activities.some((a) => a.description.includes(`Order cancelled: ${o.id}`))).toBe(true);
  });
});

describe('cancelOrder — idempotency (AC-015, OR-05)', () => {
  it('should restore nothing on a second cancel', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'Idem', items: [{ productId: 'pA', quantity: 3 }] }).data;
    cancelOrder(s, o.id);
    const afterFirst = snapshot(s);
    // Act
    const second = cancelOrder(s, o.id);
    // Assert
    expect(second.ok).toBe(true);
    expect(second.alreadyCancelled).toBe(true);
    expect(s.products[0].stock).toBe(10);
    expect(snapshot(s)).toBe(afterFirst);
  });

  it('should remain a no-op on a third cancel (triple-click)', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'Idem', items: [{ productId: 'pA', quantity: 3 }] }).data;
    cancelOrder(s, o.id);
    const afterFirst = snapshot(s);
    // Act
    const third = cancelOrder(s, o.id);
    // Assert
    expect(third.ok).toBe(true);
    expect(third.alreadyCancelled).toBe(true);
    expect(snapshot(s)).toBe(afterFirst);
  });

  it('should treat a stockRestored latch alone as a restore barrier', () => {
    // Arrange — corrupted/manual latch without Cancelled status
    const s = freshState();
    const o = createOrder(s, { customerName: 'Latch', items: [{ productId: 'pA', quantity: 2 }] }).data;
    o.stockRestored = true;
    const stockBefore = s.products[0].stock;
    // Act
    cancelOrder(s, o.id);
    // Assert
    expect(s.products[0].stock).toBe(stockBefore);
  });
});

describe('cancelOrder — Completed is terminal (OR-10)', () => {
  it('should reject cancelling a Completed order with zero mutations', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'Done', items: [{ productId: 'pA', quantity: 2 }] }).data;
    updateOrderStatus(s, o.id, 'Completed');
    const before = snapshot(s);
    // Act
    const res = cancelOrder(s, o.id);
    // Assert
    expect(res.ok).toBe(false);
    expect(snapshot(s)).toBe(before);
    expect(o.status).toBe('Completed');
    expect(o.stockRestored).toBe(false);
  });

  it('should reject an unknown order id', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(cancelOrder(s, 'ORD-4040').ok).toBe(false);
  });

  it('should reject a null state', () => {
    // Arrange / Act / Assert
    expect(cancelOrder(null, 'ORD-1').ok).toBe(false);
  });
});

describe('searchOrders / filterOrdersByStatus (FR-035)', () => {
  function stateWithOrders() {
    const s = freshState();
    const o1 = createOrder(s, { customerName: 'Alice Smith', items: [{ productId: 'pA', quantity: 1 }] }).data;
    const o2 = createOrder(s, { customerName: 'Bob Jones', items: [{ productId: 'pB', quantity: 1 }] }).data;
    updateOrderStatus(s, o2.id, 'Processing');
    return { s, o1, o2 };
  }

  it('should search by order id', () => {
    // Arrange
    const { s, o1 } = stateWithOrders();
    // Act / Assert
    expect(searchOrders(s.orders, o1.id)).toHaveLength(1);
  });

  it('should search by customer name case-insensitively', () => {
    // Arrange
    const { s } = stateWithOrders();
    // Act / Assert
    expect(searchOrders(s.orders, 'alice')).toHaveLength(1);
  });

  it('should return a full copy for an empty query', () => {
    // Arrange
    const { s } = stateWithOrders();
    // Act / Assert
    expect(searchOrders(s.orders, '')).toHaveLength(2);
  });

  it('should return an empty array on a search miss', () => {
    // Arrange
    const { s } = stateWithOrders();
    // Act / Assert
    expect(searchOrders(s.orders, 'zzz')).toHaveLength(0);
  });

  it('should filter by Pending, Processing and All', () => {
    // Arrange
    const { s } = stateWithOrders();
    // Act / Assert
    expect(filterOrdersByStatus(s.orders, 'Pending')).toHaveLength(1);
    expect(filterOrdersByStatus(s.orders, 'Processing')).toHaveLength(1);
    expect(filterOrdersByStatus(s.orders, 'All')).toHaveLength(2);
  });

  it('should never mutate state during search/filter', () => {
    // Arrange
    const { s } = stateWithOrders();
    const before = snapshot(s);
    // Act
    searchOrders(s.orders, 'alice');
    filterOrdersByStatus(s.orders, 'Completed');
    // Assert
    expect(snapshot(s)).toBe(before);
  });

  it('should combine search and filter in sequence', () => {
    // Arrange
    const { s, o2 } = stateWithOrders();
    // Act
    const combined = filterOrdersByStatus(searchOrders(s.orders, 'bob'), 'Processing');
    // Assert
    expect(combined).toHaveLength(1);
    expect(combined[0].id).toBe(o2.id);
  });
});

describe('OQ-1 — product delete blocked while actively referenced', () => {
  it('should block deletion while an order is Pending', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'Ref', items: [{ productId: 'pA', quantity: 1 }] }).data;
    // Act
    const res = products.deleteProduct(s, 'pA');
    // Assert
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/ORD-/);
    expect(s.products.some((p) => p.id === 'pA')).toBe(true);
  });

  it('should block deletion while an order is Completed', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'Ref', items: [{ productId: 'pA', quantity: 1 }] }).data;
    updateOrderStatus(s, o.id, 'Completed');
    // Act / Assert
    expect(products.deleteProduct(s, 'pA').ok).toBe(false);
  });

  it('should allow deletion once the referencing order is Cancelled', () => {
    // Arrange
    const s = freshState();
    const o = createOrder(s, { customerName: 'Ref2', items: [{ productId: 'pA', quantity: 1 }] }).data;
    cancelOrder(s, o.id);
    // Act
    const res = products.deleteProduct(s, 'pA');
    // Assert
    expect(res.ok).toBe(true);
    expect(s.products.some((p) => p.id === 'pA')).toBe(false);
  });
});

describe('IR-01 end-to-end — full lifecycle never goes negative', () => {
  it('should drain, reject over-order, restore, and keep arithmetic valid', () => {
    // Arrange
    const s = freshState();
    // Act 1 — drain pB (5) with an exact order
    createOrder(s, { customerName: 'Drain', items: [{ productId: 'pB', quantity: 5 }] });
    // Assert
    expect(s.products[1].stock).toBe(0);
    // Act 2 — over-order on zero stock
    const over = createOrder(s, { customerName: 'Over', items: [{ productId: 'pB', quantity: 1 }] });
    expect(over.ok).toBe(false);
    // Act 3 — cancel restores
    cancelOrder(s, s.orders[0].id);
    expect(s.products[1].stock).toBe(5);
    // Assert — global invariants
    expect(s.products.every((p) => p.stock >= 0)).toBe(true);
    expect(arithmeticOk(s)).toBe(true);
  });
});
