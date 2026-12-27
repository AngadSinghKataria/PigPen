const search = document.getElementById('tool-search');
const category = document.getElementById('tool-category');
const cards = Array.from(document.querySelectorAll('.tool-card'));
const pills = Array.from(document.querySelectorAll('.pill[data-category]'));
const countEl = document.getElementById('visible-count');

function applyFilters() {
  const q = (search?.value || '').trim().toLowerCase();
  const cat = category?.value || 'all';
  let shown = 0;
  for (const card of cards) {
    const hay = (card.dataset.search || '').toLowerCase();
    const matchQ = !q || hay.includes(q);
    const matchC = cat === 'all' || card.dataset.category === cat;
    const on = matchQ && matchC;
    card.hidden = !on;
    if (on) shown++;
  }
  if (countEl) countEl.textContent = `${shown} tool${shown === 1 ? '' : 's'} ready`;
  pills.forEach(p => p.setAttribute('aria-pressed', p.dataset.category === cat ? 'true' : 'false'));
}

search?.addEventListener('input', applyFilters);
category?.addEventListener('change', applyFilters);
pills.forEach(p => p.addEventListener('click', () => {
  if (category) category.value = p.dataset.category;
  applyFilters();
}));
applyFilters();
