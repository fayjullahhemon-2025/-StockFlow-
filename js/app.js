// app.js â€” Entry point: load state, bind DOM events, commit state, trigger render
// Phase 6: Activity Log view + dashboard finalization (T6.3â€“T6.5). Phases 2â€“5 keep state/commit/boot + views.

import { loadState, saveState, STORAGE_KEY } from './storage.js';
import { computeMetrics } from './dashboard.js';
import { getRecentActivities } from './activity.js';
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
  createOrder,
  updateOrderStatus,
  cancelOrder,
  searchOrders,
  filterOrdersByStatus,
} from './orders.js';
import {
  renderDashboard,
  renderProducts,
  renderProductsTable,
  renderInventory,
  renderInventoryTable,
  renderMovementsHtml,
  renderOrders,
  renderOrdersTable,
  renderActivity,
  renderActivityList,
  openProductForm,
  openAdjustStockModal,
  openThresholdModal,
  openStockHistoryModal,
  openOrderForm,
  openOrderDetail,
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

/** Orders UI-only filter state (Phase 5). */
const orderUI = {
  query: '',
  status: 'All',
};

/** Activity Log UI-only filter state (Phase 6). */
const activityUI = {
  query: '',
};

const navLinks = document.querySelectorAll('.nav-link');
const panels = document.querySelectorAll('[data-view-panel]');

// --- Mobile sidebar drawer (hamburger open / X close) ------------------------
const sidebar = document.getElementById('app-sidebar');
const sidebarBackdrop = document.getElementById('sidebar-backdrop');
const btnMenu = document.getElementById('btn-menu');
const btnSidebarClose = document.getElementById('btn-sidebar-close');
const desktopQuery = window.matchMedia('(min-width: 1024px)');
let sidebarOpen = false;

function setSidebarOpen(open) {
  if (!sidebar) return;
  const isDesktop = desktopQuery.matches;
  sidebarOpen = isDesktop || open;
  const offCanvas = !isDesktop && !open; // hidden only on mobile when closed
  sidebar.classList.toggle('-translate-x-full', offCanvas);
  sidebar.inert = offCanvas; // keep closed drawer out of the tab order
  sidebarBackdrop?.classList.toggle('hidden', isDesktop || !open);
  btnMenu?.setAttribute('aria-expanded', String(!offCanvas));
  document.body.classList.toggle('overflow-hidden', offCanvas);
}

btnMenu?.addEventListener('click', () => setSidebarOpen(true));
btnSidebarClose?.addEventListener('click', () => setSidebarOpen(false));
sidebarBackdrop?.addEventListener('click', () => setSidebarOpen(false));
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && sidebarOpen && !desktopQuery.matches) setSidebarOpen(false);
});
desktopQuery.addEventListener('change', () => setSidebarOpen(false));
setSidebarOpen(false); // sync initial state (clears inert on desktop)

function showView(viewName) {
  panels.forEach((panel) => {
    const isActive = panel.getAttribute('data-view-panel') === viewName;
    panel.classList.toggle('hidden', !isActive);
  });
  navLinks.forEach((link) => {
    const isActive = link.getAttribute('data-view') === viewName;
    // Active styling comes from .nav-link[aria-current='page'] in input.css
    // (avoids utility-order conflict between text-slate-300 and text-indigo-400).
    if (isActive) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });

  if (viewName === 'dashboard') renderActiveDashboard();
  if (viewName === 'products') renderProductsView({ rebuildToolbar: true });
  if (viewName === 'inventory') renderInventoryView({ rebuildToolbar: true });
  if (viewName === 'orders') renderOrdersView({ rebuildToolbar: true });
  if (viewName === 'activity') renderActivityView({ rebuildToolbar: true });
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

  // Full render when the toolbar is missing OR the list is empty (hero replaces toolbar).
  if (rebuildToolbar || !hasToolbar || data.totalCount === 0) {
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

  // Full render when the toolbar is missing OR the list is empty (hero replaces toolbar).
  if (rebuildToolbar || !hasToolbar || data.totalCount === 0) {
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
    chip.classList.toggle('bg-slate-900', !active);
    chip.classList.toggle('text-slate-300', !active);
    chip.classList.toggle('border-slate-700', !active);
    chip.classList.toggle('hover:bg-slate-800', !active);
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
// Orders view (Phase 5)
// ---------------------------------------------------------------------------

function getFilteredOrders() {
  let list = searchOrders(state.orders, orderUI.query);
  list = filterOrdersByStatus(list, orderUI.status);
  // Newest first for display (copy â€” stored order untouched).
  return [...list].sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));
}

function renderOrdersView({ rebuildToolbar = false } = {}) {
  const container = document.getElementById('orders-content');
  if (!container) return;

  const data = {
    orders: getFilteredOrders(),
    filters: orderUI,
    totalCount: state.orders.length,
    filteredCount: getFilteredOrders().length,
  };

  const hasToolbar = Boolean(document.getElementById('orders-toolbar'));

  // Full render when the toolbar is missing OR the list is empty (hero replaces toolbar).
  if (rebuildToolbar || !hasToolbar || data.totalCount === 0) {
    renderOrders(container, data);
    bindOrdersToolbar();
  } else {
    refreshOrdersParts();
  }
}

function refreshOrdersParts() {
  const filtered = getFilteredOrders();

  const table = document.getElementById('orders-table');
  if (table) table.innerHTML = renderOrdersTable(filtered, state.orders.length);

  const count = document.getElementById('order-count');
  if (count) {
    count.textContent =
      filtered.length === state.orders.length
        ? `${state.orders.length} order${state.orders.length === 1 ? '' : 's'}`
        : `${filtered.length} of ${state.orders.length} orders`;
  }
}

function bindOrdersToolbar() {
  const search = document.getElementById('order-search');
  const status = document.getElementById('order-status');

  search?.addEventListener('input', (e) => {
    orderUI.query = e.target.value;
    refreshOrdersParts();
  });

  status?.addEventListener('change', (e) => {
    orderUI.status = e.target.value;
    refreshOrdersParts();
  });
}

function clearOrderFilters() {
  orderUI.query = '';
  orderUI.status = 'All';
  renderOrdersView({ rebuildToolbar: true });
}

function findOrder(id) {
  return state.orders.find((o) => o.id === id);
}

async function handleCreateOrder() {
  const saved = await openOrderForm({
    products: state.products,
    onSubmit: (values) => {
      const result = createOrder(state, values);
      if (result.ok) {
        commit();
        showToast(`Order ${result.data.id} created for ${result.data.customerName}.`);
      }
      return result;
    },
  });
  if (saved) renderOrdersView({ rebuildToolbar: true });
}

function handleViewOrder(id) {
  const order = findOrder(id);
  if (!order) {
    showToast('Order not found.', 'error');
    return;
  }
  openOrderDetail({
    order,
    onStatusChange: (nextStatus) => {
      const result = updateOrderStatus(state, id, nextStatus);
      if (result.ok) {
        commit();
        showToast(`Order ${id} status changed to ${nextStatus}.`);
      }
      return result;
    },
    onCancel: () => handleCancelOrder(id),
  });
}

async function handleCancelOrder(id) {
  const order = findOrder(id);
  if (!order) {
    showToast('Order not found.', 'error');
    return;
  }

  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const confirmed = await confirmAction({
    title: 'Cancel order',
    message: `Cancel order ${order.id} for ${order.customerName}? Stock will be restored for ${order.items.length} line item${order.items.length === 1 ? '' : 's'} (${units} unit${units === 1 ? '' : 's'}).`,
    confirmLabel: 'Cancel Order',
  });
  if (!confirmed) return;

  const result = cancelOrder(state, id);
  if (!result.ok) {
    showToast(result.error, 'error');
    return;
  }

  commit();
  if (result.alreadyCancelled) {
    showToast(`Order ${id} is already cancelled â€” stock was not restored again.`, 'info');
  } else {
    showToast(`Order ${id} cancelled â€” stock restored.`);
  }
  renderOrdersView();
}

// ---------------------------------------------------------------------------
// Activity Log view (Phase 6)
// ---------------------------------------------------------------------------

function getFilteredActivities() {
  const all = getRecentActivities(state, Number.MAX_SAFE_INTEGER); // newest first (AR-03)
  const q = activityUI.query.trim().toLowerCase();
  if (!q) return all;
  return all.filter((a) => String(a.description ?? '').toLowerCase().includes(q));
}

function renderActivityView({ rebuildToolbar = false } = {}) {
  const container = document.getElementById('activity-content');
  if (!container) return;

  const data = {
    activities: getFilteredActivities(),
    filters: activityUI,
    totalCount: state.activities.length,
    filteredCount: getFilteredActivities().length,
  };

  const hasToolbar = Boolean(document.getElementById('activity-toolbar'));

  // Full render when the toolbar is missing OR the list is empty (hero replaces toolbar).
  if (rebuildToolbar || !hasToolbar || data.totalCount === 0) {
    renderActivity(container, data);
    bindActivityToolbar();
  } else {
    refreshActivityParts();
  }
}

function refreshActivityParts() {
  const filtered = getFilteredActivities();
  const isFiltered = activityUI.query.trim().length > 0;

  const list = document.getElementById('activity-list');
  if (list) list.innerHTML = renderActivityList(filtered, { filtered: isFiltered });

  const count = document.getElementById('activity-count');
  if (count) {
    count.textContent =
      filtered.length === state.activities.length
        ? `${state.activities.length} activit${state.activities.length === 1 ? 'y' : 'ies'}`
        : `${filtered.length} of ${state.activities.length} activities`;
  }
}

function bindActivityToolbar() {
  const search = document.getElementById('activity-search');
  search?.addEventListener('input', (e) => {
    activityUI.query = e.target.value;
    refreshActivityParts();
  });
}

function clearActivityFilter() {
  activityUI.query = '';
  renderActivityView({ rebuildToolbar: true });
}

// ---------------------------------------------------------------------------
// Global bindings
// ---------------------------------------------------------------------------

navLinks.forEach((link) => {
  link.addEventListener('click', () => {
    showView(link.getAttribute('data-view'));
    if (!desktopQuery.matches) setSidebarOpen(false); // close drawer after navigating on mobile
  });
});

document.getElementById('btn-add-product')?.addEventListener('click', () => {
  handleAddProduct();
});

document.getElementById('btn-create-order')?.addEventListener('click', () => {
  handleCreateOrder();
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
  } else if (action === 'view-order' && id) {
    handleViewOrder(id);
  } else if (action === 'cancel-order' && id) {
    handleCancelOrder(id);
  } else if (action === 'clear-order-filters') {
    clearOrderFilters();
  } else if (action === 'clear-activity-filter') {
    clearActivityFilter();
  } else if (action === 'cta-add-product') {
    showView('products');
    handleAddProduct();
  } else if (action === 'cta-create-order') {
    showView('orders');
    handleCreateOrder();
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
    orderUI,
    getFilteredOrders,
    activityUI,
    getFilteredActivities,
  };
}

showView('dashboard');
