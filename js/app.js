// app.js — Entry point: load state, bind DOM events, commit state, trigger render
// Phase 3: Product view wiring (T3.6–T3.9). Phases 2+ keep state/commit/boot.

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
  renderDashboard,
  renderProducts,
  renderProductsTable,
  openProductForm,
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
  };
}

showView('dashboard');
