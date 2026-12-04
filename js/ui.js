// ui.js — Pure DOM rendering functions, XSS escaping, toasts, confirm modals
// Phase 3: Products toolbar/table/form (T3.6, T3.9). All user strings via escapeHtml (XR-02).

import { getStockStatus } from './inventory.js';

// Explicit lookup maps — never interpolate dynamic Tailwind class names (FR-077).
export const STATUS_BADGE = {
  'In Stock': 'bg-green-100 text-green-800',
  'Low Stock': 'bg-amber-100 text-amber-800',
  'Out of Stock': 'bg-red-100 text-red-800',
  Pending: 'bg-slate-100 text-slate-800',
  Processing: 'bg-blue-100 text-blue-800',
  Completed: 'bg-green-100 text-green-800',
  Cancelled: 'bg-gray-200 text-gray-600',
};

export function statusBadge(status) {
  const classes = STATUS_BADGE[status] || 'bg-slate-100 text-slate-800';
  return `<span class="inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${classes}">${escapeHtml(status)}</span>`;
}

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatMoney(amount) {
  return Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function showToast(message, type = 'success') {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const isSuccess = type === 'success';
  const el = document.createElement('div');
  el.setAttribute('role', 'status');
  el.className = [
    'pointer-events-auto rounded-md border px-4 py-3 text-sm shadow-lg',
    isSuccess
      ? 'border-green-200 bg-green-50 text-green-800'
      : 'border-red-200 bg-red-50 text-red-800',
  ].join(' ');
  el.textContent = String(message ?? '');

  root.appendChild(el);
  window.setTimeout(() => {
    el.remove();
  }, 4000);
}

export function confirmAction({ title, message, confirmLabel = 'Confirm' } = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    if (!root) {
      resolve(window.confirm(`${title || 'Confirm'}\n${message || ''}`));
      return;
    }

    root.classList.remove('hidden');
    root.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" data-modal-backdrop>
        <div class="w-full max-w-md rounded-lg bg-white p-6 shadow-xl" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
          <h2 id="confirm-title" class="text-lg font-semibold">${escapeHtml(title || 'Confirm')}</h2>
          <p class="mt-2 text-sm text-gray-600">${escapeHtml(message || '')}</p>
          <div class="mt-6 flex justify-end gap-3">
            <button type="button" data-confirm-cancel class="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
            <button type="button" data-confirm-ok class="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700">${escapeHtml(confirmLabel)}</button>
          </div>
        </div>
      </div>
    `;

    const close = (result) => {
      root.classList.add('hidden');
      root.innerHTML = '';
      resolve(result);
    };

    root.querySelector('[data-confirm-ok]')?.addEventListener('click', () => close(true));
    root.querySelector('[data-confirm-cancel]')?.addEventListener('click', () => close(false));
    root.querySelector('[data-modal-backdrop]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) close(false);
    });

    const onKey = (e) => {
      if (e.key === 'Escape') {
        document.removeEventListener('keydown', onKey);
        close(false);
      }
    };
    document.addEventListener('keydown', onKey);
    root.querySelector('[data-confirm-cancel]')?.focus();
  });
}

// ---------------------------------------------------------------------------
// Dashboard
// ---------------------------------------------------------------------------

/**
 * Minimal Dashboard KPI cards + lists (Phase 2 / T2.5).
 * Expanded in Phase 6 (T6.5) — metrics must always come from computeMetrics(state).
 */
export function renderDashboard(container, metrics) {
  if (!container) return;

  const kpis = [
    { label: 'Total Products', value: String(metrics.totalProducts ?? 0) },
    { label: 'Total Orders', value: String(metrics.totalOrders ?? 0) },
    { label: 'Total Revenue', value: `$${formatMoney(metrics.totalRevenue)}` },
    { label: 'Low-Stock Products', value: String(metrics.lowStockCount ?? 0) },
  ];

  const kpiHtml = kpis
    .map(
      (kpi) => `
      <div class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
        <p class="text-sm font-medium text-gray-500">${escapeHtml(kpi.label)}</p>
        <p class="mt-2 text-3xl font-semibold tracking-tight text-gray-900">${escapeHtml(kpi.value)}</p>
      </div>`
    )
    .join('');

  const recentOrders = metrics.recentOrders || [];
  const recentHtml =
    recentOrders.length === 0
      ? `<p class="text-sm text-gray-500">No orders yet.</p>`
      : `<ul class="divide-y divide-gray-100">
          ${recentOrders
            .map(
              (order) => `
            <li class="flex items-center justify-between gap-3 py-2 text-sm">
              <span class="font-medium text-gray-900">${escapeHtml(order.id)}</span>
              <span class="truncate text-gray-600">${escapeHtml(order.customerName)}</span>
              <span class="whitespace-nowrap text-gray-900">$${formatMoney(order.totalAmount)}</span>
              ${statusBadge(order.status)}
            </li>`
            )
            .join('')}
        </ul>`;

  const topSelling = metrics.topSelling || [];
  const topHtml =
    topSelling.length === 0
      ? `<p class="text-sm text-gray-500">No sales yet.</p>`
      : `<ol class="space-y-2 text-sm">
          ${topSelling
            .map(
              (row, index) => `
            <li class="flex items-center justify-between gap-3">
              <span class="text-gray-700">${index + 1}. ${escapeHtml(row.productName)}</span>
              <span class="font-medium text-gray-900">${escapeHtml(String(row.units))} units</span>
            </li>`
            )
            .join('')}
        </ol>`;

  const lowStock = metrics.lowStock || [];
  const lowStockHtml =
    lowStock.length === 0
      ? `<p class="text-sm text-gray-500">No low-stock products.</p>`
      : `<ul class="space-y-2 text-sm">
          ${lowStock
            .map(
              (p) => `
            <li class="flex items-center justify-between gap-3">
              <span class="text-gray-700">${escapeHtml(p.name)}</span>
              <span class="whitespace-nowrap rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">${escapeHtml(String(p.stock))} / ${escapeHtml(String(p.lowStockThreshold))}</span>
            </li>`
            )
            .join('')}
        </ul>`;

  container.innerHTML = `
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      ${kpiHtml}
    </div>
    <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm" aria-labelledby="recent-orders-heading">
        <h2 id="recent-orders-heading" class="text-sm font-semibold uppercase tracking-wide text-gray-500">Recent Orders</h2>
        <div class="mt-3">${recentHtml}</div>
      </section>
      <section class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm" aria-labelledby="top-selling-heading">
        <h2 id="top-selling-heading" class="text-sm font-semibold uppercase tracking-wide text-gray-500">Top-Selling Products</h2>
        <div class="mt-3">${topHtml}</div>
      </section>
      <section class="rounded-lg border border-gray-200 bg-white p-4 shadow-sm lg:col-span-2" aria-labelledby="low-stock-heading">
        <h2 id="low-stock-heading" class="text-sm font-semibold uppercase tracking-wide text-gray-500">Low-Stock Products</h2>
        <div class="mt-3">${lowStockHtml}</div>
      </section>
    </div>
  `;
}

// ---------------------------------------------------------------------------
// Products (Phase 3 / T3.6)
// ---------------------------------------------------------------------------

function productToolbarHtml({ categories, filters, totalCount }) {
  const categoryOptions = ['All', ...categories]
    .map((cat) => {
      const selected = filters.category === cat ? 'selected' : '';
      return `<option value="${escapeHtml(cat)}" ${selected}>${escapeHtml(cat)}</option>`;
    })
    .join('');

  const sortValue = filters.sort || 'name:asc';
  const sortOptions = [
    ['name:asc', 'Name A–Z'],
    ['name:desc', 'Name Z–A'],
    ['price:asc', 'Price: Low → High'],
    ['price:desc', 'Price: High → Low'],
    ['stock:asc', 'Stock: Low → High'],
    ['stock:desc', 'Stock: High → Low'],
  ]
    .map(([value, label]) => {
      const selected = sortValue === value ? 'selected' : '';
      return `<option value="${value}" ${selected}>${label}</option>`;
    })
    .join('');

  return `
    <div id="products-toolbar" class="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
      <div class="flex flex-1 flex-col gap-3 sm:flex-row">
        <div class="flex-1">
          <label for="product-search" class="block text-sm font-medium text-gray-700">Search</label>
          <input
            id="product-search"
            type="search"
            placeholder="Search by name or SKU…"
            value="${escapeHtml(filters.query ?? '')}"
            class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
        </div>
        <div class="sm:w-48">
          <label for="product-category" class="block text-sm font-medium text-gray-700">Category</label>
          <select id="product-category" class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
            ${categoryOptions}
          </select>
        </div>
        <div class="sm:w-56">
          <label for="product-sort" class="block text-sm font-medium text-gray-700">Sort by</label>
          <select id="product-sort" class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
            ${sortOptions}
          </select>
        </div>
      </div>
      <p class="text-sm text-gray-500" id="product-count">${totalCount} product${totalCount === 1 ? '' : 's'}</p>
    </div>
  `;
}

function productTableHtml(products) {
  if (products.length === 0) {
    return `
      <div class="mt-4 rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center">
        <p class="text-sm font-medium text-gray-900">No products match your filters</p>
        <p class="mt-1 text-sm text-gray-500">Try a different search, or clear the filters to see all products.</p>
        <button type="button" data-action="clear-product-filters" class="mt-4 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
          Clear filters
        </button>
      </div>
    `;
  }

  const rows = products
    .map((p) => {
      const status = getStockStatus(p);
      return `
        <tr class="hover:bg-gray-50">
          <td class="whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900">${escapeHtml(p.name)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm font-mono text-gray-600">${escapeHtml(p.sku)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-gray-600">${escapeHtml(p.category)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-gray-900">$${formatMoney(p.price)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-gray-900">${escapeHtml(String(p.stock))}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-gray-600">${escapeHtml(String(p.lowStockThreshold))}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm">${statusBadge(status)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-right text-sm">
            <button type="button" data-action="edit-product" data-id="${escapeHtml(p.id)}" class="rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 hover:text-indigo-800">Edit</button>
            <button type="button" data-action="delete-product" data-id="${escapeHtml(p.id)}" class="ml-1 rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50 hover:text-red-800">Delete</button>
          </td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="mt-4 overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Name</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">SKU</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Category</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Price</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Stock</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Threshold</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Status</th>
            <th scope="col" class="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}

/** Full Products view: toolbar + table. */
export function renderProducts(container, data) {
  if (!container) return;
  container.innerHTML = `
    ${productToolbarHtml(data)}
    <div id="products-table">${productTableHtml(data.products)}</div>
  `;
}

/** Table-only refresh (keeps search focus). */
export function renderProductsTable(products) {
  return productTableHtml(products);
}

/**
 * Add/Edit product form modal.
 * onSubmit(values) is invoked on Save; return { ok:false, error } to keep the form open
 * with the error shown (FR-071). Resolves true on success, false on cancel.
 * @returns {Promise<boolean>}
 */
export function openProductForm({ product = null, categories = [], onSubmit } = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    if (!root) {
      resolve(false);
      return;
    }

    const isEdit = Boolean(product);
    const categoryDatalist = categories
      .map((c) => `<option value="${escapeHtml(c)}"></option>`)
      .join('');

    root.classList.remove('hidden');
    root.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" data-modal-backdrop>
        <div class="w-full max-w-lg rounded-lg bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="product-form-title">
          <div class="flex items-center justify-between">
            <h2 id="product-form-title" class="text-lg font-semibold">${isEdit ? 'Edit Product' : 'Add Product'}</h2>
            <button type="button" data-form-cancel aria-label="Close" class="rounded-md p-1 text-gray-400 hover:text-gray-600">✕</button>
          </div>
          <form id="product-form" class="mt-4 space-y-4" novalidate>
            <div>
              <label for="pf-name" class="block text-sm font-medium text-gray-700">Name <span class="text-red-500">*</span></label>
              <input id="pf-name" name="name" type="text" required autocomplete="off"
                class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                value="${escapeHtml(product?.name ?? '')}">
            </div>
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label for="pf-sku" class="block text-sm font-medium text-gray-700">SKU <span class="text-red-500">*</span></label>
                <input id="pf-sku" name="sku" type="text" required autocomplete="off"
                  class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value="${escapeHtml(product?.sku ?? '')}">
              </div>
              <div>
                <label for="pf-category" class="block text-sm font-medium text-gray-700">Category <span class="text-red-500">*</span></label>
                <input id="pf-category" name="category" type="text" required autocomplete="off" list="pf-category-list"
                  class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value="${escapeHtml(product?.category ?? '')}">
                <datalist id="pf-category-list">${categoryDatalist}</datalist>
              </div>
            </div>
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label for="pf-price" class="block text-sm font-medium text-gray-700">Price <span class="text-red-500">*</span></label>
                <input id="pf-price" name="price" type="number" min="0" step="0.01" required
                  class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value="${escapeHtml(product?.price ?? '')}">
              </div>
              <div>
                <label for="pf-stock" class="block text-sm font-medium text-gray-700">Stock <span class="text-red-500">*</span></label>
                <input id="pf-stock" name="stock" type="number" min="0" step="1" required
                  class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value="${escapeHtml(product?.stock ?? '')}">
              </div>
              <div>
                <label for="pf-threshold" class="block text-sm font-medium text-gray-700">Low-stock threshold <span class="text-red-500">*</span></label>
                <input id="pf-threshold" name="lowStockThreshold" type="number" min="0" step="1" required
                  class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value="${escapeHtml(product?.lowStockThreshold ?? '')}">
              </div>
            </div>
            <p id="pf-error" class="hidden rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert"></p>
            <div class="flex justify-end gap-3 pt-2">
              <button type="button" data-form-cancel class="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
              <button type="submit" class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2">
                ${isEdit ? 'Save Changes' : 'Create Product'}
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const form = root.querySelector('#product-form');
    const errorEl = root.querySelector('#pf-error');

    const close = (result) => {
      root.classList.add('hidden');
      root.innerHTML = '';
      document.removeEventListener('keydown', onKey);
      resolve(result);
    };

    const showError = (message) => {
      if (!errorEl) return;
      errorEl.textContent = String(message ?? '');
      errorEl.classList.remove('hidden');
    };

    const onKey = (e) => {
      if (e.key === 'Escape') close(false);
    };
    document.addEventListener('keydown', onKey);

    root.querySelectorAll('[data-form-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => close(false));
    });

    root.querySelector('[data-modal-backdrop]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) close(false);
    });

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const values = {
        name: root.querySelector('#pf-name')?.value ?? '',
        sku: root.querySelector('#pf-sku')?.value ?? '',
        category: root.querySelector('#pf-category')?.value ?? '',
        price: root.querySelector('#pf-price')?.value ?? '',
        stock: root.querySelector('#pf-stock')?.value ?? '',
        lowStockThreshold: root.querySelector('#pf-threshold')?.value ?? '',
      };

      if (typeof onSubmit !== 'function') {
        close(true);
        return;
      }

      const result = onSubmit(values);
      if (result && result.ok) {
        close(true);
        return;
      }
      showError(result?.error || 'Unable to save product.');
    });

    root.querySelector('#pf-name')?.focus();
  });
}

// ---------------------------------------------------------------------------
// Inventory (Phase 4 / T4.4–T4.6)
// ---------------------------------------------------------------------------

const INVENTORY_STATUS_FILTERS = ['All', 'In Stock', 'Low Stock', 'Out of Stock'];

function formatDelta(delta) {
  const n = Number(delta) || 0;
  const text = `${n > 0 ? '+' : ''}${n}`;
  const cls = n > 0 ? 'text-green-700' : n < 0 ? 'text-red-700' : 'text-gray-500';
  return `<span class="font-medium ${cls}">${text}</span>`;
}

function formatTimestamp(ts) {
  const date = new Date(ts);
  return Number.isNaN(date.getTime()) ? String(ts ?? '') : date.toLocaleString();
}

function inventoryCountLabel(filteredCount, totalCount) {
  return filteredCount === totalCount
    ? `${totalCount} product${totalCount === 1 ? '' : 's'}`
    : `${filteredCount} of ${totalCount} products`;
}

function inventoryToolbarHtml({ filters, totalCount, filteredCount }) {
  const chips = INVENTORY_STATUS_FILTERS.map((status) => {
    const active = filters.status === status;
    const classes = active
      ? 'border-transparent bg-indigo-600 text-white'
      : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50';
    return `<button type="button" data-status-filter="${escapeHtml(status)}" aria-pressed="${active}" class="rounded-full border px-3 py-1 text-sm font-medium ${classes}">${escapeHtml(status)}</button>`;
  }).join('');

  return `
    <div id="inventory-toolbar" class="flex flex-col gap-3 rounded-lg border border-gray-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
      <div class="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
        <div class="flex-1 sm:max-w-xs">
          <label for="inventory-search" class="block text-sm font-medium text-gray-700">Search</label>
          <input
            id="inventory-search"
            type="search"
            placeholder="Search by name or SKU…"
            value="${escapeHtml(filters.query ?? '')}"
            class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
        </div>
        <div>
          <span id="inventory-status-label" class="block text-sm font-medium text-gray-700">Status</span>
          <div class="mt-1 flex flex-wrap gap-2" role="group" aria-labelledby="inventory-status-label">
            ${chips}
          </div>
        </div>
      </div>
      <p class="text-sm text-gray-500" id="inventory-count">${escapeHtml(inventoryCountLabel(filteredCount, totalCount))}</p>
    </div>
  `;
}

function inventoryTableHtml(products) {
  if (products.length === 0) {
    return `
      <div class="mt-4 rounded-lg border border-dashed border-gray-300 bg-white p-10 text-center">
        <p class="text-sm font-medium text-gray-900">No products match your filters</p>
        <p class="mt-1 text-sm text-gray-500">Try a different search or status filter.</p>
        <button type="button" data-action="clear-inventory-filters" class="mt-4 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">
          Clear filters
        </button>
      </div>
    `;
  }

  const rows = products
    .map((p) => {
      const status = getStockStatus(p);
      return `
        <tr class="hover:bg-gray-50">
          <td class="whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900">${escapeHtml(p.name)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm font-mono text-gray-600">${escapeHtml(p.sku)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm font-semibold text-gray-900">${escapeHtml(String(p.stock))}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-gray-600">${escapeHtml(String(p.lowStockThreshold))}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm">${statusBadge(status)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-right text-sm">
            <button type="button" data-action="adjust-stock" data-id="${escapeHtml(p.id)}" class="rounded-md px-2 py-1 font-medium text-indigo-600 hover:bg-indigo-50 hover:text-indigo-800">Adjust</button>
            <button type="button" data-action="edit-threshold" data-id="${escapeHtml(p.id)}" class="ml-1 rounded-md px-2 py-1 font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-800">Threshold</button>
            <button type="button" data-action="stock-history" data-id="${escapeHtml(p.id)}" class="ml-1 rounded-md px-2 py-1 font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-800">History</button>
          </td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="mt-4 overflow-x-auto rounded-lg border border-gray-200 bg-white shadow-sm">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Name</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">SKU</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Stock</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Threshold</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Status</th>
            <th scope="col" class="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-gray-500">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}

/** Inner content of the movements panel (FR-024 / FR-026), newest first. */
export function renderMovementsHtml(movements) {
  if (movements.length === 0) {
    return `
      <div class="rounded-lg border border-dashed border-gray-300 p-6 text-center">
        <p class="text-sm font-medium text-gray-900">No stock movements recorded</p>
        <p class="mt-1 text-sm text-gray-500">Adjustments and order-driven changes will appear here.</p>
      </div>
    `;
  }

  const rows = movements
    .map(
      (m) => `
      <tr class="hover:bg-gray-50">
        <td class="whitespace-nowrap px-4 py-3 text-sm font-medium text-gray-900">
          ${escapeHtml(m.productName ?? '')}
          <span class="ml-1 font-mono text-xs font-normal text-gray-500">${escapeHtml(m.sku ?? '')}</span>
        </td>
        <td class="whitespace-nowrap px-4 py-3 text-sm">${formatDelta(m.delta)}</td>
        <td class="whitespace-nowrap px-4 py-3 text-sm text-gray-600">${escapeHtml(String(m.previousStock))} → ${escapeHtml(String(m.newStock))}</td>
        <td class="px-4 py-3 text-sm text-gray-600">${escapeHtml(m.reason ?? '')}</td>
        <td class="whitespace-nowrap px-4 py-3 text-sm text-gray-500">${escapeHtml(formatTimestamp(m.timestamp))}</td>
      </tr>`
    )
    .join('');

  return `
    <div class="overflow-x-auto rounded-lg border border-gray-200">
      <table class="min-w-full divide-y divide-gray-200">
        <thead class="bg-gray-50">
          <tr>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Product</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Delta</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Stock</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Reason</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-gray-500">Timestamp</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-gray-100">
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}

/** Full Inventory view: toolbar + product table + movements panel. */
export function renderInventory(container, data) {
  if (!container) return;
  container.innerHTML = `
    ${inventoryToolbarHtml(data)}
    <div id="inventory-table">${inventoryTableHtml(data.products)}</div>
    <section class="mt-6 rounded-lg border border-gray-200 bg-white p-4 shadow-sm" aria-labelledby="movements-heading">
      <div class="flex items-baseline justify-between gap-3">
        <h2 id="movements-heading" class="text-sm font-semibold uppercase tracking-wider text-gray-500">Recent Stock Movements</h2>
        <p class="text-xs text-gray-500">Newest first</p>
      </div>
      <div id="inventory-movements" class="mt-3">${renderMovementsHtml(data.movements)}</div>
    </section>
  `;
}

/** Table-only refresh (keeps search focus). */
export function renderInventoryTable(products) {
  return inventoryTableHtml(products);
}

/**
 * Adjust stock modal: direction + amount + required reason, live new-stock preview.
 * Negative previews are shown in red and block submission (IR-01 enforced in
 * adjustStock as well). onSubmit({ delta, reason }) must return { ok, error? }.
 * Resolves true on success, false on cancel.
 * @returns {Promise<boolean>}
 */
export function openAdjustStockModal({ product, onSubmit } = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    if (!root || !product) {
      resolve(false);
      return;
    }

    root.classList.remove('hidden');
    root.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" data-modal-backdrop>
        <div class="w-full max-w-md rounded-lg bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="adjust-title">
          <div class="flex items-center justify-between">
            <h2 id="adjust-title" class="text-lg font-semibold">Adjust Stock</h2>
            <button type="button" data-form-cancel aria-label="Close" class="rounded-md p-1 text-gray-400 hover:text-gray-600">✕</button>
          </div>
          <p class="mt-1 text-sm text-gray-500">
            <span class="font-medium text-gray-900">${escapeHtml(product.name)}</span>
            · SKU ${escapeHtml(product.sku)}
            · Current stock: <span class="font-medium text-gray-900">${escapeHtml(String(product.stock))}</span>
          </p>
          <form id="adjust-form" class="mt-4 space-y-4" novalidate>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label for="as-direction" class="block text-sm font-medium text-gray-700">Direction</label>
                <select id="as-direction" class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
                  <option value="increase">Increase (+)</option>
                  <option value="decrease">Decrease (−)</option>
                </select>
              </div>
              <div>
                <label for="as-amount" class="block text-sm font-medium text-gray-700">Amount <span class="text-red-500">*</span></label>
                <input id="as-amount" type="number" min="0" step="1" inputmode="numeric" autocomplete="off"
                  class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
              </div>
            </div>
            <div>
              <label for="as-reason" class="block text-sm font-medium text-gray-700">Reason <span class="text-red-500">*</span></label>
              <input id="as-reason" type="text" required autocomplete="off" placeholder="e.g. Restock delivery, damaged units…"
                class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
            </div>
            <div id="as-preview" class="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700" aria-live="polite">New stock: —</div>
            <p id="as-error" class="hidden rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert"></p>
            <div class="flex justify-end gap-3 pt-2">
              <button type="button" data-form-cancel class="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
              <button type="submit" id="as-submit" disabled class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50">
                Apply Adjustment
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const form = root.querySelector('#adjust-form');
    const directionInput = root.querySelector('#as-direction');
    const amountInput = root.querySelector('#as-amount');
    const reasonInput = root.querySelector('#as-reason');
    const preview = root.querySelector('#as-preview');
    const submitBtn = root.querySelector('#as-submit');
    const errorEl = root.querySelector('#as-error');

    const close = (result) => {
      root.classList.add('hidden');
      root.innerHTML = '';
      document.removeEventListener('keydown', onKey);
      resolve(result);
    };

    const showError = (message) => {
      if (!errorEl) return;
      errorEl.textContent = String(message ?? '');
      errorEl.classList.remove('hidden');
    };

    const onKey = (e) => {
      if (e.key === 'Escape') close(false);
    };
    document.addEventListener('keydown', onKey);

    root.querySelectorAll('[data-form-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => close(false));
    });

    root.querySelector('[data-modal-backdrop]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) close(false);
    });

    const updatePreview = () => {
      const amount = Number(amountInput.value);
      const validAmount = Number.isInteger(amount) && amount > 0;
      const signed = validAmount ? (directionInput.value === 'decrease' ? -amount : amount) : null;
      const newStock = signed === null ? null : product.stock + signed;
      const reasonOk = reasonInput.value.trim().length > 0;

      if (newStock === null) {
        preview.textContent = 'New stock: —';
        preview.className = 'rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700';
        submitBtn.disabled = true;
      } else if (newStock < 0) {
        preview.textContent = `New stock: ${newStock} — would go below 0 (not allowed)`;
        preview.className = 'rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700';
        submitBtn.disabled = true;
      } else {
        preview.textContent = `New stock: ${newStock}`;
        preview.className = 'rounded-md bg-green-50 px-3 py-2 text-sm font-medium text-green-700';
        submitBtn.disabled = !reasonOk;
      }
    };

    directionInput?.addEventListener('change', updatePreview);
    amountInput?.addEventListener('input', updatePreview);
    reasonInput?.addEventListener('input', updatePreview);

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = Number(amountInput.value);
      const reason = reasonInput.value.trim();

      if (!Number.isInteger(amount) || amount <= 0) {
        showError('Enter a whole number greater than 0.');
        return;
      }
      if (!reason) {
        showError('A reason for the stock adjustment is required.');
        return;
      }

      const delta = directionInput.value === 'decrease' ? -amount : amount;
      const result = typeof onSubmit === 'function' ? onSubmit({ delta, reason }) : { ok: false };
      if (result && result.ok) {
        close(true);
        return;
      }
      showError(result?.error || 'Unable to adjust stock.');
    });

    amountInput?.focus();
  });
}

/**
 * Threshold editor modal with live status preview (IR-05).
 * onSubmit(threshold) must return { ok, error? }. Resolves true on success.
 * @returns {Promise<boolean>}
 */
export function openThresholdModal({ product, onSubmit } = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    if (!root || !product) {
      resolve(false);
      return;
    }

    root.classList.remove('hidden');
    root.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" data-modal-backdrop>
        <div class="w-full max-w-sm rounded-lg bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="threshold-title">
          <div class="flex items-center justify-between">
            <h2 id="threshold-title" class="text-lg font-semibold">Low-Stock Threshold</h2>
            <button type="button" data-form-cancel aria-label="Close" class="rounded-md p-1 text-gray-400 hover:text-gray-600">✕</button>
          </div>
          <p class="mt-1 text-sm text-gray-500">
            <span class="font-medium text-gray-900">${escapeHtml(product.name)}</span>
            · SKU ${escapeHtml(product.sku)}
            · Current stock: <span class="font-medium text-gray-900">${escapeHtml(String(product.stock))}</span>
          </p>
          <form id="threshold-form" class="mt-4 space-y-4" novalidate>
            <div>
              <label for="th-value" class="block text-sm font-medium text-gray-700">Threshold <span class="text-red-500">*</span></label>
              <input id="th-value" type="number" min="0" step="1" inputmode="numeric" autocomplete="off"
                value="${escapeHtml(String(product.lowStockThreshold))}"
                class="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
              <p class="mt-1 text-xs text-gray-500">Stock at or below this value (but above 0) is flagged Low Stock.</p>
            </div>
            <div id="th-preview" class="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700" aria-live="polite"></div>
            <p id="th-error" class="hidden rounded-md bg-red-50 px-3 py-2 text-sm text-red-700" role="alert"></p>
            <div class="flex justify-end gap-3 pt-2">
              <button type="button" data-form-cancel class="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Cancel</button>
              <button type="submit" id="th-submit" class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2">
                Save Threshold
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const form = root.querySelector('#threshold-form');
    const valueInput = root.querySelector('#th-value');
    const preview = root.querySelector('#th-preview');
    const submitBtn = root.querySelector('#th-submit');
    const errorEl = root.querySelector('#th-error');

    const close = (result) => {
      root.classList.add('hidden');
      root.innerHTML = '';
      document.removeEventListener('keydown', onKey);
      resolve(result);
    };

    const showError = (message) => {
      if (!errorEl) return;
      errorEl.textContent = String(message ?? '');
      errorEl.classList.remove('hidden');
    };

    const onKey = (e) => {
      if (e.key === 'Escape') close(false);
    };
    document.addEventListener('keydown', onKey);

    root.querySelectorAll('[data-form-cancel]').forEach((btn) => {
      btn.addEventListener('click', () => close(false));
    });

    root.querySelector('[data-modal-backdrop]')?.addEventListener('click', (e) => {
      if (e.target === e.currentTarget) close(false);
    });

    const updatePreview = () => {
      const value = Number(valueInput.value);
      if (!Number.isInteger(value) || value < 0) {
        preview.textContent = 'Status: — (enter a whole number ≥ 0)';
        preview.className = 'rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700';
        submitBtn.disabled = true;
        return;
      }
      const status = getStockStatus({ stock: product.stock, lowStockThreshold: value });
      preview.textContent = `Status at current stock: ${status}`;
      preview.className = 'rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-700';
      submitBtn.disabled = false;
    };

    valueInput?.addEventListener('input', updatePreview);
    updatePreview();

    form?.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = Number(valueInput.value);
      if (!Number.isInteger(value) || value < 0) {
        showError('Threshold must be an integer greater than or equal to 0.');
        return;
      }

      const result = typeof onSubmit === 'function' ? onSubmit(value) : { ok: false };
      if (result && result.ok) {
        close(true);
        return;
      }
      showError(result?.error || 'Unable to save threshold.');
    });

    valueInput?.focus();
    valueInput?.select();
  });
}

/**
 * Read-only stock history for one product (FR-026), newest first.
 * @param {{product: object, movements: object[]}} props
 */
export function openStockHistoryModal({ product, movements = [] } = {}) {
  const root = document.getElementById('modal-root');
  if (!root || !product) return;

  const body =
    movements.length === 0
      ? `<div class="rounded-lg border border-dashed border-gray-300 p-6 text-center">
           <p class="text-sm font-medium text-gray-900">No stock movements recorded</p>
           <p class="mt-1 text-sm text-gray-500">Adjustments for this product will appear here.</p>
         </div>`
      : `<ul class="divide-y divide-gray-100">
          ${movements
            .map(
              (m) => `
            <li class="py-3">
              <div class="flex items-center justify-between gap-3 text-sm">
                <span class="text-gray-700">${formatDelta(m.delta)}</span>
                <span class="text-gray-600">${escapeHtml(String(m.previousStock))} → ${escapeHtml(String(m.newStock))}</span>
              </div>
              <p class="mt-1 text-sm text-gray-600">${escapeHtml(m.reason ?? '')}</p>
              <p class="mt-0.5 text-xs text-gray-500">${escapeHtml(formatTimestamp(m.timestamp))}</p>
            </li>`
            )
            .join('')}
        </ul>`;

  root.classList.remove('hidden');
  root.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" data-modal-backdrop>
      <div class="w-full max-w-md rounded-lg bg-white p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="history-title">
        <div class="flex items-center justify-between">
          <h2 id="history-title" class="text-lg font-semibold">Stock History</h2>
          <button type="button" data-form-cancel aria-label="Close" class="rounded-md p-1 text-gray-400 hover:text-gray-600">✕</button>
        </div>
        <p class="mt-1 text-sm text-gray-500">
          <span class="font-medium text-gray-900">${escapeHtml(product.name)}</span>
          · SKU ${escapeHtml(product.sku)}
        </p>
        <div class="mt-4 max-h-[60vh] overflow-y-auto">${body}</div>
        <div class="mt-6 flex justify-end">
          <button type="button" data-form-cancel class="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">Close</button>
        </div>
      </div>
    </div>
  `;

  const close = () => {
    root.classList.add('hidden');
    root.innerHTML = '';
    document.removeEventListener('keydown', onKey);
  };
  const onKey = (e) => {
    if (e.key === 'Escape') close();
  };
  document.addEventListener('keydown', onKey);

  root.querySelectorAll('[data-form-cancel]').forEach((btn) => {
    btn.addEventListener('click', close);
  });
  root.querySelector('[data-modal-backdrop]')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) close();
  });

  root.querySelector('[data-form-cancel]')?.focus();
}
