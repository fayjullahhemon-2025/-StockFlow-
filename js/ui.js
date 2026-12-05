// ui.js  Pure DOM rendering functions, XSS escaping, toasts, confirm modals
// Phase 3: Products toolbar/table/form (T3.6, T3.9). All user strings via escapeHtml (XR-02).

import { getStockStatus } from './inventory.js';
import { ALLOWED_TRANSITIONS } from './orders.js';

// Explicit lookup maps  never interpolate dynamic Tailwind class names (FR-077).
export const STATUS_BADGE = {
  'In Stock': 'bg-green-500/15 text-green-300',
  'Low Stock': 'bg-amber-500/15 text-amber-300',
  'Out of Stock': 'bg-red-500/15 text-red-400',
  Pending: 'bg-slate-500/20 text-slate-200',
  Processing: 'bg-blue-500/15 text-blue-300',
  Completed: 'bg-green-500/15 text-green-300',
  Cancelled: 'bg-slate-800 text-slate-400',
};

export function statusBadge(status) {
  const classes = STATUS_BADGE[status] || 'bg-slate-500/20 text-slate-200';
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

// Toast style lookup maps — static strings only (FR-077, no class interpolation).
const TOAST_TYPES = {
  success: {
    iconClass: 'text-green-400',
    barClass: 'bg-green-500',
    icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" /></svg>',
  },
  error: {
    iconClass: 'text-red-400',
    barClass: 'bg-red-500',
    icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="m15 9-6 6" /><path d="m9 9 6 6" /></svg>',
  },
  info: {
    iconClass: 'text-blue-400',
    barClass: 'bg-blue-500',
    icon: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4" /><path d="M12 8h.01" /></svg>',
  },
};
const TOAST_MS = 4000;
const TOAST_EXIT_MS = 250;

export function showToast(message, type = 'success') {
  const root = document.getElementById('toast-root');
  if (!root) return;

  const style = TOAST_TYPES[type] || TOAST_TYPES.info;
  const el = document.createElement('div');
  el.className =
    'pointer-events-auto relative flex w-full items-start gap-3 overflow-hidden rounded-lg border border-slate-800 bg-slate-900/95 px-4 py-3 text-sm shadow-2xl anim-toast-in';
  el.setAttribute('role', 'status');

  const icon = document.createElement('span');
  icon.className = `mt-0.5 shrink-0 ${style.iconClass}`;
  icon.innerHTML = style.icon;

  const text = document.createElement('p');
  text.className = 'flex-1 text-slate-100';
  text.textContent = String(message ?? ''); // textContent = XSS-safe by construction

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.className =
    'shrink-0 rounded p-1 text-slate-400 transition hover:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500';
  closeBtn.innerHTML =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="h-4 w-4" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>';

  const bar = document.createElement('span');
  bar.className = `toast-timer absolute bottom-0 left-0 h-0.5 w-full origin-left ${style.barClass}`;
  bar.setAttribute('aria-hidden', 'true');

  el.append(icon, text, closeBtn, bar);
  root.prepend(el); // newest toast on top

  let closing = false;
  let remaining = TOAST_MS;
  let startedAt = Date.now();
  let timer = window.setTimeout(dismiss, remaining);

  function dismiss() {
    if (closing) return;
    closing = true;
    window.clearTimeout(timer);
    el.classList.remove('anim-toast-in');
    el.classList.add('anim-toast-out');
    window.setTimeout(() => el.remove(), TOAST_EXIT_MS);
  }

  closeBtn.addEventListener('click', dismiss);

  // Hover pauses both the visual timer bar and the auto-dismiss countdown.
  el.addEventListener('mouseenter', () => {
    if (closing) return;
    window.clearTimeout(timer);
    remaining -= Date.now() - startedAt;
    bar.style.animationPlayState = 'paused';
  });
  el.addEventListener('mouseleave', () => {
    if (closing) return;
    bar.style.animationPlayState = 'running';
    remaining = Math.max(remaining, 400);
    startedAt = Date.now();
    timer = window.setTimeout(dismiss, remaining);
  });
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
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" data-modal-backdrop>
        <div class="w-full max-w-md rounded-lg bg-slate-900 p-6 shadow-xl" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
          <h2 id="confirm-title" class="text-lg font-semibold">${escapeHtml(title || 'Confirm')}</h2>
          <p class="mt-2 text-sm text-slate-400">${escapeHtml(message || '')}</p>
          <div class="mt-6 flex justify-end gap-3">
            <button type="button" data-confirm-cancel class="rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">Cancel</button>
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

// KPI icons — Lucide (ISC) inlined as static SVG; no runtime CDN or framework.
const SVG_OPEN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class="h-5 w-5">';
const KPI_ICONS = {
  products: `${SVG_OPEN}<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" /><path d="M12 22V12" /><polyline points="3.29 7 12 12 20.71 7" /><path d="m7.5 4.27 9 5.15" /></svg>`,
  orders: `${SVG_OPEN}<circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /></svg>`,
  revenue: `${SVG_OPEN}<rect width="20" height="12" x="2" y="6" rx="2" /><circle cx="12" cy="12" r="2" /><path d="M6 12h.01M18 12h.01" /></svg>`,
  lowStock: `${SVG_OPEN}<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>`,
  outOfStock: `${SVG_OPEN}<path d="M21 10V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l2-1.14" /><path d="m7.5 4.27 9 5.15" /><polyline points="3.29 7 12 12 20.71 7" /><line x1="12" x2="12" y1="22" y2="12" /><path d="m17 13 5 5m-5 0 5-5" /></svg>`,
};

// Empty-state hero (first-run onboarding) — static icon strings only (FR-077).
const HERO_ICONS = {
  dashboard: `${SVG_OPEN}<rect width="7" height="9" x="3" y="3" rx="1" /><rect width="7" height="5" x="14" y="3" rx="1" /><rect width="7" height="9" x="14" y="12" rx="1" /><rect width="7" height="5" x="3" y="16" rx="1" /></svg>`,
  products: `${SVG_OPEN}<path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" /><path d="M12 22V12" /><polyline points="3.29 7 12 12 20.71 7" /><path d="m7.5 4.27 9 5.15" /></svg>`,
  orders: `${SVG_OPEN}<circle cx="8" cy="21" r="1" /><circle cx="19" cy="21" r="1" /><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" /></svg>`,
  activity: `${SVG_OPEN}<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" /><path d="M3 3v5h5" /><path d="M12 7v5l4 2" /></svg>`,
};

/**
 * Centered empty-state card with icon, message, and an optional CTA button.
 * @param {{icon: string, title: string, message: string, actionLabel?: string, action?: string}} opts
 */
function heroEmptyHtml({ icon, title, message, actionLabel, action }) {
  return `
    <div class="rounded-xl border border-dashed border-slate-700 bg-slate-900 px-6 py-14 text-center">
      <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-indigo-500/10 text-indigo-400">${HERO_ICONS[icon] || HERO_ICONS.dashboard}</span>
      <h2 class="mt-4 text-lg font-semibold text-white">${escapeHtml(title)}</h2>
      <p class="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-400">${escapeHtml(message)}</p>
      ${
        action
          ? `<button type="button" data-action="${escapeHtml(action)}" class="mt-6 inline-flex items-center gap-2 rounded-md bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-900">${escapeHtml(actionLabel)}</button>`
          : ''
      }
    </div>`;
}

/**
 * Dashboard: KPI cards + lists (T6.5 / FR-060064).
 * Metrics must always come from computeMetrics(state) — never cached (DR-01).
 * Low-Stock = 0 < stock <= threshold; Out of Stock counted separately (DR-04 / OQ-9).
 * Fresh install (0 products, 0 orders) renders an onboarding hero instead.
 */
export function renderDashboard(container, metrics) {
  if (!container) return;

  // First run: nothing at all yet — onboarding hero instead of zeroed KPIs.
  if ((metrics.totalProducts ?? 0) === 0 && (metrics.totalOrders ?? 0) === 0) {
    container.innerHTML = heroEmptyHtml({
      icon: 'dashboard',
      title: 'Welcome to StockFlow',
      message:
        'Add your first product to start tracking inventory. Orders, revenue, and activity will appear here as your store grows.',
      actionLabel: 'Add your first product',
      action: 'cta-add-product',
    });
    return;
  }

  const kpis = [
    { label: 'Total Products', value: String(metrics.totalProducts ?? 0), icon: KPI_ICONS.products },
    { label: 'Total Orders', value: String(metrics.totalOrders ?? 0), icon: KPI_ICONS.orders },
    { label: 'Total Revenue', value: `$${formatMoney(metrics.totalRevenue)}`, icon: KPI_ICONS.revenue },
    { label: 'Low-Stock Products', value: String(metrics.lowStockCount ?? 0), icon: KPI_ICONS.lowStock },
    { label: 'Out of Stock', value: String(metrics.outOfStockCount ?? 0), icon: KPI_ICONS.outOfStock },
  ];

  const kpiHtml = kpis
    .map(
      (kpi) => `
      <div class="rounded-xl border border-slate-800 bg-slate-900 p-4 shadow-sm transition hover:border-slate-700 hover:shadow-md">
        <div class="flex items-start justify-between gap-2">
          <p class="text-sm font-medium text-slate-400">${escapeHtml(kpi.label)}</p>
          <span class="rounded-lg bg-indigo-500/10 p-2 text-indigo-400">${kpi.icon}</span>
        </div>
        <p class="mt-2 text-3xl font-semibold tracking-tight text-white">${escapeHtml(kpi.value)}</p>
      </div>`
    )
    .join('');

  const recentOrders = metrics.recentOrders || [];
  const recentHtml =
    recentOrders.length === 0
      ? `<div class="py-1">
          <p class="text-sm text-slate-400">No orders yet.</p>
          <button type="button" data-action="cta-create-order" class="mt-3 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-900">
            Create your first order
          </button>
        </div>`
      : `<ul class="divide-y divide-slate-800">
          ${recentOrders
            .map((order) => {
              const created = new Date(order.createdAt);
              const dateLabel = Number.isNaN(created.getTime())
                ? ''
                : created.toLocaleDateString();
              return `
            <li class="flex items-center justify-between gap-3 py-2 text-sm">
              <span class="whitespace-nowrap font-medium text-slate-100">${escapeHtml(order.id)}</span>
              <span class="min-w-0 flex-1 truncate text-slate-400">${escapeHtml(order.customerName)}</span>
              <span class="hidden whitespace-nowrap text-xs text-slate-400 sm:inline">${escapeHtml(dateLabel)}</span>
              <span class="whitespace-nowrap text-slate-100">$${formatMoney(order.totalAmount)}</span>
              ${statusBadge(order.status)}
            </li>`;
            })
            .join('')}
        </ul>`;

  const topSelling = metrics.topSelling || [];
  const topHtml =
    topSelling.length === 0
      ? `<p class="text-sm text-slate-400">No sales yet - create orders to see your best sellers here.</p>`
      : `<ol class="space-y-2 text-sm">
          ${topSelling
            .map(
              (row, index) => `
            <li class="flex items-center justify-between gap-3">
              <span class="text-slate-300">${index + 1}. ${escapeHtml(row.productName)}</span>
              <span class="font-medium text-slate-100">${escapeHtml(String(row.units))} units</span>
            </li>`
            )
            .join('')}
        </ol>`;

  const lowStock = metrics.lowStock || [];
  const lowStockHtml =
    lowStock.length === 0
      ? `<p class="text-sm text-slate-400">All products are above their low-stock thresholds.</p>`
      : `<ul class="space-y-2 text-sm">
          ${lowStock
            .map(
              (p) => `
            <li class="flex items-center justify-between gap-3">
              <span class="min-w-0 flex-1 truncate text-slate-300">${escapeHtml(p.name)}</span>
              ${statusBadge(getStockStatus(p))}
              <span class="whitespace-nowrap text-xs text-slate-400">${escapeHtml(String(p.stock))} / ${escapeHtml(String(p.lowStockThreshold))}</span>
            </li>`
            )
            .join('')}
        </ul>`;

  container.innerHTML = `
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
      ${kpiHtml}
    </div>
    <div class="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section class="rounded-lg border border-slate-800 bg-slate-900 p-4 shadow-sm" aria-labelledby="recent-orders-heading">
        <h2 id="recent-orders-heading" class="text-sm font-semibold uppercase tracking-wide text-slate-400">Recent Orders</h2>
        <div class="mt-3">${recentHtml}</div>
      </section>
      <section class="rounded-lg border border-slate-800 bg-slate-900 p-4 shadow-sm" aria-labelledby="top-selling-heading">
        <h2 id="top-selling-heading" class="text-sm font-semibold uppercase tracking-wide text-slate-400">Top-Selling Products</h2>
        <div class="mt-3">${topHtml}</div>
      </section>
      <section class="rounded-lg border border-slate-800 bg-slate-900 p-4 shadow-sm lg:col-span-2" aria-labelledby="low-stock-heading">
        <h2 id="low-stock-heading" class="text-sm font-semibold uppercase tracking-wide text-slate-400">Low-Stock Products</h2>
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
    ['name:asc', 'Name A to Z'],
    ['name:desc', 'Name Z to A'],
    ['price:asc', 'Price: Low to High'],
    ['price:desc', 'Price: High to Low'],
    ['stock:asc', 'Stock: Low to High'],
    ['stock:desc', 'Stock: High to Low'],
  ]
    .map(([value, label]) => {
      const selected = sortValue === value ? 'selected' : '';
      return `<option value="${value}" ${selected}>${label}</option>`;
    })
    .join('');

  return `
    <div id="products-toolbar" class="flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-900 p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
      <div class="flex flex-1 flex-col gap-3 sm:flex-row">
        <div class="flex-1">
          <label for="product-search" class="block text-sm font-medium text-slate-300">Search</label>
          <input
            id="product-search"
            type="search"
            placeholder="Search by name or SKU"
            value="${escapeHtml(filters.query ?? '')}"
            class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
        </div>
        <div class="sm:w-48">
          <label for="product-category" class="block text-sm font-medium text-slate-300">Category</label>
          <select id="product-category" class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
            ${categoryOptions}
          </select>
        </div>
        <div class="sm:w-56">
          <label for="product-sort" class="block text-sm font-medium text-slate-300">Sort by</label>
          <select id="product-sort" class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
            ${sortOptions}
          </select>
        </div>
      </div>
      <p class="text-sm text-slate-400" id="product-count">${totalCount} product${totalCount === 1 ? '' : 's'}</p>
    </div>
  `;
}

function productTableHtml(products) {
  if (products.length === 0) {
    return `
      <div class="mt-4 rounded-lg border border-dashed border-slate-700 bg-slate-900 p-10 text-center">
        <p class="text-sm font-medium text-slate-100">No products match your filters</p>
        <p class="mt-1 text-sm text-slate-400">Try a different search, or clear the filters to see all products.</p>
        <button type="button" data-action="clear-product-filters" class="mt-4 rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">
          Clear filters
        </button>
      </div>
    `;
  }

  const rows = products
    .map((p) => {
      const status = getStockStatus(p);
      return `
        <tr class="transition-colors hover:bg-slate-800">
          <td class="whitespace-nowrap px-4 py-3 text-sm font-medium text-slate-100">${escapeHtml(p.name)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm font-mono text-slate-400">${escapeHtml(p.sku)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-slate-400">${escapeHtml(p.category)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-slate-100">$${formatMoney(p.price)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-slate-100">${escapeHtml(String(p.stock))}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-slate-400">${escapeHtml(String(p.lowStockThreshold))}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm">${statusBadge(status)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-right text-sm">
            <button type="button" data-action="edit-product" data-id="${escapeHtml(p.id)}" class="rounded-md px-2 py-1 font-medium text-indigo-400 hover:bg-indigo-500/10 hover:text-indigo-300">Edit</button>
            <button type="button" data-action="delete-product" data-id="${escapeHtml(p.id)}" class="ml-1 rounded-md px-2 py-1 font-medium text-red-400 hover:bg-red-500/10 hover:text-red-400">Delete</button>
          </td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="mt-4 overflow-x-auto rounded-lg border border-slate-800 bg-slate-900 shadow-sm">
      <table class="min-w-full divide-y divide-slate-800">
        <thead class="bg-slate-800">
          <tr>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Name</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">SKU</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Category</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Price</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Stock</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Threshold</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Status</th>
            <th scope="col" class="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-400">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-800">
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}

/** Full Products view: toolbar + table. */
export function renderProducts(container, data) {
  if (!container) return;
  if ((data.totalCount ?? 0) === 0) {
    container.innerHTML = heroEmptyHtml({
      icon: 'products',
      title: 'No products yet',
      message:
        'Add your first product to start tracking inventory, stock levels, and low-stock alerts.',
      actionLabel: 'Add your first product',
      action: 'cta-add-product',
    });
    return;
  }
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
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" data-modal-backdrop>
        <div class="w-full max-w-lg rounded-lg bg-slate-900 p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="product-form-title">
          <div class="flex items-center justify-between">
            <h2 id="product-form-title" class="text-lg font-semibold">${isEdit ? 'Edit Product' : 'Add Product'}</h2>
            <button type="button" data-form-cancel aria-label="Close" class="rounded-md p-1 text-slate-500 hover:text-slate-400">Close</button>
          </div>
          <form id="product-form" class="mt-4 space-y-4" novalidate>
            <div>
              <label for="pf-name" class="block text-sm font-medium text-slate-300">Name <span class="text-red-500">*</span></label>
              <input id="pf-name" name="name" type="text" required autocomplete="off"
                class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                value="${escapeHtml(product?.name ?? '')}">
            </div>
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label for="pf-sku" class="block text-sm font-medium text-slate-300">SKU <span class="text-red-500">*</span></label>
                <input id="pf-sku" name="sku" type="text" required autocomplete="off"
                  class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 font-mono text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value="${escapeHtml(product?.sku ?? '')}">
              </div>
              <div>
                <label for="pf-category" class="block text-sm font-medium text-slate-300">Category <span class="text-red-500">*</span></label>
                <input id="pf-category" name="category" type="text" required autocomplete="off" list="pf-category-list"
                  class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value="${escapeHtml(product?.category ?? '')}">
                <datalist id="pf-category-list">${categoryDatalist}</datalist>
              </div>
            </div>
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label for="pf-price" class="block text-sm font-medium text-slate-300">Price <span class="text-red-500">*</span></label>
                <input id="pf-price" name="price" type="number" min="0" step="0.01" required
                  class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value="${escapeHtml(product?.price ?? '')}">
              </div>
              <div>
                <label for="pf-stock" class="block text-sm font-medium text-slate-300">Stock <span class="text-red-500">*</span></label>
                <input id="pf-stock" name="stock" type="number" min="0" step="1" required
                  class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value="${escapeHtml(product?.stock ?? '')}">
              </div>
              <div>
                <label for="pf-threshold" class="block text-sm font-medium text-slate-300">Low-stock threshold <span class="text-red-500">*</span></label>
                <input id="pf-threshold" name="lowStockThreshold" type="number" min="0" step="1" required
                  class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  value="${escapeHtml(product?.lowStockThreshold ?? '')}">
              </div>
            </div>
            <p id="pf-error" class="hidden rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-400" role="alert"></p>
            <div class="flex justify-end gap-3 pt-2">
              <button type="button" data-form-cancel class="rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">Cancel</button>
              <button type="submit" class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-950">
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
// Inventory (Phase 4 / T4.4T4.6)
// ---------------------------------------------------------------------------

const INVENTORY_STATUS_FILTERS = ['All', 'In Stock', 'Low Stock', 'Out of Stock'];

function formatDelta(delta) {
  const n = Number(delta) || 0;
  const text = `${n > 0 ? '+' : ''}${n}`;
  const cls = n > 0 ? 'text-green-400' : n < 0 ? 'text-red-400' : 'text-slate-400';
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
      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800';
    return `<button type="button" data-status-filter="${escapeHtml(status)}" aria-pressed="${active}" class="rounded-full border px-3 py-1 text-sm font-medium ${classes}">${escapeHtml(status)}</button>`;
  }).join('');

  return `
    <div id="inventory-toolbar" class="flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-900 p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
      <div class="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
        <div class="flex-1 sm:max-w-xs">
          <label for="inventory-search" class="block text-sm font-medium text-slate-300">Search</label>
          <input
            id="inventory-search"
            type="search"
            placeholder="Search by name or SKU"
            value="${escapeHtml(filters.query ?? '')}"
            class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
        </div>
        <div>
          <span id="inventory-status-label" class="block text-sm font-medium text-slate-300">Status</span>
          <div class="mt-1 flex flex-wrap gap-2" role="group" aria-labelledby="inventory-status-label">
            ${chips}
          </div>
        </div>
      </div>
      <p class="text-sm text-slate-400" id="inventory-count">${escapeHtml(inventoryCountLabel(filteredCount, totalCount))}</p>
    </div>
  `;
}

function inventoryTableHtml(products) {
  if (products.length === 0) {
    return `
      <div class="mt-4 rounded-lg border border-dashed border-slate-700 bg-slate-900 p-10 text-center">
        <p class="text-sm font-medium text-slate-100">No products match your filters</p>
        <p class="mt-1 text-sm text-slate-400">Try a different search or status filter.</p>
        <button type="button" data-action="clear-inventory-filters" class="mt-4 rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">
          Clear filters
        </button>
      </div>
    `;
  }

  const rows = products
    .map((p) => {
      const status = getStockStatus(p);
      return `
        <tr class="transition-colors hover:bg-slate-800">
          <td class="whitespace-nowrap px-4 py-3 text-sm font-medium text-slate-100">${escapeHtml(p.name)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm font-mono text-slate-400">${escapeHtml(p.sku)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm font-semibold text-slate-100">${escapeHtml(String(p.stock))}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-slate-400">${escapeHtml(String(p.lowStockThreshold))}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm">${statusBadge(status)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-right text-sm">
            <button type="button" data-action="adjust-stock" data-id="${escapeHtml(p.id)}" class="rounded-md px-2 py-1 font-medium text-indigo-400 hover:bg-indigo-500/10 hover:text-indigo-300">Adjust</button>
            <button type="button" data-action="edit-threshold" data-id="${escapeHtml(p.id)}" class="ml-1 rounded-md px-2 py-1 font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-100">Threshold</button>
            <button type="button" data-action="stock-history" data-id="${escapeHtml(p.id)}" class="ml-1 rounded-md px-2 py-1 font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-100">History</button>
          </td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="mt-4 overflow-x-auto rounded-lg border border-slate-800 bg-slate-900 shadow-sm">
      <table class="min-w-full divide-y divide-slate-800">
        <thead class="bg-slate-800">
          <tr>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Name</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">SKU</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Stock</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Threshold</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Status</th>
            <th scope="col" class="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-400">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-800">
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
      <div class="rounded-lg border border-dashed border-slate-700 p-6 text-center">
        <p class="text-sm font-medium text-slate-100">No stock movements recorded</p>
        <p class="mt-1 text-sm text-slate-400">Adjustments and order-driven changes will appear here.</p>
      </div>
    `;
  }

  const rows = movements
    .map(
      (m) => `
      <tr class="transition-colors hover:bg-slate-800">
        <td class="whitespace-nowrap px-4 py-3 text-sm font-medium text-slate-100">
          ${escapeHtml(m.productName ?? '')}
          <span class="ml-1 font-mono text-xs font-normal text-slate-400">${escapeHtml(m.sku ?? '')}</span>
        </td>
        <td class="whitespace-nowrap px-4 py-3 text-sm">${formatDelta(m.delta)}</td>
        <td class="whitespace-nowrap px-4 py-3 text-sm text-slate-400"> ${escapeHtml(String(m.newStock))} </td>
        <td class="px-4 py-3 text-sm text-slate-400">${escapeHtml(m.reason ?? '')}</td>
        <td class="whitespace-nowrap px-4 py-3 text-sm text-slate-400">${escapeHtml(formatTimestamp(m.timestamp))}</td>
      </tr>`
    )
    .join('');

  return `
    <div class="overflow-x-auto rounded-lg border border-slate-800">
      <table class="min-w-full divide-y divide-slate-800">
        <thead class="bg-slate-800">
          <tr>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Product</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Delta</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Stock</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Reason</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Timestamp</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-800">
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}

/** Full Inventory view: toolbar + product table + movements panel. */
export function renderInventory(container, data) {
  if (!container) return;
  if ((data.totalCount ?? 0) === 0) {
    container.innerHTML = heroEmptyHtml({
      icon: 'products',
      title: 'No products to manage',
      message:
        'Products you add appear here with stock levels, thresholds, and adjustment controls.',
      actionLabel: 'Add your first product',
      action: 'cta-add-product',
    });
    return;
  }
  container.innerHTML = `
    ${inventoryToolbarHtml(data)}
    <div id="inventory-table">${inventoryTableHtml(data.products)}</div>
    <section class="mt-6 rounded-lg border border-slate-800 bg-slate-900 p-4 shadow-sm" aria-labelledby="movements-heading">
      <div class="flex items-baseline justify-between gap-3">
        <h2 id="movements-heading" class="text-sm font-semibold uppercase tracking-wider text-slate-400">Recent Stock Movements</h2>
        <p class="text-xs text-slate-400">Newest first</p>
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
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" data-modal-backdrop>
        <div class="w-full max-w-md rounded-lg bg-slate-900 p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="adjust-title">
          <div class="flex items-center justify-between">
            <h2 id="adjust-title" class="text-lg font-semibold">Adjust Stock</h2>
            <button type="button" data-form-cancel aria-label="Close" class="rounded-md p-1 text-slate-500 hover:text-slate-400">Close</button>
          </div>
          <p class="mt-1 text-sm text-slate-400">
            <span class="font-medium text-slate-100">${escapeHtml(product.name)}</span>
             SKU ${escapeHtml(product.sku)}
             Current stock: <span class="font-medium text-slate-100">${escapeHtml(String(product.stock))}</span>
          </p>
          <form id="adjust-form" class="mt-4 space-y-4" novalidate>
            <div class="grid grid-cols-2 gap-4">
              <div>
                <label for="as-direction" class="block text-sm font-medium text-slate-300">Direction</label>
                <select id="as-direction" class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
                  <option value="increase">Increase (+)</option>
                  <option value="decrease">Decrease (-)</option>
                </select>
              </div>
              <div>
                <label for="as-amount" class="block text-sm font-medium text-slate-300">Amount <span class="text-red-500">*</span></label>
                <input id="as-amount" type="number" min="0" step="1" inputmode="numeric" autocomplete="off"
                  class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
              </div>
            </div>
            <div>
              <label for="as-reason" class="block text-sm font-medium text-slate-300">Reason <span class="text-red-500">*</span></label>
              <input id="as-reason" type="text" required autocomplete="off" placeholder="e.g. Restock delivery, damaged units"
                class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
            </div>
            <div id="as-preview" class="rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-300" aria-live="polite">New stock:</div>
            <p id="as-error" class="hidden rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-400" role="alert"></p>
            <div class="flex justify-end gap-3 pt-2">
              <button type="button" data-form-cancel class="rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">Cancel</button>
              <button type="submit" id="as-submit" disabled class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-50">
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
        preview.textContent = 'New stock: ';
        preview.className = 'rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-300';
        submitBtn.disabled = true;
      } else if (newStock < 0) {
        preview.textContent = `New stock: ${newStock}  would go below 0 (not allowed)`;
        preview.className = 'rounded-md bg-red-500/10 px-3 py-2 text-sm font-medium text-red-400';
        submitBtn.disabled = true;
      } else {
        preview.textContent = `New stock: ${newStock}`;
        preview.className = 'rounded-md bg-green-500/10 px-3 py-2 text-sm font-medium text-green-400';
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
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" data-modal-backdrop>
        <div class="w-full max-w-sm rounded-lg bg-slate-900 p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="threshold-title">
          <div class="flex items-center justify-between">
            <h2 id="threshold-title" class="text-lg font-semibold">Low-Stock Threshold</h2>
            <button type="button" data-form-cancel aria-label="Close" class="rounded-md p-1 text-slate-500 hover:text-slate-400">Close</button>
          </div>
          <p class="mt-1 text-sm text-slate-400">
            <span class="font-medium text-slate-100">${escapeHtml(product.name)}</span>
             SKU ${escapeHtml(product.sku)}
             Current stock: <span class="font-medium text-slate-100">${escapeHtml(String(product.stock))}</span>
          </p>
          <form id="threshold-form" class="mt-4 space-y-4" novalidate>
            <div>
              <label for="th-value" class="block text-sm font-medium text-slate-300">Threshold <span class="text-red-500">*</span></label>
              <input id="th-value" type="number" min="0" step="1" inputmode="numeric" autocomplete="off"
                value="${escapeHtml(String(product.lowStockThreshold))}"
                class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
              <p class="mt-1 text-xs text-slate-400">Stock at or below this value (but above 0) is flagged Low Stock.</p>
            </div>
            <div id="th-preview" class="rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-300" aria-live="polite"></div>
            <p id="th-error" class="hidden rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-400" role="alert"></p>
            <div class="flex justify-end gap-3 pt-2">
              <button type="button" data-form-cancel class="rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">Cancel</button>
              <button type="submit" id="th-submit" class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-950">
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
        preview.textContent = 'Status:  (enter a whole number  0)';
        preview.className = 'rounded-md bg-red-500/10 px-3 py-2 text-sm font-medium text-red-400';
        submitBtn.disabled = true;
        return;
      }
      const status = getStockStatus({ stock: product.stock, lowStockThreshold: value });
      preview.textContent = `Status at current stock: ${status}`;
      preview.className = 'rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-300';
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
      ? `<div class="rounded-lg border border-dashed border-slate-700 p-6 text-center">
           <p class="text-sm font-medium text-slate-100">No stock movements recorded</p>
           <p class="mt-1 text-sm text-slate-400">Adjustments for this product will appear here.</p>
         </div>`
      : `<ul class="divide-y divide-slate-800">
          ${movements
            .map(
              (m) => `
            <li class="py-3">
              <div class="flex items-center justify-between gap-3 text-sm">
                <span class="text-slate-300">${formatDelta(m.delta)}</span>
                <span class="text-slate-400">${escapeHtml(String(m.previousStock))} - ${escapeHtml(String(m.newStock))}</span>
              </div>
              <p class="mt-1 text-sm text-slate-400">${escapeHtml(m.reason ?? '')}</p>
              <p class="mt-0.5 text-xs text-slate-400">${escapeHtml(formatTimestamp(m.timestamp))}</p>
            </li>`
            )
            .join('')}
        </ul>`;

  root.classList.remove('hidden');
  root.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" data-modal-backdrop>
      <div class="w-full max-w-md rounded-lg bg-slate-900 p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="history-title">
        <div class="flex items-center justify-between">
          <h2 id="history-title" class="text-lg font-semibold">Stock History</h2>
          <button type="button" data-form-cancel aria-label="Close" class="rounded-md p-1 text-slate-500 hover:text-slate-400">History</button>
        </div>
        <p class="mt-1 text-sm text-slate-400">
          <span class="font-medium text-slate-100">${escapeHtml(product.name)}</span>
           SKU ${escapeHtml(product.sku)}
        </p>
        <div class="mt-4 max-h-[60vh] overflow-y-auto">${body}</div>
        <div class="mt-6 flex justify-end">
          <button type="button" data-form-cancel class="rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">Close</button>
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

// ---------------------------------------------------------------------------
// Orders (Phase 5 / T5.6T5.8)
// ---------------------------------------------------------------------------

const ORDER_STATUS_FILTERS = ['All', 'Pending', 'Processing', 'Completed', 'Cancelled'];

function orderCountLabel(filteredCount, totalCount) {
  return filteredCount === totalCount
    ? `${totalCount} order${totalCount === 1 ? '' : 's'}`
    : `${filteredCount} of ${totalCount} orders`;
}

function ordersToolbarHtml({ filters, totalCount, filteredCount }) {
  const statusOptions = ORDER_STATUS_FILTERS.map((status) => {
    const selected = (filters.status || 'All') === status ? 'selected' : '';
    return `<option value="${escapeHtml(status)}" ${selected}>${escapeHtml(status)}</option>`;
  }).join('');

  return `
    <div id="orders-toolbar" class="flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-900 p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
      <div class="flex flex-1 flex-col gap-3 sm:flex-row sm:items-end">
        <div class="flex-1 sm:max-w-xs">
          <label for="order-search" class="block text-sm font-medium text-slate-300">Search</label>
          <input
            id="order-search"
            type="search"
            placeholder="Search by order ID or customer"
            value="${escapeHtml(filters.query ?? '')}"
            class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          >
        </div>
        <div class="sm:w-48">
          <label for="order-status" class="block text-sm font-medium text-slate-300">Status</label>
          <select id="order-status" class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
            ${statusOptions}
          </select>
        </div>
      </div>
      <p class="text-sm text-slate-400" id="order-count">${escapeHtml(orderCountLabel(filteredCount, totalCount))}</p>
    </div>
  `;
}

function orderTableHtml(orders, totalCount = orders.length) {
  if (orders.length === 0) {
    if (totalCount === 0) {
      return `
        <div class="mt-4 rounded-lg border border-dashed border-slate-700 bg-slate-900 p-10 text-center">
          <p class="text-sm font-medium text-slate-100">No orders yet</p>
          <p class="mt-1 text-sm text-slate-400">Create your first order to start tracking sales and stock deductions.</p>
          <button type="button" data-action="cta-create-order" class="mt-4 rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-900">
            Create your first order
          </button>
        </div>
      `;
    }
    return `
      <div class="mt-4 rounded-lg border border-dashed border-slate-700 bg-slate-900 p-10 text-center">
        <p class="text-sm font-medium text-slate-100">No orders match your filters</p>
        <p class="mt-1 text-sm text-slate-400">Try a different search or status.</p>
        <button type="button" data-action="clear-order-filters" class="mt-4 rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">
          Clear filters
        </button>
      </div>
    `;
  }

  const rows = orders
    .map((o) => {
      const canCancel = o.status === 'Pending' || o.status === 'Processing';
      const created = new Date(o.createdAt);
      const createdLabel = Number.isNaN(created.getTime())
        ? String(o.createdAt ?? '')
        : created.toLocaleDateString();
      return `
        <tr class="transition-colors hover:bg-slate-800">
          <td class="whitespace-nowrap px-4 py-3 text-sm font-mono font-medium text-slate-100">${escapeHtml(o.id)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-slate-100">${escapeHtml(o.customerName)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-slate-400">${o.items.length} item${o.items.length === 1 ? '' : 's'}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm font-medium text-slate-100">$${formatMoney(o.totalAmount)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm">${statusBadge(o.status)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-sm text-slate-400">${escapeHtml(createdLabel)}</td>
          <td class="whitespace-nowrap px-4 py-3 text-right text-sm">
            <button type="button" data-action="view-order" data-id="${escapeHtml(o.id)}" class="rounded-md px-2 py-1 font-medium text-indigo-400 hover:bg-indigo-500/10 hover:text-indigo-300">View</button>
            ${canCancel ? `<button type="button" data-action="cancel-order" data-id="${escapeHtml(o.id)}" class="ml-1 rounded-md px-2 py-1 font-medium text-red-400 hover:bg-red-500/10 hover:text-red-400">Cancel</button>` : ''}
          </td>
        </tr>
      `;
    })
    .join('');

  return `
    <div class="mt-4 overflow-x-auto rounded-lg border border-slate-800 bg-slate-900 shadow-sm">
      <table class="min-w-full divide-y divide-slate-800">
        <thead class="bg-slate-800">
          <tr>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Order</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Customer</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Items</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Total</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Status</th>
            <th scope="col" class="px-4 py-3 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Created</th>
            <th scope="col" class="px-4 py-3 text-right text-xs font-medium uppercase tracking-wider text-slate-400">Actions</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-slate-800">
          ${rows}
        </tbody>
      </table>
    </div>
  `;
}

/** Full Orders view: toolbar + table. */
export function renderOrders(container, data) {
  if (!container) return;
  if ((data.totalCount ?? 0) === 0) {
    container.innerHTML = heroEmptyHtml({
      icon: 'orders',
      title: 'No orders yet',
      message:
        'Create your first order to start tracking sales, stock deductions, and customer demand.',
      actionLabel: 'Create your first order',
      action: 'cta-create-order',
    });
    return;
  }
  container.innerHTML = `
    ${ordersToolbarHtml(data)}
    <div id="orders-table">${orderTableHtml(data.orders, data.totalCount)}</div>
  `;
}

/** Table-only refresh (keeps search focus). */
export function renderOrdersTable(orders, totalCount = orders.length) {
  return orderTableHtml(orders, totalCount);
}

/**
 * Create Order modal: customer name + dynamic line items (product select + qty),
 * live total, duplicate/out-of-stock options disabled, submit gated until valid (FR-030033).
 * onSubmit(values) must return { ok, error? }  service errors keep the form open.
 * @returns {Promise<boolean>}
 */
export function openOrderForm({ products = [], onSubmit } = {}) {
  return new Promise((resolve) => {
    const root = document.getElementById('modal-root');
    if (!root) {
      resolve(false);
      return;
    }

    root.classList.remove('hidden');
    root.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" data-modal-backdrop>
        <div class="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-lg bg-slate-900 p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="order-form-title">
          <div class="flex items-center justify-between">
            <h2 id="order-form-title" class="text-lg font-semibold">Create Order</h2>
            <button type="button" data-form-cancel aria-label="Close" class="rounded-md p-1 text-slate-500 hover:text-slate-400">Close</button>
          </div>
          <form id="order-form" class="mt-4 space-y-4" novalidate>
            <div>
              <label for="of-customer" class="block text-sm font-medium text-slate-300">Customer name <span class="text-red-500">*</span></label>
              <input id="of-customer" name="customerName" type="text" required autocomplete="off" placeholder="e.g. Jordan Lee"
                class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
            </div>

            <div>
              <div class="flex items-center justify-between">
                <span class="block text-sm font-medium text-slate-300">Line items <span class="text-red-500">*</span></span>
                <button type="button" id="of-add-item" class="rounded-md px-2 py-1 text-sm font-medium text-indigo-400 hover:bg-indigo-500/10 hover:text-indigo-300">+ Add item</button>
              </div>
              <div id="of-items" class="mt-2 space-y-3"></div>
            </div>

            <div class="flex items-center justify-between rounded-md bg-slate-800 px-3 py-2 text-sm">
              <span class="text-slate-400">Order total</span>
              <span id="of-total" class="font-semibold text-slate-100">$0.00</span>
            </div>

            <p id="of-error" class="hidden rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-400" role="alert"></p>

            <div class="flex justify-end gap-3 pt-2">
              <button type="button" data-form-cancel class="rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">Cancel</button>
              <button type="submit" id="of-submit" disabled class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-950 disabled:cursor-not-allowed disabled:opacity-50">
                Create Order
              </button>
            </div>
          </form>
        </div>
      </div>
    `;

    const form = root.querySelector('#order-form');
    const customerInput = root.querySelector('#of-customer');
    const itemsContainer = root.querySelector('#of-items');
    const totalEl = root.querySelector('#of-total');
    const submitBtn = root.querySelector('#of-submit');
    const errorEl = root.querySelector('#of-error');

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

    const getRows = () => [...itemsContainer.querySelectorAll('[data-item-row]')];

    function productOptionsHtml(selectedId, selectedIds) {
      const placeholder = `<option value="">Select a product</option>`;
      const options = products
        .map((p) => {
          const outOfStock = Number(p.stock) === 0;
          const usedElsewhere = selectedIds.has(p.id) && p.id !== selectedId;
          const disabled = outOfStock || usedElsewhere;
          const suffix = outOfStock ? '  out of stock' : `  ${p.stock} in stock`;
          const selected = p.id === selectedId ? 'selected' : '';
          return `<option value="${escapeHtml(p.id)}" ${selected} ${disabled ? 'disabled' : ''}>${escapeHtml(`${p.name} (${p.sku})${suffix}`)}</option>`;
        })
        .join('');
      return placeholder + options;
    }

    function refreshOptions() {
      const selects = itemsContainer.querySelectorAll('[data-item-product]');
      const selectedIds = new Set(
        [...selects].map((s) => s.value).filter(Boolean)
      );
      selects.forEach((sel) => {
        const current = sel.value;
        sel.innerHTML = productOptionsHtml(current, selectedIds);
      });
    }

    function updateAll() {
      const rows = getRows();
      let totalCents = 0;
      let itemsValid = rows.length > 0;

      for (const row of rows) {
        const select = row.querySelector('[data-item-product]');
        const qtyInput = row.querySelector('[data-item-qty]');
        const productId = select?.value ?? '';
        const quantity = Number(qtyInput?.value);
        if (!productId || !Number.isInteger(quantity) || quantity < 1) {
          itemsValid = false;
          continue;
        }
        const product = products.find((p) => p.id === productId);
        if (product) totalCents += quantity * Math.round(Number(product.price) * 100);
      }

      totalEl.textContent = `$${formatMoney(totalCents / 100)}`;

      const customerOk = customerInput.value.trim().length > 0;
      submitBtn.disabled = !(customerOk && itemsValid);

      // Keep at least one row: hide remove buttons when a single item remains.
      rows.forEach((row) => {
        row.querySelector('[data-item-remove]')?.classList.toggle('hidden', rows.length === 1);
      });
    }

    function addRow() {
      const row = document.createElement('div');
      row.setAttribute('data-item-row', '');
      row.className = 'flex items-end gap-2';
      row.innerHTML = `
        <div class="min-w-0 flex-1">
          <label class="block text-xs font-medium text-slate-300">Product</label>
          <select data-item-product class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"></select>
        </div>
        <div class="w-24">
          <label class="block text-xs font-medium text-slate-300">Qty</label>
          <input data-item-qty type="number" min="1" step="1" value="1" inputmode="numeric"
            class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
        </div>
        <button type="button" data-item-remove aria-label="Remove line item" class="mb-1 rounded-md p-1.5 text-slate-500 hover:text-slate-400">Remove</button>
      `;

      row.querySelector('[data-item-product]')?.addEventListener('change', () => {
        refreshOptions();
        updateAll();
      });
      row.querySelector('[data-item-qty]')?.addEventListener('input', updateAll);
      row.querySelector('[data-item-remove]')?.addEventListener('click', () => {
        if (getRows().length <= 1) return;
        row.remove();
        refreshOptions();
        updateAll();
      });

      itemsContainer.appendChild(row);
      refreshOptions();
      updateAll();
    }

    root.querySelector('#of-add-item')?.addEventListener('click', () => {
      addRow();
      itemsContainer.lastElementChild?.querySelector('[data-item-product]')?.focus();
    });

    customerInput?.addEventListener('input', updateAll);

    form?.addEventListener('submit', (e) => {
      e.preventDefault();

      const values = {
        customerName: customerInput.value,
        items: getRows().map((row) => ({
          productId: row.querySelector('[data-item-product]')?.value ?? '',
          quantity: Number(row.querySelector('[data-item-qty]')?.value),
        })),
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
      showError(result?.error || 'Unable to create order.');
    });

    addRow();
    customerInput?.focus();
  });
}

/**
 * Order detail modal: line items, totals, status controls (legal transitions only),
 * cancel button for Pending/Processing (FR-034, OR-06, OR-10).
 * - onStatusChange(status)  { ok, error? }; on ok the modal refreshes in place.
 * - onCancel is invoked after the modal closes (confirm flow lives in app.js).
 */
export function openOrderDetail({ order, onStatusChange, onCancel } = {}) {
  const root = document.getElementById('modal-root');
  if (!root || !order) return;

  const allowed = ALLOWED_TRANSITIONS[order.status] ?? [];
  const canCancel = order.status === 'Pending' || order.status === 'Processing';

  const itemRows = (order.items ?? [])
    .map((item) => {
      const lineTotal = item.quantity * item.unitPrice;
      return `
        <tr>
          <td class="px-4 py-3 text-sm text-slate-100">${escapeHtml(item.productName)}</td>
          <td class="px-4 py-3 text-sm text-slate-400">${escapeHtml(String(item.quantity))}</td>
          <td class="px-4 py-3 text-sm text-slate-400">$${formatMoney(item.unitPrice)}</td>
          <td class="px-4 py-3 text-sm font-medium text-slate-100">$${formatMoney(lineTotal)}</td>
        </tr>`;
    })
    .join('');

  const statusSection =
    allowed.length > 0
      ? `
        <form id="od-status-form" class="mt-4 flex flex-wrap items-end gap-3 rounded-md bg-slate-800 p-3">
          <div class="flex-1">
            <label for="od-status" class="block text-xs font-medium text-slate-300">Update status</label>
            <select id="od-status" class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500">
              ${allowed.map((s) => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
          <button type="submit" class="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 focus:ring-offset-slate-950">Apply</button>
        </form>`
      : order.status === 'Completed'
        ? `<p class="mt-4 rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-400">Completed orders are final  status cannot be changed.</p>`
        : `<p class="mt-4 rounded-md bg-slate-800 px-3 py-2 text-sm text-slate-400">Cancelled orders cannot be reactivated.${order.stockRestored ? ' Stock has been restored for this order.' : ''}</p>`;

  root.classList.remove('hidden');
  root.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" data-modal-backdrop>
        <div class="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg bg-slate-900 p-6 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="order-detail-title">
        <div class="flex items-center justify-between">
          <h2 id="order-detail-title" class="text-lg font-semibold">Order <span class="font-mono">${escapeHtml(order.id)}</span></h2>
          <button type="button" data-detail-close aria-label="Close" class="rounded-md p-1 text-slate-500 hover:text-slate-400">Close</button>
        </div>
        <p class="mt-1 text-sm text-slate-400">
          <span class="font-medium text-slate-100">${escapeHtml(order.customerName)}</span>
           Created ${escapeHtml(formatTimestamp(order.createdAt))}
        </p>
        <div class="mt-3">${statusBadge(order.status)}</div>

        <div class="mt-4 overflow-x-auto rounded-lg border border-slate-800">
          <table class="min-w-full divide-y divide-slate-800">
            <thead class="bg-slate-800">
              <tr>
                <th scope="col" class="px-4 py-2 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Product</th>
                <th scope="col" class="px-4 py-2 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Qty</th>
                <th scope="col" class="px-4 py-2 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Unit price</th>
                <th scope="col" class="px-4 py-2 text-left text-xs font-medium uppercase tracking-wider text-slate-400">Line total</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-800">${itemRows}</tbody>
          </table>
        </div>

        <div class="mt-3 flex items-center justify-between text-sm">
          <span class="text-slate-400">${order.items.length} line item${order.items.length === 1 ? '' : 's'}</span>
          <span class="font-semibold text-slate-100">Total: $${formatMoney(order.totalAmount)}</span>
        </div>

        <p id="od-error" class="mt-3 hidden rounded-md bg-red-500/10 px-3 py-2 text-sm text-red-400" role="alert"></p>

        ${statusSection}

        <div class="mt-6 flex justify-end gap-3">
          ${canCancel ? `<button type="button" id="od-cancel-order" class="rounded-md border border-red-500/40 bg-slate-900 px-4 py-2 text-sm font-medium text-red-400 hover:bg-red-500/10">Cancel Order</button>` : ''}
          <button type="button" data-detail-close class="rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">Close</button>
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

  root.querySelectorAll('[data-detail-close]').forEach((btn) => {
    btn.addEventListener('click', close);
  });
  root.querySelector('[data-modal-backdrop]')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) close();
  });

  const errorEl = root.querySelector('#od-error');
  const showError = (message) => {
    if (!errorEl) return;
    errorEl.textContent = String(message ?? '');
    errorEl.classList.remove('hidden');
  };

  root.querySelector('#od-status-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const nextStatus = root.querySelector('#od-status')?.value;
    const result = typeof onStatusChange === 'function' ? onStatusChange(nextStatus) : { ok: false };
    if (result && result.ok) {
      // Reopen with the mutated order so the badge/controls refresh in place.
      close();
      openOrderDetail({ order, onStatusChange, onCancel });
      return;
    }
    showError(result?.error || 'Unable to update status.');
  });

  root.querySelector('#od-cancel-order')?.addEventListener('click', () => {
    close();
    if (typeof onCancel === 'function') onCancel();
  });
}

// ---------------------------------------------------------------------------
// Activity Log (Phase 6 / T6.3)
// ---------------------------------------------------------------------------

/** Dot color by description prefix  explicit map, never interpolated (FR-077). */
const ACTIVITY_DOT = {
  Product: 'bg-indigo-400',
  Stock: 'bg-amber-400',
  Order: 'bg-green-400',
};

/**
 * Activity list rows, newest first (FR-051 / AR-03).
 * @param {object[]} activities already sorted newest-first
 * @param {{filtered?: boolean}} opts distinguishes "no data" from "no matches"
 */
export function activityListHtml(activities, { filtered = false } = {}) {
  if (activities.length === 0) {
    if (filtered) {
      return `
        <div class="rounded-lg border border-dashed border-slate-700 bg-slate-900 p-10 text-center">
          <p class="text-sm font-medium text-slate-100">No activities match your filter</p>
          <p class="mt-1 text-sm text-slate-400">Try a different search term.</p>
          <button type="button" data-action="clear-activity-filter" class="mt-4 rounded-md border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-300 hover:bg-slate-800">
            Clear filter
          </button>
        </div>
      `;
    }
    return `
      <div class="rounded-lg border border-dashed border-slate-700 bg-slate-900 p-10 text-center">
        <p class="text-sm font-medium text-slate-100">No activity yet</p>
        <p class="mt-1 text-sm text-slate-400">Actions you take across the app will appear here.</p>
      </div>
    `;
  }

  const rows = activities
    .map((a) => {
      const prefix = String(a.description ?? '').split(' ')[0];
      const dot = ACTIVITY_DOT[prefix] || 'bg-slate-600';
      const created = new Date(a.timestamp);
      const label = Number.isNaN(created.getTime())
        ? String(a.timestamp ?? '')
        : created.toLocaleString();
      return `
        <li class="flex items-start justify-between gap-4 px-4 py-3">
          <div class="flex min-w-0 items-start gap-3">
            <span class="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full ${dot}" aria-hidden="true"></span>
            <p class="text-sm text-slate-300">${escapeHtml(a.description ?? '')}</p>
          </div>
          <time class="flex-shrink-0 whitespace-nowrap text-xs text-slate-400" datetime="${escapeHtml(a.timestamp ?? '')}">${escapeHtml(label)}</time>
        </li>
      `;
    })
    .join('');

  return `
    <ul class="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-slate-900 shadow-sm">
      ${rows}
    </ul>
  `;
}

/** Full Activity view: search toolbar + list (T6.3 / FR-051). */
export function renderActivity(container, data) {
  if (!container) return;
  if ((data.totalCount ?? 0) === 0) {
    container.innerHTML = heroEmptyHtml({
      icon: 'activity',
      title: 'No activity yet',
      message:
        'Every product, stock, and order action you take will be logged here automatically.',
      actionLabel: 'Add your first product',
      action: 'cta-add-product',
    });
    return;
  }
  container.innerHTML = `
    <div id="activity-toolbar" class="flex flex-col gap-3 rounded-lg border border-slate-800 bg-slate-900 p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between">
      <div class="flex-1 sm:max-w-xs">
        <label for="activity-search" class="block text-sm font-medium text-slate-300">Search</label>
        <input
          id="activity-search"
          type="search"
          placeholder="Filter by description"
          value="${escapeHtml(data.filters?.query ?? '')}"
          class="mt-1 w-full rounded-md border border-slate-700 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
        >
      </div>
      <p class="text-sm text-slate-400" id="activity-count">${escapeHtml(activityCountLabel(data.filteredCount ?? 0, data.totalCount ?? 0))}</p>
    </div>
    <div id="activity-list" class="mt-4">${activityListHtml(data.activities, { filtered: (data.filteredCount ?? 0) !== (data.totalCount ?? 0) })}</div>
  `;
}

function activityCountLabel(filteredCount, totalCount) {
  return filteredCount === totalCount
    ? `${totalCount} activit${totalCount === 1 ? 'y' : 'ies'}`
    : `${filteredCount} of ${totalCount} activities`;
}

/** List-only refresh (keeps search focus). */
export function renderActivityList(activities, { filtered = false } = {}) {
  return activityListHtml(activities, { filtered });
}
