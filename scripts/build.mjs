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

function layout({ depth, title, description, canonical, jsonLd, body, current = '' }) {
  const prefix = depth ? '../'.repeat(depth) : './';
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
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${esc(title)}">
  <meta name="twitter:description" content="${esc(description)}">
  <link rel="icon" href="${prefix}assets/svg/pig-badge.svg" type="image/svg+xml">
  <link rel="stylesheet" href="${prefix}assets/css/pigpen.css">
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header">
    <a class="brand" href="${prefix}index.html"><img src="${prefix}assets/svg/pig-count.svg" alt=""> Pig Pen</a>
    <nav class="nav-links" aria-label="Barn navigation">
      <a href="${prefix}index.html"${current === 'home' ? ' aria-current="page"' : ''}>All tools</a>
      <a href="${prefix}index.html#catalog">Catalog</a>
      <a href="${prefix}index.html#about">About</a>
    </nav>
  </header>
  ${body}
  <footer class="site-footer">
    <img class="flourish" src="${prefix}assets/svg/ink-flourish.svg" alt="">
    <p>Pig Pen is a free, private text studio. Every tool runs in your browser with no accounts and no uploads.</p>
  </footer>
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
    'zalgo-text': `<label>Intensity <input name="intensity" type="number" min="1" max="8" value="2"></label>`,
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
    special.push(`<div class="panel"><h2>Pipeline steps</h2><div id="pipeline-palette" class="actions">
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
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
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
    <nav aria-label="Breadcrumb"><a href="../../index.html">Pig Pen</a> / ${esc(tool.name)}</nav>
    <article>
      <header class="hero tool-hero">
        <div>
          <p class="badge"><img src="../../assets/svg/pig-${esc(tool.category)}.svg" alt=""> ${esc(cat?.name || '')}</p>
          <h1>${esc(tool.name)}</h1>
          <p class="lede">${esc(tool.description)}</p>
        </div>
        <div class="hero-art"><img src="../../assets/svg/pig-hero.svg" alt="Ornate calligraphy pig with ink flourishes"></div>
      </header>
      <img class="flourish" src="../../assets/svg/ink-flourish.svg" alt="">
      <section class="quick-answer"><h2>Quick Answer</h2><p>${esc(tool.quick)}</p></section>
      <section class="how-to"><h2>How to use it</h2><ol>${tool.howTo.map(s => `<li>${esc(s)}</li>`).join('')}</ol></section>
      ${special.join('\n')}
      <section class="panel">
        <h2>Try it</h2>
        <div class="tool-options">${optionControls(tool)}</div>
        <div class="tool-layout">
          <label>Your text<textarea id="input" spellcheck="false">${esc(tool.sample || '')}</textarea></label>
          <label>Result<textarea id="output" readonly></textarea></label>
        </div>
        ${twoInputs ? `<label>${tool.slug === 'three-way-diff' ? 'Left / edited text' : 'Second text'}<textarea id="input-b"></textarea></label>` : ''}
        ${threeInputs ? `<label>Right / other edit<textarea id="input-c"></textarea></label>` : ''}
        <div class="actions">
          <button type="button" id="btn-sample" class="primary">Try a sample</button>
          <button type="button" id="btn-copy">Copy</button>
          <button type="button" id="btn-download">Download</button>
          <button type="button" id="btn-clear">Clear</button>
          ${extraButtons}
        </div>
        <p class="live-feedback" id="live-feedback" aria-live="polite">Ready when you are.</p>
        <div class="stats-grid" id="stats"></div>
        <div id="extra"></div>
      </section>
      <section class="faq"><h2>FAQ</h2>${tool.faqs.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}</section>
      <section class="related"><h2>Related tools</h2><ul>${related.map(t => `<li><a href="../${t.slug}/index.html">${esc(t.name)}</a></li>`).join('')}</ul></section>
    </article>
  </main>
  <script type="module" src="../../assets/js/tool.js"></script>`;

  return layout({
    depth: 2,
    title: tool.title,
    description: tool.description,
    canonical: `${SITE}/tools/${tool.slug}/`,
    jsonLd,
    body
  }).replace('<body>', `<body data-tool="${esc(tool.slug)}" data-sample="${esc(tool.sample || '').replace(/\n/g, '&#10;')}">`);
}

function homePage() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', name: 'Pig Pen', url: `${SITE}/`, description: 'A private, playful studio of browser text tools drawn in ink.' },
      { '@type': 'CollectionPage', name: 'Pig Pen tool catalog', url: `${SITE}/`, hasPart: TOOLS.map(t => ({ '@type': 'WebApplication', name: t.name, url: `${SITE}/tools/${t.slug}/` })) }
    ]
  };
  const featured = ['word-counter', 'json-formatter', 'pipeline-builder', 'unformatter']
    .map(slug => TOOLS.find(t => t.slug === slug))
    .filter(Boolean);
  const chapters = CATEGORIES.map(cat => {
    const cards = TOOLS.filter(t => t.category === cat.id).map(t => `
      <a class="tool-card" href="./tools/${t.slug}/index.html" data-category="${t.category}" data-search="${esc(`${t.name} ${t.description} ${t.category}`)}">
        <span class="badge"><img src="./assets/svg/pig-${cat.id}.svg" alt=""> ${esc(cat.name)}</span>
        <h2>${esc(t.name)}</h2>
        <p>${esc(t.quick)}</p>
      </a>`).join('');
    return `<section class="folio-chapter" data-category="${cat.id}">
      <header class="folio-head">
        <img src="./assets/svg/pig-${cat.id}.svg" alt="">
        <div><h2>${esc(cat.name)}</h2><p>${esc(cat.blurb)}</p></div>
      </header>
      <div class="catalog">${cards}</div>
    </section>`;
  }).join('');
  const body = `
  <main id="main">
    <section class="masthead">
      <img class="corner corner-tl" src="./assets/svg/corner-ornament.svg" alt="">
      <img class="corner corner-br" src="./assets/svg/corner-ornament.svg" alt="">
      <div>
        <p class="kicker">Ink folio · private text studio</p>
        <h1>Pig Pen</h1>
        <p class="lede">A quiet calligraphy desk for words. Count, clean, convert, and play with text in your browser — no accounts, no uploads, just paper, ink, and a pig drawn with a real pen.</p>
      </div>
      <div class="hero-art"><img src="./assets/svg/pig-hero.svg" alt="Ornate calligraphy pig blinking, wiggling its snout, and curling its tail"></div>
    </section>
    <img class="flourish" src="./assets/svg/ink-flourish.svg" alt="">
    <section class="quick-answer"><h2>Quick Answer</h2><p>Pig Pen is a free set of ${TOOLS.length} text tools that run entirely on your device. Search the catalog, open a tool, paste text, and copy the result.</p></section>
    <section class="featured-ribbon" aria-label="Featured tools">
      ${featured.map((t, i) => `<a class="feature-card${i === 0 ? ' lead' : ''}" href="./tools/${t.slug}/index.html"><span class="badge">${esc(CATEGORIES.find(c => c.id === t.category)?.name || '')}</span><h2>${esc(t.name)}</h2><p>${esc(t.quick)}</p></a>`).join('')}
    </section>
    <section class="search-bar" id="catalog">
      <div class="search-row">
        <label>Search tools <input id="tool-search" type="search" placeholder="Try “count”, “json”, or “redact”"></label>
        <label>Category
          <select id="tool-category">
            <option value="all">All categories</option>
            ${CATEGORIES.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="category-pills">
        <button class="pill" type="button" data-category="all" aria-pressed="true">All</button>
        ${CATEGORIES.map(c => `<button class="pill" type="button" data-category="${c.id}" aria-pressed="false">${esc(c.name)}</button>`).join('')}
      </div>
      <p id="visible-count" class="live-feedback">${TOOLS.length} tools ready</p>
    </section>
    <section class="folio" aria-label="Tool catalog">${chapters}</section>
    <section class="about-folio" id="about">
      <h2>Made for curious people</h2>
      <p>Pig Pen is a friendly ink desk for words. You can count a story, tidy a list, or turn a spreadsheet into JSON. Everything happens on your own computer or tablet. Nothing is uploaded, and you do not need an account.</p>
      <p>Younger readers can tap Try a sample, watch the answer appear, and copy it. Grown-up helpers get the same clear buttons, plus extra tools for patterns, files, and hiding private details.</p>
    </section>
  </main>
  <script src="./assets/js/home.js"></script>`;
  return layout({
    depth: 0,
    title: 'Pig Pen — Private ink-studio text tools in your browser',
    description: 'Pig Pen is a free, client-side collection of 72 text tools with a monochrome calligraphy pig theme. No backend, no uploads.',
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
