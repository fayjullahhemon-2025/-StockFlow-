// ui.js — Pure DOM rendering functions, XSS escaping, toasts, confirm modals
// Phase 2: minimal Dashboard KPI render (T2.5). Full view renderers in later phases.

export function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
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

function formatMoney(amount) {
  return Number(amount || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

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
              <span class="whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium bg-slate-100 text-slate-800">${escapeHtml(order.status)}</span>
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
