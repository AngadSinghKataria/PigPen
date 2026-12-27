const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const progress = document.querySelector('.scroll-ink');

function updateProgress() {
  if (!progress) return;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  const ratio = max > 0 ? Math.min(1, window.scrollY / max) : 0;
  progress.style.transform = `scaleX(${ratio})`;
}

function markReveals() {
  const nodes = Array.from(document.querySelectorAll('.reveal'));
  nodes.forEach((el, i) => {
    el.style.setProperty('--stagger', `${(i % 8) * 45}ms`);
  });
  return nodes;
}

function bindReveals() {
  const nodes = markReveals();
  if (reduceMotion || !('IntersectionObserver' in window)) {
    nodes.forEach(el => el.classList.add('is-in'));
    return;
  }
  document.documentElement.classList.add('motion-ready');
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    }
  }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
  nodes.forEach(el => io.observe(el));
  window.setTimeout(() => {
    nodes.forEach(el => el.classList.add('is-in'));
  }, 2800);
}

function bindRipples() {
  document.addEventListener('pointerdown', (event) => {
    const btn = event.target.closest('button, .pill');
    if (!btn || reduceMotion) return;
    const rect = btn.getBoundingClientRect();
    const ripple = document.createElement('span');
    ripple.className = 'ink-ripple';
    ripple.style.left = `${event.clientX - rect.left}px`;
    ripple.style.top = `${event.clientY - rect.top}px`;
    btn.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
  });
}

function bindTilt() {
  if (reduceMotion) return;
  document.querySelectorAll('.folio-tile').forEach((tile) => {
    tile.addEventListener('pointermove', (event) => {
      const rect = tile.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      tile.style.transform = `perspective(720px) rotateX(${(-y * 6).toFixed(2)}deg) rotateY(${(x * 8).toFixed(2)}deg) translate(-3px, -3px)`;
      tile.style.setProperty('--glint-x', `${((x + 0.5) * 100).toFixed(1)}%`);
      tile.style.setProperty('--glint-y', `${((y + 0.5) * 100).toFixed(1)}%`);
    });
    tile.addEventListener('pointerleave', () => {
      tile.style.transform = '';
    });
  });
}

window.PigPenMotion = {
  reduceMotion,
  restagger(cards) {
    let i = 0;
    for (const card of cards) {
      if (card.hidden) continue;
      card.classList.remove('is-in');
      card.style.setProperty('--stagger', `${(i % 8) * 40}ms`);
      i += 1;
      requestAnimationFrame(() => card.classList.add('is-in'));
    }
  },
  pop(el) {
    if (!el || reduceMotion) return;
    el.classList.remove('count-pop');
    void el.offsetWidth;
    el.classList.add('count-pop');
  }
};

bindReveals();
bindRipples();
bindTilt();
updateProgress();
window.addEventListener('scroll', updateProgress, { passive: true });
window.addEventListener('resize', updateProgress);
