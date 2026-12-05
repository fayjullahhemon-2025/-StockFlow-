import { describe, test, it, expect } from 'vitest';
import {
  validateProductInput,
  createProduct,
  updateProduct,
  deleteProduct,
  searchProducts,
  filterByCategory,
  sortProducts,
  getProductCategories,
} from '../js/products.js';
import { emptyState, seedState } from '../js/storage.js';

// helper: two products — p1 Electronics, p2 Apparel
function baseState() {
  const state = emptyState();
  state.products.push(
    { id: 'p1', name: 'Wireless Mouse', sku: 'WM-001', category: 'Electronics', price: 24.99, stock: 10, lowStockThreshold: 2 },
    { id: 'p2', name: 'Cotton T-Shirt', sku: 'CT-004', category: 'Apparel', price: 14.99, stock: 5, lowStockThreshold: 2 }
  );
  return state;
}

const validInput = { name: 'Desk Lamp', sku: 'DL-100', category: 'Home', price: 34.99, stock: 8, lowStockThreshold: 3 };

describe('validateProductInput — PR-01…05 field rules', () => {
  it('should accept a fully valid product input', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = validateProductInput({ ...validInput }, state, null);
    // Assert
    expect(result.ok).toBe(true);
    expect(result.data.name).toBe('Desk Lamp');
    expect(result.data.price).toBe(34.99);
  });

  it('should reject an empty product name', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = validateProductInput({ ...validInput, name: '   ' }, state, null);
    // Assert
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/name/i);
  });

  it('should reject an empty SKU', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = validateProductInput({ ...validInput, sku: '  ' }, state, null);
    // Assert
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/sku/i);
  });

  it('should reject an empty category', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = validateProductInput({ ...validInput, category: '' }, state, null);
    // Assert
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/category/i);
  });

  it('should reject a negative price', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = validateProductInput({ ...validInput, price: -5 }, state, null);
    // Assert
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/price/i);
  });

  it('should reject a non-numeric price', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = validateProductInput({ ...validInput, price: 'abc' }, state, null);
    // Assert
    expect(result.ok).toBe(false);
  });

  it('should reject a fractional stock value', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = validateProductInput({ ...validInput, stock: 3.5 }, state, null);
    // Assert
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/stock/i);
  });

  it('should reject negative stock', () => {
    // Arrange
    const state = baseState();
    // Act / Assert
    expect(validateProductInput({ ...validInput, stock: -1 }, state, null).ok).toBe(false);
  });

  it('should reject a negative threshold', () => {
    // Arrange
    const state = baseState();
    // Act / Assert
    expect(validateProductInput({ ...validInput, lowStockThreshold: -1 }, state, null).ok).toBe(false);
  });

  it('should allow zero price, stock and threshold (boundary)', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = validateProductInput({ ...validInput, price: 0, stock: 0, lowStockThreshold: 0 }, state, null);
    // Assert
    expect(result.ok).toBe(true);
  });

  it('should reject a duplicate SKU regardless of case (PR-02)', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = validateProductInput({ ...validInput, sku: 'wm-001' }, state, null);
    // Assert
    expect(result.ok).toBe(false);
    expect(result.error).toMatch(/sku already exists/i);
  });

  it('should allow editing a product while keeping its own SKU (self-exclusion)', () => {
    // Arrange
    const state = baseState();
    const input = { ...state.products[0], name: 'Wireless Mouse v2' };
    // Act
    const result = validateProductInput(input, state, 'p1');
    // Assert
    expect(result.ok).toBe(true);
    expect(result.data.sku).toBe('WM-001');
  });
});

describe('createProduct', () => {
  it('should create a product and append it to state', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = createProduct(state, { ...validInput });
    // Assert
    expect(result.ok).toBe(true);
    expect(state.products).toHaveLength(3);
    expect(state.products[2].id).toBeDefined();
    expect(state.products[2].name).toBe('Desk Lamp');
  });

  it('should log a "Product created" activity with ISO timestamp (AR-01)', () => {
    // Arrange
    const state = baseState();
    // Act
    createProduct(state, { ...validInput });
    // Assert
    expect(state.activities).toHaveLength(1);
    expect(state.activities[0].description).toMatch(/Product created/);
    expect(Number.isNaN(Date.parse(state.activities[0].timestamp))).toBe(false);
  });

  it('should reject a duplicate SKU case-variant (ABC vs abc) and leave state unchanged', () => {
    // Arrange
    const state = baseState();
    const first = createProduct(state, { name: 'Alpha', sku: 'ABC', category: 'Cat', price: 1, stock: 1, lowStockThreshold: 0 });
    // Act
    const second = createProduct(state, { name: 'Dup', sku: 'abc', category: 'Cat', price: 1, stock: 1, lowStockThreshold: 0 });
    // Assert
    expect(first.ok).toBe(true);
    expect(second.ok).toBe(false);
    expect(state.products).toHaveLength(3); // third attempt rejected
    expect(state.activities).toHaveLength(1);
  });

  it('should reject an exact-case duplicate of an existing SKU', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = createProduct(state, { ...validInput, sku: 'CT-004' });
    // Assert
    expect(result.ok).toBe(false);
    expect(state.products).toHaveLength(2);
  });

  it('should reject invalid input without mutating state', () => {
    // Arrange
    const state = baseState();
    const before = JSON.stringify(state);
    // Act
    createProduct(state, { ...validInput, price: -1 });
    // Assert
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe('updateProduct', () => {
  it('should update fields on an existing product', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = updateProduct(state, 'p1', { price: 29.99, name: 'Mouse Pro' });
    // Assert
    expect(result.ok).toBe(true);
    expect(state.products[0].price).toBe(29.99);
    expect(state.products[0].name).toBe('Mouse Pro');
  });

  it('should log a stock movement when the edit changes stock (FR-024)', () => {
    // Arrange
    const state = baseState();
    // Act
    updateProduct(state, 'p1', { stock: 20 }); // 10 → 20
    // Assert
    expect(state.stockMovements).toHaveLength(1);
    expect(state.stockMovements[0].delta).toBe(10);
    expect(state.stockMovements[0].previousStock).toBe(10);
    expect(state.stockMovements[0].newStock).toBe(20);
  });

  it('should not log a movement when stock is unchanged', () => {
    // Arrange
    const state = baseState();
    // Act
    updateProduct(state, 'p1', { price: 26.5 });
    // Assert
    expect(state.stockMovements).toHaveLength(0);
  });

  it('should allow editing while keeping its own SKU (T7.12)', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = updateProduct(state, 'p1', { sku: 'WM-001', name: 'Widget Mk2' });
    // Assert
    expect(result.ok).toBe(true);
    expect(state.products[0].name).toBe('Widget Mk2');
  });

  it('should reject adopting another product SKU (T7.12)', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = updateProduct(state, 'p1', { sku: 'ct-004' });
    // Assert
    expect(result.ok).toBe(false);
    expect(state.products[0].sku).toBe('WM-001');
  });

  it('should reject an unknown product id', () => {
    // Arrange
    const state = baseState();
    // Act / Assert
    expect(updateProduct(state, 'nope', { name: 'X' }).ok).toBe(false);
  });

  it('should reject negative stock on edit (non-negative invariant)', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = updateProduct(state, 'p1', { stock: -1 });
    // Assert
    expect(result.ok).toBe(false);
    expect(state.products[0].stock).toBe(10);
  });

  it('should log a "Product updated" activity', () => {
    // Arrange
    const state = baseState();
    // Act
    updateProduct(state, 'p1', { price: 27 });
    // Assert
    expect(state.activities.some((a) => /Product updated/.test(a.description))).toBe(true);
  });
});

describe('deleteProduct', () => {
  it('should delete a product that no active order references', () => {
    // Arrange
    const state = baseState();
    // Act
    const result = deleteProduct(state, 'p1');
    // Assert
    expect(result.ok).toBe(true);
    expect(state.products).toHaveLength(1);
  });

  it('should block deletion while a non-cancelled order references the product (OQ-1)', () => {
    // Arrange
    const state = baseState();
    state.orders.push({
      id: 'ORD-1001', customerName: 'Alex',
      items: [{ productId: 'p1', productName: 'Wireless Mouse', quantity: 1, unitPrice: 24.99 }],
      totalAmount: 24.99, status: 'Pending', stockRestored: false, createdAt: new Date().toISOString(),
    });
    // Act
    const result = deleteProduct(state, 'p1');
    // Assert
    expect(result.ok).toBe(false);
    expect(state.products).toHaveLength(2);
  });

  it('should allow deletion once the referencing order is cancelled', () => {
    // Arrange
    const state = baseState();
    state.orders.push({
      id: 'ORD-1001', customerName: 'Alex',
      items: [{ productId: 'p1', productName: 'Wireless Mouse', quantity: 1, unitPrice: 24.99 }],
      totalAmount: 24.99, status: 'Cancelled', stockRestored: true, createdAt: new Date().toISOString(),
    });
    // Act
    const result = deleteProduct(state, 'p1');
    // Assert
    expect(result.ok).toBe(true);
    expect(state.products).toHaveLength(1);
  });

  it('should reject an unknown product id', () => {
    // Arrange
    const state = baseState();
    // Act / Assert
    expect(deleteProduct(state, 'nope').ok).toBe(false);
  });

  it('should log a "Product deleted" activity', () => {
    // Arrange
    const state = baseState();
    // Act
    deleteProduct(state, 'p1');
    // Assert
    expect(state.activities.some((a) => /Product deleted/.test(a.description))).toBe(true);
  });
});

describe('searchProducts / filterByCategory / sortProducts (PR-06 — never mutate)', () => {
  it('should search by name and by SKU, case-insensitively', () => {
    // Arrange
    const state = baseState();
    // Act / Assert
    expect(searchProducts(state.products, 'mouse')).toHaveLength(1);
    expect(searchProducts(state.products, 'ct-004')).toHaveLength(1);
    expect(searchProducts(state.products, 'zzz')).toHaveLength(0);
  });

  it('should return a full copy for an empty query', () => {
    // Arrange
    const state = baseState();
    // Act / Assert
    expect(searchProducts(state.products, '')).toHaveLength(2);
  });

  it('should filter by category and treat "All" as no filter', () => {
    // Arrange
    const state = baseState();
    // Act / Assert
    expect(filterByCategory(state.products, 'Apparel')).toHaveLength(1);
    expect(filterByCategory(state.products, 'All')).toHaveLength(2);
    expect(filterByCategory(state.products, '')).toHaveLength(2);
  });

  it('should leave original order intact after search → clear', () => {
    // Arrange
    const state = baseState();
    const idsBefore = state.products.map((p) => p.id);
    // Act
    searchProducts(state.products, 'mouse');
    searchProducts(state.products, '');
    // Assert
    expect(state.products.map((p) => p.id)).toEqual(idsBefore);
  });

  it('should leave original order intact after sort + filter + no-match query (T7.16)', () => {
    // Arrange — three products so sorting is meaningful
    const state = baseState();
    state.products.push({ id: 'p3', name: 'USB Hub', sku: 'UH-1', category: 'Electronics', price: 39.99, stock: 2, lowStockThreshold: 5 });
    const idsBefore = state.products.map((p) => p.id);
    const namesBefore = state.products.map((p) => p.name);
    // Act — simulate the UI applying and clearing every control
    searchProducts(state.products, 'a');
    filterByCategory(state.products, 'Accessories');
    filterByCategory(state.products, 'All');
    sortProducts(state.products, 'price', 'desc');
    sortProducts(state.products, 'stock', 'asc');
    searchProducts(state.products, 'zzz-no-match');
    // Assert
    expect(state.products.map((p) => p.id)).toEqual(idsBefore);
    expect(state.products.map((p) => p.name)).toEqual(namesBefore);
  });

  it('should return sorted copies — highest price first on desc', () => {
    // Arrange
    const state = baseState();
    state.products.push({ id: 'p3', name: 'USB Hub', sku: 'UH-1', category: 'Electronics', price: 39.99, stock: 2, lowStockThreshold: 5 });
    // Act
    const sorted = sortProducts(state.products, 'price', 'desc');
    // Assert
    expect(sorted[0].price).toBe(39.99);
    expect(sorted[2].price).toBe(14.99);
  });

  it('should sort by name with localeCompare', () => {
    // Arrange
    const state = baseState();
    // Act
    const sorted = sortProducts(state.products, 'name', 'asc');
    // Assert
    expect(sorted[0].name).toBe('Cotton T-Shirt');
    expect(sorted[1].name).toBe('Wireless Mouse');
  });
});

describe('getProductCategories', () => {
  it('should return distinct categories sorted alphabetically', () => {
    // Arrange
    const state = baseState();
    state.products.push({ id: 'p3', name: 'Lamp', sku: 'L-1', category: 'Home', price: 10, stock: 1, lowStockThreshold: 0 });
    // Act
    const categories = getProductCategories(state.products);
    // Assert
    expect(categories).toEqual(['Apparel', 'Electronics', 'Home']);
  });

  it('should ignore blank categories', () => {
    // Arrange
    const state = baseState();
    state.products.push({ id: 'p3', name: 'Lamp', sku: 'L-1', category: '   ', price: 10, stock: 1, lowStockThreshold: 0 });
    // Act / Assert
    expect(getProductCategories(state.products)).toEqual(['Apparel', 'Electronics']);
  });
});

describe('PR-02 checklist — case-insensitive SKU + self-exclusion on seed data', () => {
  it('should reject a case-variant of an existing seed SKU', () => {
    // Arrange
    const seed = seedState();
    const sku0 = seed.products[0].sku;
    const variant = sku0.toLowerCase() === sku0 ? sku0.toUpperCase() : sku0.toLowerCase();
    // Act
    const result = validateProductInput({ name: 'a', sku: variant, category: 'c', price: 1, stock: 1, lowStockThreshold: 0 }, seed, null);
    // Assert
    expect(result.ok).toBe(false);
  });

  it('should accept the same case-variant when excluding the owning product', () => {
    // Arrange
    const seed = seedState();
    const sku0 = seed.products[0].sku;
    const id0 = seed.products[0].id;
    const variant = sku0.toLowerCase() === sku0 ? sku0.toUpperCase() : sku0.toLowerCase();
    // Act
    const result = validateProductInput({ name: 'a', sku: variant, category: 'c', price: 1, stock: 1, lowStockThreshold: 0 }, seed, id0);
    // Assert
    expect(result.ok).toBe(true);
  });
});
