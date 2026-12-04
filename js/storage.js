// storage.js — localStorage read/write, safe JSON parsing, initial seed data
// Phase 1 stub. Implemented in Phase 2 (T2.1–T2.4): STORAGE_KEY, seedState, loadState, saveState.

export const STORAGE_KEY = 'stockflow_v1';

export function seedState() {
  return { products: [], orders: [], stockMovements: [], activities: [] };
}

export function loadState() {
  throw new Error('storage.js loadState() not implemented — Phase 2');
}

export function saveState() {
  throw new Error('storage.js saveState() not implemented — Phase 2');
}
