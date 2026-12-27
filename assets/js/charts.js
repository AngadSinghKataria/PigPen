// Pig Pen — zero-dependency monochrome SVG charts

const NS = 'http://www.w3.org/2000/svg';
const INK = ['#0b0b0c', '#2b2b30', '#595962', '#9a9aa4', '#c8c6be', '#dcd9d0'];

function svgEl(name, attrs = {}) {
  const el = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  return el;
}

function htmlEl(name, className, text) {
  const el = document.createElement(name);
  if (className) el.className = className;
  if (text != null) el.textContent = text;
  return el;
}

function clear(node) {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function maxOf(items) {
  return Math.max(1, ...items.map(i => Number(i.value) || 0));
}

function panel(title, caption) {
  const wrap = htmlEl('figure', 'ink-chart');
  wrap.append(htmlEl('figcaption', 'ink-chart-title', title));
  if (caption) wrap.append(htmlEl('p', 'ink-chart-caption', caption));
  return wrap;
}

function emptyNote(text) {
  return htmlEl('p', 'ink-chart-empty', text);
}

export function barChart(title, items, { caption = '', unit = '' } = {}) {
  const wrap = panel(title, caption);
  if (!items.length) {
    wrap.append(emptyNote('Add text to draw this chart.'));
    return wrap;
  }
  const max = maxOf(items);
  const width = Math.max(220, items.length * 46);
  const svg = svgEl('svg', { viewBox: `0 0 ${width} 150`, role: 'img', 'aria-label': title });
  svg.append(svgEl('line', { x1: 8, y1: 112, x2: width - 8, y2: 112, stroke: '#111', 'stroke-width': 1.2, class: 'ink-axis' }));
  svg.append(svgEl('line', { x1: 8, y1: 16, x2: 8, y2: 112, stroke: '#111', 'stroke-width': 1.2, class: 'ink-axis' }));
  items.forEach((item, i) => {
    const h = Math.round((Number(item.value) || 0) / max * 96);
    const x = 16 + i * 46;
    const y = 112 - h;
    const rect = svgEl('rect', {
      x, y, width: 28, height: Math.max(h, item.value ? 2 : 0),
      fill: INK[i % 3], class: 'ink-bar'
    });
    svg.append(rect);
    const label = svgEl('text', { x: x + 14, y: 128, 'text-anchor': 'middle', class: 'ink-chart-tick' });
    label.textContent = item.label;
    const value = svgEl('text', { x: x + 14, y: Math.max(12, y - 6), 'text-anchor': 'middle', class: 'ink-chart-value' });
    value.textContent = `${item.value}${unit}`;
    svg.append(label, value);
  });
  wrap.append(svg);
  return wrap;
}

export function hBarChart(title, items, { caption = '', unit = '' } = {}) {
  const wrap = panel(title, caption);
  if (!items.length) {
    wrap.append(emptyNote('Add text to draw this chart.'));
    return wrap;
  }
  const max = maxOf(items);
  const list = htmlEl('div', 'ink-hbars');
  items.forEach((item, i) => {
    const row = htmlEl('div', 'ink-hbar');
    const name = htmlEl('span', 'ink-hbar-label', item.label);
    const track = htmlEl('span', 'ink-hbar-track');
    const fill = htmlEl('span', 'ink-hbar-fill');
    fill.style.width = `${Math.max(2, (Number(item.value) || 0) / max * 100)}%`;
    fill.style.background = INK[i % 3];
    track.append(fill);
    const val = htmlEl('span', 'ink-hbar-value', `${item.display ?? item.value}${unit}`);
    row.append(name, track, val);
    list.append(row);
  });
  wrap.append(list);
  return wrap;
}

export function donutChart(title, items, { caption = '', center = '' } = {}) {
  const wrap = panel(title, caption);
  const total = items.reduce((s, i) => s + (Number(i.value) || 0), 0);
  if (!total) {
    wrap.append(emptyNote('Add text to draw this chart.'));
    return wrap;
  }
  const svg = svgEl('svg', { viewBox: '0 0 160 160', role: 'img', 'aria-label': title, class: 'ink-donut' });
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;
  items.forEach((item, i) => {
    const frac = (Number(item.value) || 0) / total;
    const dash = frac * c;
    const circle = svgEl('circle', {
      cx: 80, cy: 80, r,
      fill: 'none',
      stroke: INK[i % INK.length],
      'stroke-width': 16,
      'stroke-dasharray': `${dash} ${c - dash}`,
      'stroke-dashoffset': String(-offset),
      transform: 'rotate(-90 80 80)',
      class: 'ink-donut-slice'
    });
    svg.append(circle);
    offset += dash;
  });
  const mid = svgEl('text', { x: 80, y: 84, 'text-anchor': 'middle', class: 'ink-donut-center' });
  mid.textContent = center || String(total);
  svg.append(mid);
  wrap.append(svg);
  const legend = htmlEl('ul', 'ink-legend');
  items.forEach((item, i) => {
    const li = htmlEl('li');
    const swatch = htmlEl('span', 'ink-swatch');
    swatch.style.background = INK[i % INK.length];
    li.append(swatch, document.createTextNode(`${item.label}: ${item.value}`));
    legend.append(li);
  });
  wrap.append(legend);
  return wrap;
}

export function stackedBar(title, items, { caption = '' } = {}) {
  const wrap = panel(title, caption);
  const total = items.reduce((s, i) => s + (Number(i.value) || 0), 0);
  if (!total) {
    wrap.append(emptyNote('Add text to draw this chart.'));
    return wrap;
  }
  const bar = htmlEl('div', 'ink-stack');
  bar.setAttribute('role', 'img');
  bar.setAttribute('aria-label', title);
  items.forEach((item, i) => {
    const seg = htmlEl('span', 'ink-stack-seg');
    seg.style.width = `${(Number(item.value) || 0) / total * 100}%`;
    seg.style.background = INK[i % INK.length];
    seg.title = `${item.label}: ${item.value}`;
    bar.append(seg);
  });
  wrap.append(bar);
  const legend = htmlEl('ul', 'ink-legend');
  items.forEach((item, i) => {
    const li = htmlEl('li');
    const swatch = htmlEl('span', 'ink-swatch');
    swatch.style.background = INK[i % INK.length];
    li.append(swatch, document.createTextNode(`${item.label}: ${item.value}`));
    legend.append(li);
  });
  wrap.append(legend);
  return wrap;
}

export function gaugeChart(title, value, { min = 0, max = 100, caption = '', suffix = '' } = {}) {
  const wrap = panel(title, caption);
  const clamped = Math.max(min, Math.min(max, Number(value) || 0));
  const ratio = (clamped - min) / (max - min || 1);
  const svg = svgEl('svg', { viewBox: '0 0 220 140', role: 'img', 'aria-label': title, class: 'ink-gauge' });
  const arc = (start, end, color, width) => {
    const a0 = Math.PI * (1 - start);
    const a1 = Math.PI * (1 - end);
    const x0 = 110 + Math.cos(a0) * 78;
    const y0 = 110 - Math.sin(a0) * 78;
    const x1 = 110 + Math.cos(a1) * 78;
    const y1 = 110 - Math.sin(a1) * 78;
    return svgEl('path', {
      d: `M ${x0} ${y0} A 78 78 0 0 1 ${x1} ${y1}`,
      fill: 'none', stroke: color, 'stroke-width': width, 'stroke-linecap': 'round'
    });
  };
  svg.append(arc(0, 1, '#dcd9d0', 14));
  svg.append(arc(0, Math.max(0.01, ratio), '#0b0b0c', 14));
  const angle = Math.PI * (1 - ratio);
  const nx = 110 + Math.cos(angle) * 62;
  const ny = 110 - Math.sin(angle) * 62;
  svg.append(svgEl('line', { x1: 110, y1: 110, x2: nx, y2: ny, stroke: '#0b0b0c', 'stroke-width': 2.4, class: 'ink-needle' }));
  svg.append(svgEl('circle', { cx: 110, cy: 110, r: 5, fill: '#0b0b0c' }));
  const label = svgEl('text', { x: 110, y: 132, 'text-anchor': 'middle', class: 'ink-chart-value' });
  label.textContent = `${clamped}${suffix}`;
  svg.append(label);
  wrap.append(svg);
  return wrap;
}

export function sparkline(title, values, { caption = '' } = {}) {
  const wrap = panel(title, caption);
  if (!values.length) {
    wrap.append(emptyNote('Add numbers to draw this sparkline.'));
    return wrap;
  }
  const nums = values.map(Number).filter(n => Number.isFinite(n));
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = max - min || 1;
  const w = 280;
  const h = 72;
  const pts = nums.map((n, i) => {
    const x = nums.length === 1 ? w / 2 : (i / (nums.length - 1)) * (w - 12) + 6;
    const y = h - 8 - ((n - min) / span) * (h - 16);
    return `${x},${y}`;
  }).join(' ');
  const svg = svgEl('svg', { viewBox: `0 0 ${w} ${h}`, role: 'img', 'aria-label': title, class: 'ink-spark' });
  svg.append(svgEl('line', { x1: 4, y1: h - 6, x2: w - 4, y2: h - 6, stroke: '#111', 'stroke-width': 1.1, class: 'ink-axis' }));
  svg.append(svgEl('polyline', { points: pts, fill: 'none', stroke: '#0b0b0c', 'stroke-width': 2, class: 'ink-spark-line' }));
  wrap.append(svg);
  return wrap;
}

export function renderChartPanel(host, charts) {
  if (!host) return;
  clear(host);
  if (!charts || !charts.length) {
    host.hidden = true;
    return;
  }
  host.hidden = false;
  charts.forEach(chart => host.append(chart));
}
