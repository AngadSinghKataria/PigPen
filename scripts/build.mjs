import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, TOOLS } from './catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://angadsinghkataria.github.io/PigPen';

function esc(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function rel(fromDepth, target) {
  return (fromDepth ? '../'.repeat(fromDepth) : './') + target;
}

const CATEGORY_ART = {
  count: 'pig-quill.webp',
  style: 'pig-style.webp',
  clean: 'pig-barn.webp',
  extract: 'pig-detective.webp',
  convert: 'pig-convert.webp',
  format: 'pig-format.webp',
  generate: 'pig-machine.webp',
  power: 'pig-power.webp'
};

const CREDIT = 'Pig Pen is a free collection of private text utility tools from the Frolicking Piggy team. Every tool runs in your browser with no accounts and no uploads.';
const ORG = { '@type': 'Organization', name: 'Frolicking Piggy' };

function filigree(pos) {
  return `<svg class="filigree ${pos}" viewBox="0 0 42 42" aria-hidden="true"><path d="M3 22c7-16 15 12 24-1 5-7 9 3 12-1" fill="none" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/><path d="M8 6c1 9-6 12 5 18" fill="none" stroke="currentColor" stroke-width="1"/><circle cx="9" cy="9" r="1.35" fill="currentColor"/></svg>`;
}

function cropMarks() {
  return `<span class="crop-mark tl" aria-hidden="true"></span><span class="crop-mark tr" aria-hidden="true"></span><span class="crop-mark bl" aria-hidden="true"></span><span class="crop-mark br" aria-hidden="true"></span>${filigree('tl')}${filigree('tr')}${filigree('bl')}${filigree('br')}`;
}

function cabinetFlourish(pos) {
  return `<svg class="cabinet-flourish ${pos}" viewBox="0 0 120 120" aria-hidden="true"><path d="M10 78c8-34 30-18 46-42 10-14 24-8 34 4" fill="none" stroke="currentColor" stroke-width="2.35" stroke-linecap="round"/><path d="M16 22c4 22-12 30 10 46 14 10 10 24 2 34" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M34 12c16 6 10 22 28 26 14 3 22-12 38-6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M22 58c12-8 18 10 32 4 10-4 14 8 24 6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M48 86c8 10 20 8 28-2 6-8 16-4 22 4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/><circle cx="18" cy="18" r="2.8" fill="currentColor"/><circle cx="96" cy="34" r="2.2" fill="currentColor"/><circle cx="78" cy="98" r="2.4" fill="currentColor"/></svg>`;
}

function cabinetCartouche() {
  return `<svg class="cabinet-cartouche" viewBox="0 0 420 36" aria-hidden="true"><path d="M10 20c36-18 58 12 98-2 32-12 50 10 88-2 30-10 52 12 88-2 28-10 50 8 78 2" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/><path d="M168 10c12 12 28 12 42 0 12 12 28 12 42 0" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M196 26c8-8 20-8 28 0" fill="none" stroke="currentColor" stroke-width="1.6"/><circle cx="210" cy="20" r="3.1" fill="currentColor"/><circle cx="22" cy="20" r="2.2" fill="currentColor"/><circle cx="398" cy="19" r="2.2" fill="currentColor"/><path d="M40 12c8 6 8 12 0 18M380 12c-8 6-8 12 0 18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>`;
}

function artFor(category) {
  return CATEGORY_ART[category] || 'pig-hero.webp';
}

function toolArt(slug) {
  return `tools/${slug}.webp`;
}

function toolsMenu({ depth, currentSlug = '' }) {
  const current = TOOLS.find(tool => tool.slug === currentSlug);
  const groups = CATEGORIES.map(cat => {
    const tools = TOOLS.filter(tool => tool.category === cat.id);
    const open = current?.category === cat.id;
    const links = tools.map(tool => {
      const href = depth ? `../${tool.slug}/index.html` : `./tools/${tool.slug}/index.html`;
      const currentAttr = tool.slug === currentSlug ? ' aria-current="page"' : '';
      return `<a href="${href}"${currentAttr}>${esc(tool.name)}</a>`;
    }).join('');
    return `<details class="menu-group"${open ? ' open' : ''} data-category="${esc(cat.id)}"><summary><span class="menu-group-name">${esc(cat.name)}</span><span class="menu-count">${tools.length}</span><span class="menu-chevron" aria-hidden="true"></span></summary><div class="menu-tools">${links}</div></details>`;
  }).join('');
  return `<aside class="tools-menu" id="tools-menu" aria-label="Tools menu">
    <div class="tools-menu-head">
      <p class="tools-menu-title">All tools</p>
      <button type="button" class="menu-collapse" id="menu-collapse" aria-controls="tools-menu" aria-expanded="true" aria-label="Close tools menu">✕ Close</button>
    </div>
    <nav class="tools-menu-nav" aria-label="Tools by group">${groups}</nav>
  </aside>`;
}

function layout({ depth, title, description, canonical, jsonLd, body, current = '', toolSlug = '' }) {
  const prefix = depth ? '../'.repeat(depth) : './';
  const ogImage = `${SITE}/assets/art/og-card.png`;
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(title)}</title>
  <meta name="description" content="${esc(description)}">
  <link rel="canonical" href="${esc(canonical)}">
  <meta property="og:title" content="${esc(title)}">
  <meta property="og:description" content="${esc(description)}">
  <meta property="og:type" content="website">
  <meta property="og:url" content="${esc(canonical)}">
  <meta property="og:image" content="${esc(ogImage)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <meta name="twitter:image" content="${esc(ogImage)}">
  <link rel="icon" href="${prefix}assets/art/pig-seal.webp" type="image/webp">
  <link rel="stylesheet" href="${prefix}assets/css/pigpen.css">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
  <div class="scroll-ink" aria-hidden="true"></div>
  <a class="skip-link" href="#main">Skip to content</a>
  <div class="paper-grain" aria-hidden="true"></div>
  <header class="site-header">
    <button type="button" class="menu-toggle" id="menu-toggle" aria-controls="tools-menu" aria-expanded="true" aria-label="Hide tools menu">
      <span class="menu-toggle-bars" aria-hidden="true"></span>
      <span class="menu-toggle-label">Tools</span>
    </button>
    <a class="brand" href="${prefix}index.html"><img src="${prefix}assets/art/pig-seal.webp" alt=""><span class="brand-copy"><span class="brand-name">PIG PEN</span><span class="brand-credit">A project by the Frolicking Piggy team</span></span></a>
    <nav class="nav-links" aria-label="Studio navigation">
      <a href="${prefix}index.html#about">About</a>
      <span class="kbd" title="Press / to search">/</span>
    </nav>
  </header>
  <div class="menu-backdrop" id="menu-backdrop" hidden></div>
  <div class="page-shell">
    ${toolsMenu({ depth, currentSlug: toolSlug })}
    <div class="page-stage">
      ${body}
      <footer class="site-footer ink-colophon">
        <div class="colophon-inner">
          <img class="flourish ink-divider reveal" src="${prefix}assets/svg/ink-flourish.svg" alt="">
          <p class="colophon-kicker">Pig Pen</p>
          <p>${CREDIT}</p>
        </div>
      </footer>
    </div>
  </div>
  <script src="${prefix}assets/js/motion.js"></script>
  <script src="${prefix}assets/js/menu.js"></script>
  ${current === 'home' ? '<script src="./assets/js/home.js"></script>' : ''}
</body>
</html>
`;
}

function optionControls(tool) {
  const map = {
    'case-converter': `<label>Style <select name="mode"><option value="upper">UPPERCASE</option><option value="lower">lowercase</option><option value="title">Title Case</option><option value="sentence">Sentence case</option><option value="alternating">aLtErNaTiNg</option><option value="camel">camelCase</option><option value="snake">snake_case</option><option value="kebab">kebab-case</option></select></label>`,
    'reading-time': `<label>Words per minute <input name="wpm" type="number" value="225"></label>`,
    'speaking-time': `<label>Words per minute <input name="wpm" type="number" value="135"></label>`,
    'keyword-density': `<label>Phrase size <select name="ngram"><option value="1">1 word</option><option value="2">2 words</option><option value="3">3 words</option></select></label><label><input name="stopwords" type="checkbox" checked> Hide tiny helper words</label>`,
    'text-reverser': `<label>Reverse <select name="mode"><option value="chars">Letters</option><option value="words">Word order</option><option value="each-word">Each word</option><option value="lines">Line order</option></select></label>`,
    'strikethrough-text': `<label>Mark <select name="mode"><option value="single">Strike</option><option value="slash">Slash</option><option value="tilde">Tilde</option><option value="underline">Underline</option></select></label>`,
    'zalgo-text': `<label>Intensity <input name="intensity" type="range" min="1" max="8" value="2"></label>`,
    'whitespace-remover': `<label>Remove <select name="mode"><option value="all">All blanks</option><option value="spaces-only">Spaces</option><option value="tabs-only">Tabs</option><option value="newlines-only">Line breaks</option></select></label>`,
    'line-sorter': `<label>Sort <select name="mode"><option value="alpha">A to Z</option><option value="reverse-alpha">Z to A</option><option value="length-asc">Short to long</option><option value="length-desc">Long to short</option><option value="numeric-asc">Numbers low to high</option><option value="numeric-desc">Numbers high to low</option><option value="shuffle">Shuffle</option></select></label>`,
    'prefix-suffix': `<label>Prefix <input name="prefix" type="text" value="- "></label><label>Suffix <input name="suffix" type="text"></label>`,
    'add-line-numbers': `<label>Start at <input name="start" type="number" value="1"></label><label><input name="pad" type="checkbox"> Pad with zeros</label>`,
    'find-and-replace': `<label>Find <input name="find" type="text" value="pig"></label><label>Replace <input name="replace" type="text" value="piglet"></label><label><input name="regex" type="checkbox"> Use regex</label>`,
    'regex-tester': `<label>Pattern <input name="pattern" type="text" value="\\d+"></label><label>Flags <input name="flags" type="text" value="g"></label>`,
    'text-splitter': `<label>Mode <select name="mode"><option value="delimiter">Delimiter</option><option value="chars">Character count</option><option value="lines">Line count</option></select></label><label>Delimiter <input name="delimiter" type="text" value=","></label>`,
    'html-entities': `<label>Mode <select name="mode"><option value="encode">Encode</option><option value="decode">Decode</option></select></label>`,
    'url-encoder': `<label>Mode <select name="mode"><option value="encode">Encode</option><option value="decode">Decode</option></select></label>`,
    'base64': `<label>Mode <select name="mode"><option value="encode">Encode</option><option value="decode">Decode</option></select></label>`,
    'ascii-converter': `<label>From <select name="from"><option value="text">Text</option><option value="hex">Hex</option><option value="binary">Binary</option><option value="octal">Octal</option><option value="decimal">Decimal</option></select></label><label>To <select name="to"><option value="hex">Hex</option><option value="binary">Binary</option><option value="octal">Octal</option><option value="decimal">Decimal</option><option value="text">Text</option></select></label>`,
    'morse-code': `<label>Mode <select name="mode"><option value="encode">Text to Morse</option><option value="decode">Morse to text</option></select></label>`,
    'rot13-caesar': `<label>Shift <input name="shift" type="number" value="13"></label><label><input name="decrypt" type="checkbox"> Decode</label>`,
    'lorem-ipsum': `<label>Paragraphs <input name="paragraphs" type="number" value="3"></label><label><input name="barn" type="checkbox"> Barn Ipsum</label>`,
    'password-generator': `<label>Length <input name="length" type="number" value="16"></label><label>How many <input name="count" type="number" value="5"></label>`,
    'uuid-generator': `<label>How many <input name="count" type="number" value="5"></label>`,
    'diff-checker': `<label>Compare by <select name="mode"><option value="line">Lines</option><option value="word">Words</option><option value="char">Characters</option></select></label>`,
    'json-formatter': `<label>Mode <select name="mode"><option value="pretty">Pretty</option><option value="minify">Minify</option></select></label>`,
    'sql-formatter': `<label>Mode <select name="mode"><option value="pretty">Pretty</option><option value="minify">Minify</option></select></label>`,
    'xml-formatter': `<label>Mode <select name="mode"><option value="pretty">Pretty</option><option value="minify">Minify</option></select></label>`,
    'css-js-minifier': `<label>Language <select name="lang"><option value="css">CSS</option><option value="js">JavaScript</option></select></label><label>Mode <select name="mode"><option value="minify">Minify</option><option value="beautify">Beautify</option></select></label>`,
    'anagram-solver': `<label>Mode <select name="mode"><option value="unscramble">Unscramble</option><option value="check">Check two phrases</option><option value="groups">Find groups</option></select></label>`,
    'batch-processor': `<label>Add rule <select name="rule"><option value="trim">Trim spaces</option><option value="uppercase">UPPERCASE</option><option value="lowercase">lowercase</option><option value="remove-empty-lines">Remove empty lines</option><option value="dedupe-lines">Remove duplicate lines</option><option value="regex-replace">Regex replace</option></select></label>`,
    'pii-redactor': `<label><input name="names" type="checkbox"> Optional honorific names</label><label><input name="address" type="checkbox"> Optional street addresses</label><label>Custom regex <input name="custom" type="text"></label>`
  };
  return map[tool.slug] || '';
}

function toolPage(tool) {
  const related = (tool.related || []).map(slug => TOOLS.find(t => t.slug === slug)).filter(Boolean);
  const twoInputs = ['diff-checker', 'three-way-diff', 'anagram-solver'].includes(tool.slug);
  const threeInputs = tool.slug === 'three-way-diff';
  const extraButtons = [
    tool.slug === 'morse-code' ? '<button type="button" id="btn-morse">Play beeps</button>' : '',
    tool.slug === 'text-to-speech' ? '<button type="button" id="btn-speak" class="primary">Speak</button>' : '',
    tool.slug === 'speech-to-text' ? '<button type="button" id="btn-listen" class="primary">Listen</button>' : '',
    tool.slug === 'pipeline-builder' ? '<button type="button" id="btn-preset">Load preset</button><button type="button" id="btn-export-pipe">Export JSON</button><button type="button" id="btn-import-pipe">Import JSON</button>' : '',
    tool.slug === 'batch-processor' ? '<button type="button" id="btn-save-rules">Save rule</button><button type="button" id="btn-run-batch" class="primary">Run batch</button><button type="button" id="btn-zip">Download ZIP</button>' : '',
    tool.slug === 'lorem-ipsum' || tool.slug === 'password-generator' || tool.slug === 'uuid-generator' ? '' : ''
  ].join('');

  const special = [];
  if (tool.slug === 'pipeline-builder') {
    special.push(`<div class="workbench-special"><h2>Pipeline steps</h2><div id="pipeline-palette" class="actions">
      ${['trim','dedupe-lines','sort-lines','uppercase','lowercase','json-pretty','csv-to-json','base64-encode','strip-html','regex-replace'].map(op => `<button type="button" data-op="${op}">${op}</button>`).join('')}
    </div><div id="pipeline-canvas" class="pipeline-canvas" aria-label="Pipeline canvas"></div></div>`);
  }
  if (tool.slug === 'batch-processor') {
    special.push(`<div class="dropzone" id="dropzone"><p>Drop text files here, or choose files.</p><input id="file-input" type="file" multiple></div>`);
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebApplication',
        name: tool.name,
        url: `${SITE}/tools/${tool.slug}/`,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        description: tool.description,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
        author: ORG,
        publisher: ORG
      },
      {
        '@type': 'FAQPage',
        mainEntity: tool.faqs.map(f => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Pig Pen', item: `${SITE}/` },
          { '@type': 'ListItem', position: 2, name: tool.name, item: `${SITE}/tools/${tool.slug}/` }
        ]
      }
    ]
  };

  const cat = CATEGORIES.find(c => c.id === tool.category);
  const body = `
  <main id="main">
    <article>
      <header class="tool-mast reveal ink-band">
        <span class="mast-ornament tl" aria-hidden="true"></span>
        <span class="mast-ornament tr" aria-hidden="true"></span>
        <span class="mast-ornament bl" aria-hidden="true"></span>
        <span class="mast-ornament br" aria-hidden="true"></span>
        ${cropMarks()}
        <div>
          <p class="crumb ribbon"><a href="../../index.html">Pig Pen</a> / ${esc(cat?.name || '')} / ${esc(tool.name)}</p>
          <p class="badge ink-stamp">${esc(cat?.name || '')}</p>
          <div class="title-frame">
            <svg class="title-flourish left" viewBox="0 0 54 28" aria-hidden="true"><path d="M50 16c-10-12-18 10-28-2-6-8-12 4-18 1" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>
            <h1>${esc(tool.name)}</h1>
            <svg class="title-flourish right" viewBox="0 0 54 28" aria-hidden="true"><path d="M4 16c10-12 18 10 28-2 6-8 12 4 18 1" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>
          </div>
          <svg class="flourish-underline" viewBox="0 0 280 28" aria-hidden="true">
            <path class="flourish-draw" d="M6 18c28-16 48 10 78-2 26-10 42 8 70-1 24-8 40 9 68-2 18-7 36 6 52 1" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
          </svg>
          <p class="lede">${esc(tool.description)}</p>
        </div>
        <div class="tool-pig framed-pig">
          <img class="ink-art" src="../../assets/art/${toolArt(tool.slug)}" alt="Pig illustration for ${esc(tool.name)}">
          <svg class="ink-flourish" viewBox="0 0 220 48" aria-hidden="true">
            <path class="flourish-draw" d="M6 28c22-16 36 12 58-2 20-12 34 10 54-2 18-10 32 8 50-1 16-8 28 6 42 1" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
          </svg>
        </div>
      </header>
      <section class="workbench reveal press-frame">
        ${cropMarks()}
        <div class="workbench-toolbar press-head">
          <h2>Workbench</h2>
          <p>Paste, try a sample, and copy the result. Everything stays on this device.</p>
        </div>
        <div class="command-bar actions">
          <button type="button" id="btn-sample" class="primary"><span aria-hidden="true">✦</span> Try a sample</button>
          <button type="button" id="btn-copy"><span aria-hidden="true">⧉</span> Copy</button>
          <button type="button" id="btn-download"><span aria-hidden="true">↓</span> Download</button>
          <button type="button" id="btn-clear"><span aria-hidden="true">⌫</span> Clear</button>
          ${extraButtons}
        </div>
        ${special.join('\n')}
        <div class="tool-options">${optionControls(tool)}</div>
        <div class="tool-layout">
          <label class="paper-pane input-pane">
            <span class="plate-head">Input</span>
            <span class="pane-badge" id="input-badge">0 chars · 0 lines</span>
            <textarea id="input" spellcheck="false">${esc(tool.sample || '')}</textarea>
            <span class="plate-foot" id="input-ticker">Local input · 0 chars · 0 lines</span>
          </label>
          <label class="paper-pane output-pane">
            <span class="plate-head">Result</span>
            <button type="button" class="pane-copy" id="btn-copy-mini">Copy</button>
            <span class="pane-badge" id="output-badge">0 chars</span>
            <textarea id="output" readonly></textarea>
            <span class="plate-foot" id="output-ticker">Output · 0 chars</span>
          </label>
        </div>
        ${twoInputs ? `<label class="paper-pane">${tool.slug === 'three-way-diff' ? 'Left / edited text' : 'Second text'}<textarea id="input-b"></textarea></label>` : ''}
        ${threeInputs ? `<label class="paper-pane">Right / other edit<textarea id="input-c"></textarea></label>` : ''}
        <p class="live-feedback" id="live-feedback" aria-live="polite">Ready when you are.</p>
        <div class="stats-grid" id="stats"></div>
        <div class="charts-panel" id="charts" hidden></div>
        <div id="extra"></div>
      </section>
      <section class="guide-band reveal">
        <div>
          <section class="quick-answer">${cropMarks()}<p class="fleuron" aria-hidden="true">❦</p><h2>Quick Answer</h2><p>${esc(tool.quick)}</p></section>
          <section class="how-to framed-guide"><h2>How to use it</h2><ol>${tool.howTo.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>
        </div>
        <div>
          <section class="faq framed-guide"><h2>FAQ</h2>${tool.faqs.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</section>
          <section class="related framed-guide"><h2>Related tools</h2><div class="related-grid">${related.map(t => `<a class="related-card" href="../${t.slug}/index.html"><span class="card-medallion"><img src="../../assets/art/${toolArt(t.slug)}" alt="" loading="lazy" decoding="async"></span><span>${esc(t.name)}</span></a>`).join('')}</div></section>
        </div>
      </section>
    </article>
  </main>
  <script type="module" src="../../assets/js/tool.js"></script>`;

  return layout({
    depth: 2,
    title: tool.title,
    description: tool.description,
    canonical: `${SITE}/tools/${tool.slug}/`,
    jsonLd,
    body,
    toolSlug: tool.slug
  }).replace('<body>', `<body data-tool="${esc(tool.slug)}" data-sample="${esc(tool.sample || '').replace(/\n/g, '&#10;')}">`);
}

function homePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', name: 'Pig Pen', url: `${SITE}/`, description: 'Private text utility tools from the Frolicking Piggy team. Everything runs in your browser.', author: ORG, publisher: ORG },
      { '@type': 'CollectionPage', name: 'Pig Pen tool catalog', url: `${SITE}/`, hasPart: TOOLS.map(t => ({ '@type': 'WebApplication', name: t.name, url: `${SITE}/tools/${t.slug}/` })) },
      { '@type': 'Organization', name: 'Frolicking Piggy' }
    ]
  };
  const featured = ['word-counter', 'json-formatter', 'pipeline-builder', 'unformatter']
    .map(slug => TOOLS.find(t => t.slug === slug))
    .filter(Boolean);
  const chapters = CATEGORIES.map(cat => {
    const cards = TOOLS.filter(t => t.category === cat.id).map(t => `
      <a class="tool-card" href="./tools/${t.slug}/index.html" data-category="${t.category}" data-search="${esc(`${t.name} ${t.description} ${t.category}`)}">
        <span class="card-bracket tl" aria-hidden="true"></span>
        <span class="card-bracket tr" aria-hidden="true"></span>
        <span class="card-bracket bl" aria-hidden="true"></span>
        <span class="card-bracket br" aria-hidden="true"></span>
        <span class="card-medallion"><img class="card-pig" src="./assets/art/${toolArt(t.slug)}" alt="" loading="lazy" decoding="async"></span>
        <span class="badge">${esc(cat.name)}</span>
        <h2>${esc(t.name)}</h2>
        <p>${esc(t.quick)}</p>
        <span class="card-open">Open</span>
        <span class="card-nib" aria-hidden="true">✒</span>
      </a>`).join('');
    const count = TOOLS.filter(t => t.category === cat.id).length;
    return `<section class="folio-chapter cabinet-group" data-category="${cat.id}">
      ${cabinetFlourish('tl')}${cabinetFlourish('tr')}${cabinetFlourish('bl')}${cabinetFlourish('br')}
      ${cabinetCartouche()}
      <header class="cabinet-head">
        <img src="./assets/art/${artFor(cat.id)}" alt="Pig illustration for ${esc(cat.name)}">
        <h2>${esc(cat.name)}</h2>
        <span class="chapter-count" aria-label="${count} tools">${count}</span>
      </header>
      <div class="catalog">${cards}</div>
      ${cabinetCartouche()}
    </section>`;
  }).join('');
  const body = `
  <main id="main">
    <section class="hero-studio reveal press-sheet">
      ${cropMarks()}
      <div>
        <p class="kicker">Private text utility tools</p>
        <p class="stamp-row"><span class="ink-stamp">72 tools</span><span class="ink-stamp">No uploads</span><span class="ink-stamp">Runs offline</span></p>
        <div class="title-frame">
          <svg class="title-flourish left" viewBox="0 0 54 28" aria-hidden="true"><path d="M50 16c-10-12-18 10-28-2-6-8-12 4-18 1" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>
          <h1>Pig <em>Pen</em></h1>
          <svg class="title-flourish right" viewBox="0 0 54 28" aria-hidden="true"><path d="M4 16c10-12 18 10 28-2 6-8 12 4 18 1" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>
        </div>
        <svg class="flourish-underline" viewBox="0 0 280 28" aria-hidden="true">
          <path class="flourish-draw" d="M6 18c28-16 48 10 78-2 26-10 42 8 70-1 24-8 40 9 68-2 18-7 36 6 52 1" fill="none" stroke="#111" stroke-width="1.6" stroke-linecap="round"/>
          <circle class="ink-dot" cx="268" cy="16" r="2.2" fill="#111"/>
        </svg>
        <p class="lede">A quiet workspace for words. Count, clean, convert, and play with text right in your browser — no accounts, no uploads, just a simple desk for everyday writing.</p>
      </div>
      <div class="hero-pig">
        <img class="ink-art ink-float" src="./assets/art/pig-hero.webp" alt="Pig standing among ornamental flourishes">
        <svg class="ink-flourish" viewBox="0 0 420 80" aria-hidden="true">
          <path class="flourish-draw" d="M8 48c40-28 70 22 112-4 38-24 62 18 104-6 40-22 68 16 110-4 32-16 58 12 78 2" fill="none" stroke="#2b2b30" stroke-width="1.5" stroke-linecap="round"/>
          <circle class="ink-dot" cx="36" cy="52" r="2.4" fill="#2b2b30"/>
          <circle class="ink-dot" cx="392" cy="46" r="1.8" fill="#2b2b30"/>
        </svg>
      </div>
    </section>
    <section class="folio-showcase reveal" aria-label="Featured tools">
      ${featured.map((t, i) => `<a class="folio-tile reveal${i === 0 ? ' lead' : ''}" href="./tools/${t.slug}/index.html">
        <svg class="corner-mark" viewBox="0 0 32 32" aria-hidden="true"><path d="M4 16c6-10 12 8 18-2 3-5 6 2 8 0" fill="none" stroke="currentColor" stroke-width="1.3"/></svg>
        <div class="idx">${String(i + 1).padStart(2, '0')}</div>
        <h2>${esc(t.name)}</h2>
        <p>${esc(t.quick)}</p>
      </a>`).join('')}
    </section>
    <section class="tools-cabinet" id="catalog" aria-label="All tools">
      <div class="hero-search press-console">
        <label class="kicker" for="tool-search">Search the tools</label>
        <div class="search-ink">
          <input id="tool-search" type="search" placeholder="Search ${TOOLS.length} text tools..." autocomplete="off">
          <span class="search-ink-line" aria-hidden="true"></span>
        </div>
        <div class="category-pills" aria-label="Category filters">
          <button class="pill crest" type="button" data-category="all" aria-pressed="true"><span class="crest-mark" aria-hidden="true">✦</span> All</button>
          ${CATEGORIES.map(c => `<button class="pill crest" type="button" data-category="${c.id}" aria-pressed="false"><span class="crest-mark" aria-hidden="true">❦</span> ${esc(c.name)}</button>`).join('')}
        </div>
        <div class="search-meta">
          <p id="visible-count" class="live-feedback">${TOOLS.length} tools ready</p>
          <label>Category
            <select id="tool-category">
              <option value="all">All categories</option>
              ${CATEGORIES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
            </select>
          </label>
        </div>
      </div>
      <div class="cabinet-groups">${chapters}</div>
    </section>
    <section class="about-folio reveal ink-band" id="about">
      <h2>Made for curious people</h2>
      <p>Built by the Frolicking Piggy team. Pig Pen is a set of private text utility tools. You can count a story, tidy a list, or turn a spreadsheet into JSON. Everything happens on your own computer or tablet. Nothing is uploaded, and you do not need an account.</p>
      <p>Younger readers can tap Try a sample, watch the answer appear, and copy it. Grown-up helpers get the same clear buttons, plus extra tools for patterns, files, and hiding private details.</p>
    </section>
  </main>`;
  return layout({
    depth: 0,
    title: 'Pig Pen — Private text utility tools in your browser',
    description: 'Pig Pen is a free collection of 72 private text utility tools from the Frolicking Piggy team. Everything runs in your browser. No backend, no uploads.',
    canonical: `${SITE}/`,
    jsonLd,
    current: 'home',
    body
  });
}

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
}

write(path.join(root, 'index.html'), homePage());
for (const tool of TOOLS) {
  write(path.join(root, 'tools', tool.slug, 'index.html'), toolPage(tool));
}
write(path.join(root, '.nojekyll'), '');
write(path.join(root, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
write(path.join(root, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${SITE}/</loc></url>\n${TOOLS.map(t => `  <url><loc>${SITE}/tools/${t.slug}/</loc></url>`).join('\n')}\n</urlset>\n`);
console.log(`Built homepage + ${TOOLS.length} tool pages.`);
