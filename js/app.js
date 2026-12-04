// app.js — Entry point: load state, bind DOM events, commit state, trigger render
// Phase 2: boot with loadState(), hold in-memory state, render Dashboard (T2.5).

import { loadState, saveState, STORAGE_KEY } from './storage.js';
import { computeMetrics } from './dashboard.js';
import { renderDashboard, showToast, escapeHtml } from './ui.js';

export const state = loadState();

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

  if (viewName === 'dashboard') {
    renderActiveDashboard();
  }
}

function renderActiveDashboard() {
  const container = document.getElementById('dashboard-content');
  if (!container) return;
  const metrics = computeMetrics(state);
  renderDashboard(container, metrics);
}

navLinks.forEach((link) => {
  link.addEventListener('click', () => {
    showView(link.getAttribute('data-view'));
  });
});

// Phase 2 boot: data is loaded; surface storage failures without crashing (FR-003).
export function commit() {
  const result = saveState(state);
  if (!result.ok) {
    showToast(result.error, 'error');
  }
  return result;
}

// Expose for console-level verification during manual testing (T2.6).
if (typeof window !== 'undefined') {
  window.__stockflow = { state, STORAGE_KEY, commit, saveState, loadState };
}

showView('dashboard');
