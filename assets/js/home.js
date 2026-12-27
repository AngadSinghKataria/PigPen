const search = document.getElementById('tool-search');
const category = document.getElementById('tool-category');
const cards = Array.from(document.querySelectorAll('.tool-card'));
const chapters = Array.from(document.querySelectorAll('.folio-chapter'));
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
  for (const chapter of chapters) {
    const any = Array.from(chapter.querySelectorAll('.tool-card')).some(card => !card.hidden);
    chapter.hidden = !any;
  }
  if (countEl) {
    countEl.textContent = `${shown} tool${shown === 1 ? '' : 's'} ready`;
    window.PigPenMotion?.pop(countEl);
  }
  pills.forEach(p => p.setAttribute('aria-pressed', p.dataset.category === cat ? 'true' : 'false'));
  window.PigPenMotion?.restagger(cards);
}

search?.addEventListener('input', applyFilters);
category?.addEventListener('change', applyFilters);
pills.forEach(p => p.addEventListener('click', () => {
  if (category) category.value = p.dataset.category;
  applyFilters();
}));
document.addEventListener('keydown', (event) => {
  if (event.key !== '/' || event.metaKey || event.ctrlKey || event.altKey) return;
  const tag = (event.target && event.target.tagName) || '';
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (!search) return;
  event.preventDefault();
  search.focus();
});
applyFilters();
