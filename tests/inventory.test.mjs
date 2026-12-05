import { describe, test, it, expect } from 'vitest';
import {
  adjustStock,
  updateThreshold,
  getStockStatus,
  getStockMovements,
  recordStockMovement,
} from '../js/inventory.js';
import * as products from '../js/products.js';
import { emptyState } from '../js/storage.js';

// helper: three products — p1 stock 5, p2 stock 0, p3 stock 8 (thr 10 → low)
function freshState() {
  return {
    products: [
      { id: 'p1', name: 'Widget', sku: 'W-1', category: 'Test', price: 10, stock: 5, lowStockThreshold: 3 },
      { id: 'p2', name: 'Gadget', sku: 'G-1', category: 'Test', price: 20, stock: 0, lowStockThreshold: 5 },
      { id: 'p3', name: 'Doohickey', sku: 'D-1', category: 'Test', price: 30, stock: 8, lowStockThreshold: 10 },
    ],
    orders: [],
    stockMovements: [],
    activities: [],
  };
}

const snapshot = (s) => JSON.stringify(s);

describe('getStockStatus — IR-02 status matrix (AC-010)', () => {
  it('should return "Out of Stock" when stock is 0', () => {
    // Arrange / Act / Assert
    expect(getStockStatus({ stock: 0, lowStockThreshold: 5 })).toBe('Out of Stock');
  });

  it('should return "Low Stock" when 0 < stock <= threshold', () => {
    // Arrange / Act / Assert
    expect(getStockStatus({ stock: 3, lowStockThreshold: 5 })).toBe('Low Stock');
  });

  it('should return "Low Stock" when stock equals the threshold exactly', () => {
    // Arrange / Act / Assert
    expect(getStockStatus({ stock: 5, lowStockThreshold: 5 })).toBe('Low Stock');
  });

  it('should return "In Stock" when stock is above the threshold', () => {
    // Arrange / Act / Assert
    expect(getStockStatus({ stock: 6, lowStockThreshold: 5 })).toBe('In Stock');
  });

  it('should return "Out of Stock" when stock and threshold are both 0', () => {
    // Arrange / Act / Assert
    expect(getStockStatus({ stock: 0, lowStockThreshold: 0 })).toBe('Out of Stock');
  });

  it('should return "Unknown" for a null product', () => {
    // Arrange / Act / Assert
    expect(getStockStatus(null)).toBe('Unknown');
  });
});

describe('adjustStock — increase (AC-009, IR-03, IR-06)', () => {
  it('should accept +3 and move stock from 5 to 8', () => {
    // Arrange
    const s = freshState();
    // Act
    const res = adjustStock(s, 'p1', 3, 'Restock delivery');
    // Assert
    expect(res.ok).toBe(true);
    expect(s.products[0].stock).toBe(8);
  });

  it('should log a movement with correct delta, previousStock and newStock', () => {
    // Arrange
    const s = freshState();
    // Act
    adjustStock(s, 'p1', 3, 'Restock delivery');
    const m = s.stockMovements[0];
    // Assert
    expect(m.delta).toBe(3);
    expect(m.previousStock).toBe(5);
    expect(m.newStock).toBe(8);
    expect(m.previousStock + m.delta).toBe(m.newStock); // IR-06
  });

  it('should record every FR-024 movement field', () => {
    // Arrange
    const s = freshState();
    // Act
    adjustStock(s, 'p1', 3, 'Restock delivery');
    const m = s.stockMovements[0];
    // Assert
    const required = ['id', 'productId', 'productName', 'sku', 'delta', 'previousStock', 'newStock', 'reason', 'timestamp'];
    for (const key of required) expect(m).toHaveProperty(key);
  });

  it('should store the reason on the movement (IR-04)', () => {
    // Arrange
    const s = freshState();
    // Act
    adjustStock(s, 'p1', 3, 'Restock delivery');
    // Assert
    expect(s.stockMovements[0].reason).toBe('Restock delivery');
  });

  it('should log a "Stock adjusted" activity (FR-025)', () => {
    // Arrange
    const s = freshState();
    // Act
    adjustStock(s, 'p1', 3, 'Restock delivery');
    // Assert
    expect(s.activities).toHaveLength(1);
    expect(s.activities[0].description).toMatch(/Stock adjusted/);
  });
});

describe('adjustStock — decrease below zero rejected (AC-008, IR-01)', () => {
  it('should reject decreasing 6 from stock 5', () => {
    // Arrange
    const s = freshState();
    // Act
    const res = adjustStock(s, 'p1', -6, 'should fail');
    // Assert
    expect(res.ok).toBe(false);
    expect(res.error).toMatch(/below 0/i);
  });

  it('should leave stock, movements and activities untouched', () => {
    // Arrange
    const s = freshState();
    const before = snapshot(s);
    // Act
    adjustStock(s, 'p1', -6, 'should fail');
    // Assert
    expect(s.products[0].stock).toBe(5);
    expect(s.stockMovements).toHaveLength(0);
    expect(s.activities).toHaveLength(0);
    expect(snapshot(s)).toBe(before); // IR-01 zero mutations
  });
});

describe('adjustStock — delta & reason validation (IR-04)', () => {
  const cases = [
    ['a zero delta', 0],
    ['a fractional delta', 1.5],
    ['a non-numeric delta', 'abc'],
    ['a NaN delta', NaN],
  ];

  it.each(cases)('should reject %s', (_label, delta) => {
    // Arrange
    const s = freshState();
    // Act
    const res = adjustStock(s, 'p1', delta, 'reason');
    // Assert
    expect(res.ok).toBe(false);
  });

  it('should reject an empty reason', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(adjustStock(s, 'p1', 1, '').ok).toBe(false);
  });

  it('should reject a whitespace-only reason', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(adjustStock(s, 'p1', 1, '   ').ok).toBe(false);
  });

  it('should reject an unknown product', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(adjustStock(s, 'nope', 1, 'r').ok).toBe(false);
  });

  it('should reject a null state', () => {
    // Arrange / Act / Assert
    expect(adjustStock(null, 'p1', 1, 'r').ok).toBe(false);
  });

  it('should leave zero side effects after all failed attempts', () => {
    // Arrange
    const s = freshState();
    const before = snapshot(s);
    // Act
    adjustStock(s, 'p1', 0, 'r');
    adjustStock(s, 'p1', 1.5, 'r');
    adjustStock(s, 'p1', 'abc', 'r');
    adjustStock(s, 'p1', 1, '');
    adjustStock(s, 'nope', 1, 'r');
    // Assert
    expect(snapshot(s)).toBe(before);
  });
});

describe('adjustStock — boundaries', () => {
  it('should allow decreasing exactly to 0', () => {
    // Arrange
    const s = freshState();
    // Act
    const res = adjustStock(s, 'p1', -5, 'sell through');
    // Assert
    expect(res.ok).toBe(true);
    expect(s.products[0].stock).toBe(0);
  });

  it('should reject decreasing from 0 (IR-01)', () => {
    // Arrange
    const s = freshState();
    adjustStock(s, 'p1', -5, 'sell through');
    // Act
    const res = adjustStock(s, 'p1', -1, 'one more');
    // Assert
    expect(res.ok).toBe(false);
    expect(s.products[0].stock).toBe(0);
  });

  it('should keep movement arithmetic valid across both operations', () => {
    // Arrange
    const s = freshState();
    adjustStock(s, 'p1', -5, 'sell through');
    adjustStock(s, 'p1', 3, 'restock');
    // Act — every movement must satisfy prev + delta = new
    // Assert
    expect(s.stockMovements.every((m) => m.previousStock + m.delta === m.newStock)).toBe(true);
  });
});

describe('updateThreshold — IR-05', () => {
  it('should reject a negative threshold', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(updateThreshold(s, 'p3', -1).ok).toBe(false);
  });

  it('should reject a fractional threshold', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(updateThreshold(s, 'p3', 2.5).ok).toBe(false);
  });

  it('should reject a non-numeric threshold', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(updateThreshold(s, 'p3', 'x').ok).toBe(false);
  });

  it('should reject an unknown product', () => {
    // Arrange
    const s = freshState();
    // Act / Assert
    expect(updateThreshold(s, 'nope', 4).ok).toBe(false);
  });

  it('should leave the threshold unchanged after failed attempts', () => {
    // Arrange
    const s = freshState();
    // Act
    updateThreshold(s, 'p3', -1);
    updateThreshold(s, 'p3', 2.5);
    // Assert
    expect(s.products[2].lowStockThreshold).toBe(10);
  });

  it('should reflect status live after a threshold update', () => {
    // Arrange — stock 8, threshold 10 → Low
    const s = freshState();
    expect(getStockStatus(s.products[2])).toBe('Low Stock');
    // Act
    const res = updateThreshold(s, 'p3', 5);
    // Assert
    expect(res.ok).toBe(true);
    expect(s.products[2].lowStockThreshold).toBe(5);
    expect(getStockStatus(s.products[2])).toBe('In Stock');
  });

  it('should log a threshold activity', () => {
    // Arrange
    const s = freshState();
    // Act
    updateThreshold(s, 'p3', 5);
    // Assert
    expect(s.activities.some((a) => /threshold/i.test(a.description))).toBe(true);
  });
});

describe('getStockMovements — FR-026 history', () => {
  function stateWithTimestampedMovements() {
    const s = freshState();
    recordStockMovement(s, { productId: 'p1', productName: 'Widget', sku: 'W-1', delta: 1, previousStock: 1, newStock: 2, reason: 'old', timestamp: '2026-01-01T00:00:00.000Z' });
    recordStockMovement(s, { productId: 'p1', productName: 'Widget', sku: 'W-1', delta: 1, previousStock: 2, newStock: 3, reason: 'new', timestamp: '2026-06-01T00:00:00.000Z' });
    recordStockMovement(s, { productId: 'p2', productName: 'Gadget', sku: 'G-1', delta: 2, previousStock: 0, newStock: 2, reason: 'other', timestamp: '2026-03-01T00:00:00.000Z' });
    return s;
  }

  it('should return history newest first globally', () => {
    // Arrange
    const s = stateWithTimestampedMovements();
    // Act
    const all = getStockMovements(s);
    // Assert
    expect(all[0].reason).toBe('new');
    expect(all[1].reason).toBe('other');
    expect(all[2].reason).toBe('old');
  });

  it('should filter history by product', () => {
    // Arrange
    const s = stateWithTimestampedMovements();
    // Act
    const forP1 = getStockMovements(s, 'p1');
    // Assert
    expect(forP1).toHaveLength(2);
    expect(forP1.every((m) => m.productId === 'p1')).toBe(true);
  });

  it('should return a copy — stored order untouched', () => {
    // Arrange
    const s = stateWithTimestampedMovements();
    // Act
    getStockMovements(s);
    // Assert
    expect(s.stockMovements[0].reason).toBe('old');
  });

  it('should break same-millisecond ties with insertion order (later = newer)', () => {
    // Arrange — identical timestamps
    const s = freshState();
    const ts = '2026-06-01T00:00:00.000Z';
    recordStockMovement(s, { productId: 'p1', productName: 'W', sku: 'W-1', delta: 1, previousStock: 0, newStock: 1, reason: 'first', timestamp: ts });
    recordStockMovement(s, { productId: 'p1', productName: 'W', sku: 'W-1', delta: 1, previousStock: 1, newStock: 2, reason: 'second', timestamp: ts });
    // Act
    const list = getStockMovements(s);
    // Assert
    expect(list[0].reason).toBe('second');
    expect(list[1].reason).toBe('first');
  });
});

describe('IR-06 — movement arithmetic over a mixed sequence', () => {
  it('should hold prev + delta = new for every movement', () => {
    // Arrange
    const s = freshState();
    // Act
    adjustStock(s, 'p1', 10, 'in');
    adjustStock(s, 'p1', -4, 'out');
    adjustStock(s, 'p2', 7, 'in');
    // Assert
    expect(s.stockMovements.every((m) => m.previousStock + m.delta === m.newStock)).toBe(true);
  });

  it('should keep a consistent stock chain per product', () => {
    // Arrange
    const s = freshState();
    adjustStock(s, 'p1', 10, 'in');
    adjustStock(s, 'p1', -4, 'out');
    adjustStock(s, 'p2', 7, 'in');
    // Act — replay sorted by timestamp; each previousStock must match the last newStock
    const byProduct = new Map();
    let chainOk = true;
    const sorted = [...s.stockMovements].sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));
    for (const m of sorted) {
      const prev = byProduct.get(m.productId);
      if (prev !== undefined && prev !== m.previousStock) chainOk = false;
      byProduct.set(m.productId, m.newStock);
    }
    // Assert
    expect(chainOk).toBe(true);
  });

  it('should never produce a negative resulting stock', () => {
    // Arrange
    const s = freshState();
    // Act
    adjustStock(s, 'p1', 10, 'in');
    adjustStock(s, 'p1', -4, 'out');
    adjustStock(s, 'p2', 7, 'in');
    // Assert
    expect(s.products.every((p) => p.stock >= 0)).toBe(true);
  });
});

describe('product edit stock changes — FR-024', () => {
  it('should append a movement when an edit changes stock', () => {
    // Arrange
    const s = freshState();
    // Act
    const res = products.updateProduct(s, 'p1', { stock: 40 });
    // Assert
    expect(res.ok).toBe(true);
    expect(s.stockMovements).toHaveLength(1);
    const m = s.stockMovements[0];
    expect(m.delta).toBe(35); // 40 − 5
    expect(m.previousStock).toBe(5);
    expect(m.newStock).toBe(40);
    expect(m.previousStock + m.delta).toBe(m.newStock);
  });

  it('should not append a movement when stock is unchanged', () => {
    // Arrange
    const s = freshState();
    // Act
    const res = products.updateProduct(s, 'p1', { name: 'Widget Renamed' });
    // Assert
    expect(res.ok).toBe(true);
    expect(s.stockMovements).toHaveLength(0);
  });

  it('should enforce non-negative stock on edit', () => {
    // Arrange
    const s = freshState();
    // Act
    const res = products.updateProduct(s, 'p1', { stock: -1 });
    // Assert
    expect(res.ok).toBe(false);
    expect(s.products[0].stock).toBe(5);
  });
});
