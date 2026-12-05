// storage.js — localStorage read/write, safe JSON parsing
// Phase 2 (T2.1–T2.4). Sole module allowed to touch localStorage.
// Contracts: loadState() → state; saveState(state) → { ok } (architecture.md §3.1).
// First launch starts EMPTY — no seed data — so empty states + CTAs are the
// onboarding path (developer request, supersedes FR-002 seed behavior).

export const STORAGE_KEY = 'stockflow_v2';
// v1 held the old seeded dataset; purged on load so it can never resurface.
const LEGACY_STORAGE_KEY = 'stockflow_v1';

/** Default empty state shape (PRD §11 / FR-001). */
export function emptyState() {
  return {
    products: [],
    orders: [],
    stockMovements: [],
    activities: [],
  };
}

function isValidState(data) {
  return (
    data !== null &&
    typeof data === 'object' &&
    Array.isArray(data.products) &&
    Array.isArray(data.orders) &&
    Array.isArray(data.stockMovements) &&
    Array.isArray(data.activities)
  );
}

/** One-time migration: drop the legacy seeded v1 key (never throws). */
function purgeLegacyKey() {
  try {
    localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // storage unavailable — handled by the caller's try/catch
  }
}

function persist(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/**
 * Load application state from localStorage.
 * - Missing key → empty state and persist (first launch, no seed).
 * - Corrupt JSON / invalid shape → empty state and persist (FR-004).
 * - Valid → return parsed state (AC-002).
 * - Legacy stockflow_v1 seed data is purged on every load.
 * Never throws (FR-003).
 * @returns {object} state
 */
export function loadState() {
  let fallback = null;

  try {
    purgeLegacyKey();

    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw === null) {
      fallback = emptyState();
      persist(fallback);
      return fallback;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Corrupt JSON → reset to empty (FR-004)
      fallback = emptyState();
      persist(fallback);
      return fallback;
    }

    if (!isValidState(parsed)) {
      // Wrong shape → reset to empty (FR-004)
      fallback = emptyState();
      persist(fallback);
      return fallback;
    }

    return parsed;
  } catch {
    // localStorage unavailable (private mode, etc.) → in-memory empty state
    if (!fallback) fallback = emptyState();
    return fallback;
  }
}

/**
 * Commit state to localStorage.
 * @param {object} state
 * @returns {{ ok: true } | { ok: false, error: string }}
 */
export function saveState(state) {
  try {
    if (!isValidState(state)) {
      return { ok: false, error: 'Invalid state shape — not saved.' };
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Unable to save changes (storage full or blocked). Changes remain for this session only.',
    };
  }
}
