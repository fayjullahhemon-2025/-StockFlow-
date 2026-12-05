import { describe, test, it, expect, afterEach } from 'vitest';
import { loadState, saveState, seedState, emptyState, STORAGE_KEY } from '../js/storage.js';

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

describe('loadState — FR-004 corrupt / missing data recovery', () => {
  it('should reseed when the stored JSON is corrupt', () => {
    // Arrange
    globalThis.localStorage = makeMock({ [STORAGE_KEY]: '{not json!!' });
    // Act
    const state = loadState();
    // Assert
    expect(state.products).toHaveLength(10);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)).products).toHaveLength(10); // re-persisted
  });

  it('should reseed when the stored object has the wrong shape', () => {
    // Arrange
    globalThis.localStorage = makeMock({ [STORAGE_KEY]: '{"foo":1}' });
    // Act
    const state = loadState();
    // Assert
    expect(Array.isArray(state.products)).toBe(true);
    expect(state.products).toHaveLength(10);
  });

  it('should seed when no data exists yet', () => {
    // Arrange
    globalThis.localStorage = makeMock();
    // Act
    const state = loadState();
    // Assert
    expect(state.products).toHaveLength(10);
    expect(state.orders).toHaveLength(5);
  });

  it('should return a valid stored state untouched (round-trip)', () => {
    // Arrange
    const valid = seedState();
    globalThis.localStorage = makeMock({ [STORAGE_KEY]: JSON.stringify(valid) });
    // Act
    const state = loadState();
    // Assert
    expect(JSON.stringify(state)).toBe(JSON.stringify(valid));
  });
});

describe('saveState / loadState — FR-005 storage failures degrade gracefully', () => {
  it('should return {ok:false} — not throw — when setItem fails', () => {
    // Arrange
    globalThis.localStorage = {
      getItem: () => { throw new Error('blocked'); },
      setItem: () => { throw new Error('quota exceeded'); },
      removeItem: () => { throw new Error('blocked'); },
    };
    // Act
    let result;
    expect(() => { result = saveState(seedState()); }).not.toThrow();
    // Assert
    expect(result.ok).toBe(false);
    expect(result.error).toBeTruthy();
    expect(result.error.length).toBeGreaterThan(0);
  });

  it('should fall back to an in-memory seed when getItem fails', () => {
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
    expect(state.products).toHaveLength(10);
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
