// storage.js — localStorage read/write, safe JSON parsing, initial seed data
// Phase 2 (T2.1–T2.4). Sole module allowed to touch localStorage.
// Contracts: loadState() → state; saveState(state) → { ok } (architecture.md §3.1).

export const STORAGE_KEY = 'stockflow_v1';

/** Default empty state shape (PRD §11 / FR-001). */
export function emptyState() {
  return {
    products: [],
    orders: [],
    stockMovements: [],
    activities: [],
  };
}

function iso(minDaysAgo = 0, maxDaysAgo = 14) {
  const ms = 86400000;
  const days = minDaysAgo + Math.floor(Math.random() * (maxDaysAgo - minDaysAgo + 1));
  return new Date(Date.now() - days * ms - Math.floor(Math.random() * 86400000)).toISOString();
}

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Realistic first-launch seed data (FR-002). Fictional only — no real PII (XR-04).
 * Mixed stock levels: In Stock / Low Stock / Out of Stock.
 * Orders: Pending, Processing, Completed, and one Cancelled with stockRestored: true.
 */
export function seedState() {
  const products = [
    { id: 'p-wm-001', name: 'Wireless Mouse', sku: 'WM-001', category: 'Electronics', price: 24.99, stock: 45, lowStockThreshold: 10 },
    { id: 'p-mk-002', name: 'Mechanical Keyboard', sku: 'MK-002', category: 'Electronics', price: 89.99, stock: 8, lowStockThreshold: 10 },
    { id: 'p-uh-003', name: 'USB-C Hub 7-in-1', sku: 'UH-003', category: 'Electronics', price: 39.99, stock: 0, lowStockThreshold: 5 },
    { id: 'p-ct-004', name: 'Cotton T-Shirt', sku: 'CT-004', category: 'Apparel', price: 14.99, stock: 120, lowStockThreshold: 20 },
    { id: 'p-dj-005', name: 'Denim Jeans', sku: 'DJ-005', category: 'Apparel', price: 49.99, stock: 6, lowStockThreshold: 8 },
    { id: 'p-wb-006', name: 'Water Bottle 750ml', sku: 'WB-006', category: 'Home', price: 19.99, stock: 60, lowStockThreshold: 15 },
    { id: 'p-dl-007', name: 'LED Desk Lamp', sku: 'DL-007', category: 'Home', price: 34.99, stock: 3, lowStockThreshold: 5 },
    { id: 'p-ns-008', name: 'Notebook Set (3-pack)', sku: 'NS-008', category: 'Office', price: 12.99, stock: 0, lowStockThreshold: 10 },
    { id: 'p-ls-009', name: 'Laptop Stand', sku: 'LS-009', category: 'Electronics', price: 54.99, stock: 22, lowStockThreshold: 6 },
    { id: 'p-cm-010', name: 'Ceramic Coffee Mug', sku: 'CM-010', category: 'Home', price: 11.99, stock: 48, lowStockThreshold: 12 },
  ];

  const orders = [
    {
      id: 'ORD-1001',
      customerName: 'Alex Rivera',
      items: [
        { productId: 'p-wm-001', productName: 'Wireless Mouse', quantity: 2, unitPrice: 24.99 },
        { productId: 'p-ct-004', productName: 'Cotton T-Shirt', quantity: 3, unitPrice: 14.99 },
      ],
      totalAmount: 2 * 24.99 + 3 * 14.99,
      status: 'Completed',
      stockRestored: false,
      createdAt: iso(10, 14),
    },
    {
      id: 'ORD-1002',
      customerName: 'Sam Chen',
      items: [
        { productId: 'p-mk-002', productName: 'Mechanical Keyboard', quantity: 1, unitPrice: 89.99 },
      ],
      totalAmount: 89.99,
      status: 'Processing',
      stockRestored: false,
      createdAt: iso(5, 8),
    },
    {
      id: 'ORD-1003',
      customerName: 'Jordan Lee',
      items: [
        { productId: 'p-ls-009', productName: 'Laptop Stand', quantity: 2, unitPrice: 54.99 },
        { productId: 'p-cm-010', productName: 'Ceramic Coffee Mug', quantity: 4, unitPrice: 11.99 },
      ],
      totalAmount: 2 * 54.99 + 4 * 11.99,
      status: 'Pending',
      stockRestored: false,
      createdAt: iso(1, 3),
    },
    {
      id: 'ORD-1004',
      customerName: 'Casey Morgan',
      items: [
        { productId: 'p-dj-005', productName: 'Denim Jeans', quantity: 2, unitPrice: 49.99 },
      ],
      totalAmount: 2 * 49.99,
      status: 'Cancelled',
      stockRestored: true,
      createdAt: iso(6, 9),
    },
    {
      id: 'ORD-1005',
      customerName: 'Riley Patel',
      items: [
        { productId: 'p-wb-006', productName: 'Water Bottle 750ml', quantity: 5, unitPrice: 19.99 },
        { productId: 'p-dl-007', productName: 'LED Desk Lamp', quantity: 1, unitPrice: 34.99 },
      ],
      totalAmount: 5 * 19.99 + 34.99,
      status: 'Completed',
      stockRestored: false,
      createdAt: iso(2, 4),
    },
  ];

  const stockMovements = [
    {
      id: uid('sm'),
      productId: 'p-wm-001',
      productName: 'Wireless Mouse',
      sku: 'WM-001',
      delta: -2,
      previousStock: 47,
      newStock: 45,
      reason: 'Order ORD-1001 deduction',
      timestamp: iso(10, 14),
    },
    {
      id: uid('sm'),
      productId: 'p-uh-003',
      productName: 'USB-C Hub 7-in-1',
      sku: 'UH-003',
      delta: -12,
      previousStock: 12,
      newStock: 0,
      reason: 'Order deductions — sold through',
      timestamp: iso(4, 7),
    },
    {
      id: uid('sm'),
      productId: 'p-dj-005',
      productName: 'Denim Jeans',
      sku: 'DJ-005',
      delta: +2,
      previousStock: 4,
      newStock: 6,
      reason: 'Order ORD-1004 cancellation restore',
      timestamp: iso(5, 8),
    },
    {
      id: uid('sm'),
      productId: 'p-mk-002',
      productName: 'Mechanical Keyboard',
      sku: 'MK-002',
      delta: -1,
      previousStock: 9,
      newStock: 8,
      reason: 'Order ORD-1002 deduction',
      timestamp: iso(5, 8),
    },
    {
      id: uid('sm'),
      productId: 'p-cm-010',
      productName: 'Ceramic Coffee Mug',
      sku: 'CM-010',
      delta: -6,
      previousStock: 54,
      newStock: 48,
      reason: 'Manual correction — damaged units',
      timestamp: iso(3, 5),
    },
  ];

  const activities = [
    { id: uid('act'), description: 'Order created: ORD-1001 — 2 line items, total 104.95', timestamp: iso(10, 14) },
    { id: uid('act'), description: 'Order status changed: ORD-1001 Pending → Completed', timestamp: iso(9, 13) },
    { id: uid('act'), description: 'Order created: ORD-1004 — 1 line item, total 99.98', timestamp: iso(6, 9) },
    { id: uid('act'), description: 'Order cancelled: ORD-1004 — stock restored', timestamp: iso(5, 8) },
    { id: uid('act'), description: 'Stock adjusted: USB-C Hub 7-in-1 −12 (Order deductions — sold through)', timestamp: iso(4, 7) },
    { id: uid('act'), description: 'Order created: ORD-1002 — 1 line item, total 89.99', timestamp: iso(5, 8) },
    { id: uid('act'), description: 'Product updated: LED Desk Lamp (threshold set to 5)', timestamp: iso(3, 6) },
    { id: uid('act'), description: 'Stock adjusted: Ceramic Coffee Mug −6 (Manual correction — damaged units)', timestamp: iso(3, 5) },
    { id: uid('act'), description: 'Order created: ORD-1005 — 2 line items, total 134.94', timestamp: iso(2, 4) },
    { id: uid('act'), description: 'Order status changed: ORD-1005 Pending → Completed', timestamp: iso(2, 3) },
    { id: uid('act'), description: 'Order created: ORD-1003 — 2 line items, total 155.94', timestamp: iso(1, 3) },
    { id: uid('act'), description: 'Product created: Laptop Stand (SKU: LS-009)', timestamp: iso(12, 16) },
  ];

  return { products, orders, stockMovements, activities };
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

/**
 * Load application state from localStorage.
 * - Missing key → seed and persist (first launch, FR-002).
 * - Corrupt JSON / invalid shape → reseed and persist (FR-004).
 * - Valid → return parsed state (AC-002).
 * Never throws (FR-003).
 * @returns {object} state
 */
export function loadState() {
  let fallback = null;

  try {
    const raw = localStorage.getItem(STORAGE_KEY);

    if (raw === null) {
      fallback = seedState();
      persist(fallback);
      return fallback;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      // Corrupt JSON → reseed (FR-004)
      fallback = seedState();
      persist(fallback);
      return fallback;
    }

    if (!isValidState(parsed)) {
      // Wrong shape → reseed (FR-004)
      fallback = seedState();
      persist(fallback);
      return fallback;
    }

    return parsed;
  } catch {
    // localStorage unavailable (private mode, etc.) → in-memory seed
    if (!fallback) fallback = seedState();
    return fallback;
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
