import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOLS, CATEGORIES } from '../scripts/catalog.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

function exists(rel) {
  return fs.existsSync(path.join(root, rel));
}

test('generated site files exist', () => {
  assert.equal(exists('index.html'), true);
  assert.equal(exists('.nojekyll'), true);
  assert.equal(exists('robots.txt'), true);
  assert.equal(exists('sitemap.xml'), true);
  assert.equal(exists('assets/css/pigpen.css'), true);
  assert.equal(exists('assets/js/motion.js'), true);
  for (const art of ['pig-hero.webp', 'pig-quill.webp', 'pig-barn.webp', 'pig-detective.webp', 'pig-machine.webp', 'pig-style.webp', 'pig-convert.webp', 'pig-format.webp', 'pig-power.webp', 'pig-seal.webp', 'og-card.png']) {
    assert.equal(exists(`assets/art/${art}`), true, art);
  }
  for (const font of ['grenze-gotisch-600.woff2', 'grenze-gotisch-700.woff2', 'almendra-400.woff2', 'almendra-700.woff2', 'lora-400.woff2', 'lora-500.woff2', 'lora-600.woff2', 'OFL.txt']) {
    assert.equal(exists(`assets/fonts/${font}`), true, font);
  }
  assert.equal(exists('assets/js/charts.js'), true);
});

test('each tool page has unique SEO, JSON-LD, and catalog listing', () => {
  const home = read('index.html');
  const sitemap = read('sitemap.xml');
  const titles = new Set();
  const descriptions = new Set();

  for (const tool of TOOLS) {
    const rel = `tools/${tool.slug}/index.html`;
    assert.equal(exists(rel), true, rel);
    const html = read(rel);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const desc = html.match(/<meta name="description" content="([^"]+)">/)?.[1];
    assert.ok(title, `title missing for ${tool.slug}`);
    assert.ok(desc, `description missing for ${tool.slug}`);
    assert.equal(titles.has(title), false, `duplicate title ${title}`);
    titles.add(title);
    descriptions.add(desc);
    assert.match(html, /application\/ld\+json/);
    assert.match(html, /"WebApplication"/);
    assert.match(html, /"FAQPage"/);
    assert.match(html, /"BreadcrumbList"/);
    assert.match(html, /<main/);
    assert.match(html, /Quick Answer/);
    assert.match(html, /Try a sample/);
    assert.match(html, /class="workbench/);
    assert.ok(html.indexOf('class="workbench') < html.indexOf('Quick Answer'), `${tool.slug} workbench should appear before Quick Answer`);
    assert.match(html, new RegExp(`How do I use ${tool.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\?`));
    assert.equal(html.includes('It helps you work with text right in your browser. Nothing is uploaded to a server.'), false);
    assert.equal(html.includes('Paste or type your text.'), false);
    assert.equal(home.includes(`./tools/${tool.slug}/index.html`), true);
    assert.equal(sitemap.includes(`/tools/${tool.slug}/`), true);

    const hrefs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map(m => m[1]);
    for (const href of hrefs) {
      if (/^(https?:|mailto:|#|data:)/.test(href)) continue;
      const clean = href.split('#')[0].split('?')[0];
      if (!clean) continue;
      const resolved = path.normalize(path.join(root, 'tools', tool.slug, clean));
      assert.equal(fs.existsSync(resolved), true, `${tool.slug} broken link ${href}`);
    }
  }

  const homeTitle = home.match(/<title>([^<]+)<\/title>/)[1];
  assert.equal(titles.has(homeTitle), false);
  assert.match(home, /"WebSite"/);
  assert.match(home, /"CollectionPage"/);
  assert.equal(home.includes('Why some advanced ideas are not here'), false);
  assert.match(read('assets/css/pigpen.css'), /\[hidden\] \{ display: none !important; \}/);
  assert.match(read('assets/css/pigpen.css'), /mix-blend-mode: multiply/);
  assert.match(read('assets/css/pigpen.css'), /prefers-reduced-motion: reduce/);
  assert.match(home, /assets\/art\/pig-hero\.webp/);
  assert.match(home, /assets\/js\/motion\.js/);
  assert.match(home, /og:image/);
  assert.match(home, /Frolicking Piggy/);
  assert.match(home, /"Frolicking Piggy"/);
  assert.match(home, /paper-grain/);
  assert.match(home, /press-sheet/);
  assert.match(home, /chapter-count/);
  assert.match(home, /ink-colophon/);
  assert.equal(home.includes('colophon-strip'), false);
  assert.equal(home.includes('Broadsheet No. 72'), false);
  assert.match(home, /class="brand-credit">A project by the Frolicking Piggy team</);
  assert.equal(home.includes('studio-credit'), false);
  assert.equal(home.includes('From the Frolicking Piggy team'), false);
  for (const tool of TOOLS) {
    const html = read(`tools/${tool.slug}/index.html`);
    assert.match(html, /class="brand-credit">A project by the Frolicking Piggy team</, `${tool.slug} missing navbar credit`);
    assert.match(html, /Frolicking Piggy team/, `${tool.slug} missing footer credit`);
  }
  assert.equal(read('tools/word-counter/index.html').includes('colophon-strip'), false);
  assert.match(read('assets/css/pigpen.css'), /feTurbulence/);
  assert.match(read('assets/css/pigpen.css'), /\.framed-pig \{[\s\S]*width: 180px;/);
  assert.match(read('assets/css/pigpen.css'), /\.tool-pig, \.framed-pig \{ width: 148px;/);
  assert.match(read('tools/word-counter/index.html'), /press-frame/);
  assert.match(read('tools/word-counter/index.html'), /plate-head/);
});

function visibleCopy(html) {
  const attrs = [...html.matchAll(/\b(?:alt|aria-label|placeholder|title|content|data-sample)="([^"]*)"/gi)].map(m => m[1]);
  const jsonLd = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1] || '';
  const text = html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');
  return `${text} ${attrs.join(' ')} ${jsonLd}`;
}

test('built pages never mention calligraphy or ink in copy, titles, or labels', () => {
  const pages = ['index.html', ...TOOLS.map(tool => `tools/${tool.slug}/index.html`)];
  for (const rel of pages) {
    const html = read(rel);
    const copy = visibleCopy(html);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1] || '';
    assert.equal(/calligraph/i.test(html), false, `${rel} still mentions calligraphy`);
    assert.equal(/\bink\b/i.test(copy), false, `${rel} still mentions ink in visible copy or metadata`);
    assert.equal(/\bink\b/i.test(title), false, `${rel} title still mentions ink`);
    assert.equal(/ink studio/i.test(copy), false, `${rel} still mentions ink studio`);
    assert.equal(html.includes('Power Ink Tools'), false, `${rel} still uses Power Ink Tools`);
  }
  const home = read('index.html');
  assert.match(home, /Private text utility tools/);
  assert.match(home, /<title>Pig Pen — Private text utility tools in your browser<\/title>/);
  assert.match(home, /Power Text Tools/);
  assert.equal(/\bink\b/i.test(read('README.md')), false);
  assert.equal(/calligraph/i.test(read('README.md')), false);
});

test('every tool and category uses a unique existing illustration', () => {
  const home = read('index.html');
  const toolImages = new Set();
  for (const tool of TOOLS) {
    const html = read(`tools/${tool.slug}/index.html`);
    const src = html.match(/class="ink-art" src="\.\.\/\.\.\/assets\/art\/(tools\/[^"]+)"/)?.[1];
    assert.ok(src, `tool art missing for ${tool.slug}`);
    assert.equal(src, `tools/${tool.slug}.webp`);
    assert.equal(exists(`assets/art/${src}`), true, src);
    assert.equal(toolImages.has(src), false, `duplicate tool image ${src}`);
    toolImages.add(src);
    assert.match(html, /Frolicking Piggy/);
    assert.match(html, /"author":\{"@type":"Organization","name":"Frolicking Piggy"\}/);
    assert.match(html, /id="charts"/);
    assert.equal(home.includes(`./assets/art/tools/${tool.slug}.webp`), true);
  }
  assert.equal(toolImages.size, 72);

  const categoryImages = [...home.matchAll(/<header class="folio-head ink-divider">\s*<img src="\.\/assets\/art\/([^"]+)"/g)].map(m => m[1]);
  assert.equal(categoryImages.length, CATEGORIES.length);
  assert.equal(new Set(categoryImages).size, 8);
  for (const src of categoryImages) {
    assert.equal(exists(`assets/art/${src}`), true, src);
  }
});
