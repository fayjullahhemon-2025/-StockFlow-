// app.js — Entry point: load state, bind DOM events, commit state, trigger render
// Phase 1 stub: wire view navigation only. Full orchestration arrives in Phase 2+.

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
}

navLinks.forEach((link) => {
  link.addEventListener('click', () => {
    showView(link.getAttribute('data-view'));
  });
});

showView('dashboard');
