const KEY = 'pigpen-tools-menu';
const desktopQuery = window.matchMedia('(min-width: 1024px)');
const menu = document.getElementById('tools-menu');
const toggle = document.getElementById('menu-toggle');
const collapse = document.getElementById('menu-collapse');
const backdrop = document.getElementById('menu-backdrop');
const header = document.querySelector('.site-header');

function readPreference() {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function writePreference(value) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    /* ignore quota or private-mode failures */
  }
}

function setHeaderHeight() {
  const height = header ? Math.ceil(header.getBoundingClientRect().height) : 72;
  document.documentElement.style.setProperty('--header-h', `${height}px`);
}

function isDesktop() {
  return desktopQuery.matches;
}

function syncAria() {
  if (!toggle) return;
  if (isDesktop()) {
    const collapsed = document.body.classList.contains('menu-collapsed');
    toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
    toggle.setAttribute('aria-label', collapsed ? 'Show tools menu' : 'Hide tools menu');
    collapse?.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
  } else {
    const open = document.body.classList.contains('menu-open');
    toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    toggle.setAttribute('aria-label', open ? 'Close tools menu' : 'Open tools menu');
  }
}

function setDesktopCollapsed(collapsed) {
  document.body.classList.toggle('menu-collapsed', collapsed);
  document.body.classList.remove('menu-open');
  if (backdrop) backdrop.hidden = true;
  writePreference(collapsed ? 'collapsed' : 'open');
  syncAria();
}

function setDrawerOpen(open) {
  document.body.classList.toggle('menu-open', open);
  document.body.classList.remove('menu-collapsed');
  if (backdrop) backdrop.hidden = !open;
  document.body.classList.toggle('menu-lock', open);
  syncAria();
  if (open) menu?.querySelector('summary, a, button')?.focus();
}

function applyViewport() {
  setHeaderHeight();
  if (isDesktop()) {
    setDrawerOpen(false);
    setDesktopCollapsed(readPreference() === 'collapsed');
  } else {
    document.body.classList.remove('menu-collapsed');
    setDrawerOpen(false);
  }
}

toggle?.addEventListener('click', () => {
  if (isDesktop()) setDesktopCollapsed(!document.body.classList.contains('menu-collapsed'));
  else setDrawerOpen(!document.body.classList.contains('menu-open'));
});

collapse?.addEventListener('click', () => {
  if (isDesktop()) setDesktopCollapsed(true);
  else setDrawerOpen(false);
});

backdrop?.addEventListener('click', () => setDrawerOpen(false));

document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (!isDesktop() && document.body.classList.contains('menu-open')) {
    event.preventDefault();
    setDrawerOpen(false);
    toggle?.focus();
  }
});

desktopQuery.addEventListener('change', applyViewport);
window.addEventListener('resize', setHeaderHeight);
applyViewport();
