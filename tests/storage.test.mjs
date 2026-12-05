import { describe, test, it, expect, afterEach } from 'vitest';
import { loadState, saveState, emptyState, STORAGE_KEY } from '../js/storage.js';

// in-memory localStorage mock
function makeMock(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => map.clear(),
    get length() { return map.size; },
    key: (i) => [...map.keys()][i] ?? null,
  };
}

afterEach(() => {
  delete globalThis.localStorage;
});

describe('loadState - FR-004 corrupt / missing data recovery (no seed)', () => {
  it('should reset to an empty state when the stored JSON is corrupt', () => {
    // Arrange
    globalThis.localStorage = makeMock({ [STORAGE_KEY]: '{not json!!' });
    // Act
    const state = loadState();
    // Assert
    expect(state).toEqual(emptyState());
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).products).toEqual([]); // re-persisted
  });

  it('should reset to an empty state when the stored object has the wrong shape', () => {
    // Arrange
    globalThis.localStorage = makeMock({ [STORAGE_KEY]: '{"foo":1}' });
    // Act
    const state = loadState();
    // Assert
    expect(Array.isArray(state.products)).toBe(true);
    expect(state.products).toHaveLength(0);
    expect(state.orders).toHaveLength(0);
  });

  it('should start empty when no data exists yet (seed data removed)', () => {
    // Arrange
    globalThis.localStorage = makeMock();
    // Act
    const state = loadState();
    // Assert
    expect(state.products).toHaveLength(0);
    expect(state.orders).toHaveLength(0);
    expect(state.stockMovements).toHaveLength(0);
    expect(state.activities).toHaveLength(0);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).products).toEqual([]);
  });

  it('should return a valid stored state untouched (round-trip)', () => {
    // Arrange
    const valid = emptyState();
    valid.products.push({ id: 'p1', name: 'Widget', sku: 'W-1', category: 'Test', price: 5, stock: 3, lowStockThreshold: 1 });
    globalThis.localStorage = makeMock({ [STORAGE_KEY]: JSON.stringify(valid) });
    // Act
    const state = loadState();
    // Assert
    expect(JSON.stringify(state)).toBe(JSON.stringify(valid));
  });

  it('should purge legacy stockflow_v1 seed data on load', () => {
    // Arrange — legacy key holds the old seeded dataset
    const legacySeed = JSON.stringify({ products: [{ id: 'old', name: 'Seeded' }], orders: [], stockMovements: [], activities: [] });
    globalThis.localStorage = makeMock({ stockflow_v1: legacySeed });
    // Act
    const state = loadState();
    // Assert
    expect(localStorage.getItem('stockflow_v1')).toBeNull();
    expect(state.products).toHaveLength(0);
    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy();
  });
});

describe('saveState / loadState - FR-005 storage failures degrade gracefully', () => {
  it('should return {ok:false} - not throw - when setItem fails', () => {
    // Arrange
    globalThis.localStorage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('quota exceeded'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    // Act
    let result;
    expect(() => { result = saveState(emptyState()); }).not.toThrow();
    // Assert
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
    expect(result.error.length).toBeGreaterThan(0);
  });

  it('should fall back to an in-memory empty state when getItem fails', () => {
    // Arrange
    globalThis.localStorage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('blocked'); },
      removeItem: () => {},
    };
    // Act
    let state;
    expect(() => { state = loadState(); }).not.toThrow();
    // Assert
    expect(state.products).toHaveLength(0);
    expect(state).toEqual(emptyState());
  });

  it('should reject an invalid state shape without writing', () => {
    // Arrange
    let written = false;
    globalThis.localStorage = {
      getItem: () => null,
      setItem: () => { written = true; },
      removeItem: () => {},
    };
    // Act
    const result = saveState({ nope: true });
    // Assert
    expect(result.ok).toBe(false);
    expect(written).toBe(false);
  });

  it('should accept a valid state and write it under STORAGE_KEY', () => {
    // Arrange
    globalThis.localStorage = makeMock();
    // Act
    const result = saveState(emptyState());
    // Assert
    expect(result.ok).toBe(true);
    expect(localStorage.getItem(STORAGE_KEY)).toBeTruthy();
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).products).toEqual([]);
  });
});
