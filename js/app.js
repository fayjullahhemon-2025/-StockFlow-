// app.js — Entry point: load state, bind DOM events, commit state, trigger render
// Phase 4: Inventory view wiring (T4.4–T4.6). Phases 2–3 keep state/commit/boot + Products.

import { loadState, saveState, STORAGE_KEY } from './storage.js';
import { computeMetrics } from './dashboard.js';
import {
  createProduct,
  updateProduct,
  deleteProduct,
  searchProducts,
  filterByCategory,
  sortProducts,
  getProductCategories,
} from './products.js';
import {
  adjustStock,
  updateThreshold,
  getStockStatus,
  getStockMovements,
} from './inventory.js';
import {
  renderDashboard,
  renderProducts,
  renderProductsTable,
  renderInventory,
  renderInventoryTable,
  renderMovementsHtml,
  openProductForm,
  openAdjustStockModal,
  openThresholdModal,
  openStockHistoryModal,
  confirmAction,
  showToast,
} from './ui.js';

export const state = loadState();

/** UI-only filter state (not persisted business data). */
const productUI = {
  query: '',
  category: 'All',
  sort: 'name:asc',
};

/** Inventory UI-only filter state (Phase 4). */
const inventoryUI = {
  query: '',
  status: 'All',
};

const navLinks = document.querySelectorAll('.nav-link');
const panels = document.querySelectorAll('[data-view-panel]');

function showView(viewName) {
  panels.forEach((panel) => {
    const isActive = panel.getAttribute('data-view-panel') === viewName;
    panel.classList.toggle('hidden', !isActive);
  });
  navLinks.forEach((link) => {
    const isActive = link.getAttribute('data-view') === viewName;
    link.classList.toggle('bg-indigo-50', isActive);
    link.classList.toggle('text-indigo-700', isActive);
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });

  if (viewName === 'dashboard') renderActiveDashboard();
  if (viewName === 'products') renderProductsView({ rebuildToolbar: true });
  if (viewName === 'inventory') renderInventoryView({ rebuildToolbar: true });
}

function renderActiveDashboard() {
  const container = document.getElementById('dashboard-content');
  if (!container) return;
  renderDashboard(container, computeMetrics(state));
}

// ---------------------------------------------------------------------------
// Products view (Phase 3)
// ---------------------------------------------------------------------------

function getFilteredProducts() {
  const [sortKey, sortDir] = productUI.sort.split(':');
  let list = searchProducts(state.products, productUI.query);
  list = filterByCategory(list, productUI.category);
  list = sortProducts(list, sortKey, sortDir === 'desc' ? 'desc' : 'asc');
  return list;
}

function renderProductsView({ rebuildToolbar = false } = {}) {
  const container = document.getElementById('products-content');
  if (!container) return;

  const data = {
    products: getFilteredProducts(),
    categories: getProductCategories(state.products),
    filters: productUI,
    totalCount: state.products.length,
  };

  const hasToolbar = Boolean(document.getElementById('products-toolbar'));

  if (rebuildToolbar || !hasToolbar) {
    renderProducts(container, data);
    bindProductToolbar();
  } else {
    const table = document.getElementById('products-table');
    if (table) table.innerHTML = renderProductsTable(data.products);
    const count = document.getElementById('product-count');
    if (count) {
      const n = state.products.length;
      count.textContent = `${n} product${n === 1 ? '' : 's'}`;
    }
  }
}

function refreshProductsTable() {
  const table = document.getElementById('products-table');
  if (table) table.innerHTML = renderProductsTable(getFilteredProducts());
}

function bindProductToolbar() {
  const search = document.getElementById('product-search');
  const category = document.getElementById('product-category');
  const sort = document.getElementById('product-sort');

  search?.addEventListener('input', (e) => {
    productUI.query = e.target.value;
    refreshProductsTable();
  });

  category?.addEventListener('change', (e) => {
    productUI.category = e.target.value;
    refreshProductsTable();
  });

  sort?.addEventListener('change', (e) => {
    productUI.sort = e.target.value;
    refreshProductsTable();
  });
}

function clearProductFilters() {
  productUI.query = '';
  productUI.category = 'All';
  productUI.sort = 'name:asc';
  renderProductsView({ rebuildToolbar: true });
}

async function handleAddProduct() {
  const categories = getProductCategories(state.products);
  const saved = await openProductForm({
    categories,
    onSubmit: (values) => {
      const result = createProduct(state, values);
      if (result.ok) {
        commit();
        showToast(`Product "${result.data.name}" created.`);
      }
      return result;
    },
  });
  if (saved) renderProductsView({ rebuildToolbar: true });
}

async function handleEditProduct(id) {
  const product = state.products.find((p) => p.id === id);
  if (!product) {
    showToast('Product not found.', 'error');
    return;
  }
  const categories = getProductCategories(state.products);
  const saved = await openProductForm({
    product,
    categories,
    onSubmit: (values) => {
      const result = updateProduct(state, id, values);
      if (result.ok) {
        commit();
        showToast(`Product "${result.data.name}" updated.`);
      }
      return result;
    },
  });
  if (saved) renderProductsView({ rebuildToolbar: true });
}

async function handleDeleteProduct(id) {
  const product = state.products.find((p) => p.id === id);
  if (!product) {
    showToast('Product not found.', 'error');
    return;
  }

  const confirmed = await confirmAction({
    title: 'Delete product',
    message: `Delete "${product.name}" (SKU: ${product.sku})? This cannot be undone.`,
    confirmLabel: 'Delete',
  });
  if (!confirmed) return;

  const result = deleteProduct(state, id);
  if (!result.ok) {
    showToast(result.error, 'error');
    return;
  }
  commit();
  showToast(`Product "${result.data.name}" deleted.`);
  renderProductsView({ rebuildToolbar: true });
}

// ---------------------------------------------------------------------------
// Inventory view (Phase 4)
// ---------------------------------------------------------------------------

const MOVEMENTS_PANEL_LIMIT = 10;

function getFilteredInventory() {
  let list = searchProducts(state.products, inventoryUI.query);
  if (inventoryUI.status !== 'All') {
    list = list.filter((p) => getStockStatus(p) === inventoryUI.status);
  }
  return list;
}

function renderInventoryView({ rebuildToolbar = false } = {}) {
  const container = document.getElementById('inventory-content');
  if (!container) return;

  const data = {
    products: getFilteredInventory(),
    movements: getStockMovements(state).slice(0, MOVEMENTS_PANEL_LIMIT),
    filters: inventoryUI,
    totalCount: state.products.length,
    filteredCount: getFilteredInventory().length,
  };

  const hasToolbar = Boolean(document.getElementById('inventory-toolbar'));

  if (rebuildToolbar || !hasToolbar) {
    renderInventory(container, data);
    bindInventoryToolbar();
  } else {
    refreshInventoryParts();
  }
}

function refreshInventoryParts() {
  const filtered = getFilteredInventory();

  const table = document.getElementById('inventory-table');
  if (table) table.innerHTML = renderInventoryTable(filtered);

  const movements = document.getElementById('inventory-movements');
  if (movements) {
    movements.innerHTML = renderMovementsHtml(getStockMovements(state).slice(0, MOVEMENTS_PANEL_LIMIT));
  }

  const count = document.getElementById('inventory-count');
  if (count) {
    const label =
      filtered.length === state.products.length
        ? `${state.products.length} product${state.products.length === 1 ? '' : 's'}`
        : `${filtered.length} of ${state.products.length} products`;
    count.textContent = label;
  }
}

function syncStatusChips() {
  document.querySelectorAll('[data-status-filter]').forEach((chip) => {
    const active = chip.getAttribute('data-status-filter') === inventoryUI.status;
    chip.setAttribute('aria-pressed', String(active));
    chip.classList.toggle('bg-indigo-600', active);
    chip.classList.toggle('text-white', active);
    chip.classList.toggle('border-transparent', active);
    chip.classList.toggle('bg-white', !active);
    chip.classList.toggle('text-gray-700', !active);
    chip.classList.toggle('border-gray-300', !active);
    chip.classList.toggle('hover:bg-gray-50', !active);
  });
}

function bindInventoryToolbar() {
  const search = document.getElementById('inventory-search');

  search?.addEventListener('input', (e) => {
    inventoryUI.query = e.target.value;
    refreshInventoryParts();
  });

  document.querySelectorAll('[data-status-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      inventoryUI.status = chip.getAttribute('data-status-filter') || 'All';
      syncStatusChips();
      refreshInventoryParts();
    });
  });
}

function clearInventoryFilters() {
  inventoryUI.query = '';
  inventoryUI.status = 'All';
  renderInventoryView({ rebuildToolbar: true });
}

function findProduct(id) {
  return state.products.find((p) => p.id === id);
}

async function handleAdjustStock(id) {
  const product = findProduct(id);
  if (!product) {
    showToast('Product not found.', 'error');
    return;
  }

  const saved = await openAdjustStockModal({
    product,
    onSubmit: ({ delta, reason }) => {
      const result = adjustStock(state, id, delta, reason);
      if (result.ok) {
        commit();
        showToast(`Stock for "${product.name}" is now ${result.data.newStock}.`);
      }
      return result;
    },
  });
  if (saved) renderInventoryView();
}

async function handleEditThreshold(id) {
  const product = findProduct(id);
  if (!product) {
    showToast('Product not found.', 'error');
    return;
  }

  const saved = await openThresholdModal({
    product,
    onSubmit: (threshold) => {
      const result = updateThreshold(state, id, threshold);
      if (result.ok) {
        commit();
        showToast(`Threshold for "${product.name}" set to ${result.data.lowStockThreshold}.`);
      }
      return result;
    },
  });
  if (saved) renderInventoryView();
}

function handleStockHistory(id) {
  const product = findProduct(id);
  if (!product) {
    showToast('Product not found.', 'error');
    return;
  }
  openStockHistoryModal({
    product,
    movements: getStockMovements(state, id),
  });
}

// ---------------------------------------------------------------------------
// Global bindings
// ---------------------------------------------------------------------------

navLinks.forEach((link) => {
  link.addEventListener('click', () => {
    showView(link.getAttribute('data-view'));
  });
});

document.getElementById('btn-add-product')?.addEventListener('click', () => {
  handleAddProduct();
});

// Event delegation for product row actions + empty-state clear (survives re-renders).
document.addEventListener('click', (e) => {
  const target = e.target.closest('[data-action]');
  if (!target) return;

  const action = target.getAttribute('data-action');
  const id = target.getAttribute('data-id');

  if (action === 'edit-product' && id) {
    handleEditProduct(id);
  } else if (action === 'delete-product' && id) {
    handleDeleteProduct(id);
  } else if (action === 'clear-product-filters') {
    clearProductFilters();
  } else if (action === 'adjust-stock' && id) {
    handleAdjustStock(id);
  } else if (action === 'edit-threshold' && id) {
    handleEditThreshold(id);
  } else if (action === 'stock-history' && id) {
    handleStockHistory(id);
  } else if (action === 'clear-inventory-filters') {
    clearInventoryFilters();
  }
});

// Phase 2 boot: data is loaded; surface storage failures without crashing (FR-003).
export function commit() {
  const result = saveState(state);
  if (!result.ok) {
    showToast(result.error, 'error');
  }
  return result;
}

// Expose for console-level verification during manual testing.
if (typeof window !== 'undefined') {
  window.__stockflow = {
    state,
    STORAGE_KEY,
    commit,
    saveState,
    loadState,
    productUI,
    getFilteredProducts,
    inventoryUI,
    getFilteredInventory,
  };
}

showView('dashboard');
