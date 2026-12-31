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
  assert.equal(exists('assets/js/menu.js'), true);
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

function navLinks(html) {
  return html.match(/<nav class="nav-links"[\s\S]*?<\/nav>/)?.[0] || '';
}

function toolsMenu(html) {
  return html.match(/<aside class="tools-menu"[\s\S]*?<\/aside>/)?.[0] || '';
}

test('navbar drops Catalog and every page lists all tools in the side menu', () => {
  const pages = [
    { rel: 'index.html', home: true, slug: '' },
    ...TOOLS.map(tool => ({ rel: `tools/${tool.slug}/index.html`, home: false, slug: tool.slug, category: tool.category }))
  ];
  for (const page of pages) {
    const html = read(page.rel);
    const nav = navLinks(html);
    const menu = toolsMenu(html);
    assert.equal(nav.includes('Catalog'), false, `${page.rel} navbar still has Catalog`);
    assert.equal(nav.includes('All tools'), false, `${page.rel} navbar still has All tools`);
    assert.match(nav, />About</);
    assert.match(html, /id="tools-menu"/);
    assert.match(html, /id="menu-toggle"/);
    assert.equal((menu.match(/<details class="menu-group"/g) || []).length, CATEGORIES.length, `${page.rel} category groups`);
    assert.equal((menu.match(/<a href="/g) || []).length, TOOLS.length, `${page.rel} tool links`);
    for (const cat of CATEGORIES) {
      assert.match(menu, new RegExp(`data-category="${cat.id}"`));
      assert.match(menu, new RegExp(cat.name.replace(/&/g, '&amp;').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    }
    if (page.home) {
      assert.equal(menu.includes(' open'), false, 'homepage menu groups should start collapsed');
      assert.equal(menu.includes('aria-current="page"'), false);
      for (const tool of TOOLS) {
        assert.equal(menu.includes(`href="./tools/${tool.slug}/index.html"`), true, tool.slug);
      }
    } else {
      const openGroup = menu.match(new RegExp(`<details class="menu-group" open data-category="${page.category}"`));
      assert.ok(openGroup, `${page.slug} should expand its category`);
      assert.equal((menu.match(/ open/g) || []).length, 1, `${page.slug} should expand only its category`);
      assert.match(menu, new RegExp(`href="\\.\\./${page.slug}/index\\.html" aria-current="page"`));
      for (const tool of TOOLS) {
        assert.equal(menu.includes(`href="../${tool.slug}/index.html"`), true, `${page.slug} missing ${tool.slug}`);
      }
    }
  }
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

  const categoryImages = [...home.matchAll(/<header class="cabinet-head">\s*<img src="\.\/assets\/art\/([^"]+)"/g)].map(m => m[1]);
  assert.equal(categoryImages.length, CATEGORIES.length);
  assert.equal(new Set(categoryImages).size, 8);
  for (const src of categoryImages) {
    assert.equal(exists(`assets/art/${src}`), true, src);
  }
});

test('generated metadata uses the Frolicking Piggy Pages host', () => {
  const oldHost = /angadsinghkataria\.github\.io\/PigPen/i;
  const oldRepo = /AngadSinghKataria\/PigPen/;
  const newSite = 'https://frolicking-piggy.github.io/PigPen';
  const files = [
    'index.html',
    'sitemap.xml',
    'robots.txt',
    'README.md',
    'scripts/build.mjs',
    ...TOOLS.map(tool => `tools/${tool.slug}/index.html`)
  ];

  for (const rel of files) {
    const text = read(rel);
    assert.equal(oldHost.test(text), false, `${rel} still uses the old Pages host`);
    assert.equal(oldRepo.test(text), false, `${rel} still uses the old repo path`);
  }

  const home = read('index.html');
  assert.match(home, new RegExp(`<link rel="canonical" href="${newSite}/">`));
  assert.match(home, new RegExp(`<meta property="og:url" content="${newSite}/">`));
  assert.match(home, new RegExp(`<meta property="og:image" content="${newSite}/assets/art/og-card\\.png">`));
  assert.match(home, new RegExp(`<meta name="twitter:image" content="${newSite}/assets/art/og-card\\.png">`));
  assert.match(home, new RegExp(`"url":"${newSite}/"`));
  assert.match(read('sitemap.xml'), new RegExp(`<loc>${newSite}/</loc>`));
  assert.match(read('robots.txt'), new RegExp(`Sitemap: ${newSite}/sitemap\\.xml`));
  assert.match(read('README.md'), new RegExp(newSite));
  assert.match(read('scripts/build.mjs'), new RegExp(`const SITE = '${newSite}'`));

  for (const tool of TOOLS) {
    const html = read(`tools/${tool.slug}/index.html`);
    const canonical = `${newSite}/tools/${tool.slug}/`;
    assert.match(html, new RegExp(`<link rel="canonical" href="${canonical}">`), `${tool.slug} canonical`);
    assert.match(html, new RegExp(`<meta property="og:url" content="${canonical}">`), `${tool.slug} og:url`);
    assert.match(html, new RegExp(`<meta property="og:image" content="${newSite}/assets/art/og-card\\.png">`), `${tool.slug} og:image`);
    assert.match(html, new RegExp(`<meta name="twitter:image" content="${newSite}/assets/art/og-card\\.png">`), `${tool.slug} twitter:image`);
    assert.match(html, new RegExp(`"url":"${canonical}"`), `${tool.slug} JSON-LD url`);
    assert.match(read('sitemap.xml'), new RegExp(`<loc>${canonical}</loc>`), `${tool.slug} sitemap`);
  }
});

test('homepage lists every tool inside eight compact filigree enclosures', () => {
  const home = read('index.html');
  const start = home.indexOf('<section class="tools-cabinet');
  const end = home.indexOf('<section class="about-folio');
  const cabinet = start >= 0 && end > start ? home.slice(start, end) : '';
  assert.match(home, /class="tools-cabinet" id="catalog"/);
  assert.equal(home.includes('tools-cabinet reveal'), false);
  assert.equal(home.includes('cabinet-group reveal'), false);
  assert.equal((cabinet.match(/class="folio-chapter cabinet-group"/g) || []).length, CATEGORIES.length);
  assert.equal((cabinet.match(/class="cabinet-flourish /g) || []).length, CATEGORIES.length * 4);
  assert.equal((cabinet.match(/class="cabinet-cartouche"/g) || []).length, CATEGORIES.length * 2);
  assert.equal((cabinet.match(/class="tool-card"/g) || []).length, TOOLS.length);
  assert.match(cabinet, /id="tool-search"/);
  assert.equal(cabinet.indexOf('id="tool-search"') < cabinet.indexOf('class="folio-chapter cabinet-group"'), true);
  assert.equal(home.includes('class="folio"'), false);
  assert.equal(home.includes('folio-head ink-divider'), false);
  const groups = cabinet.split('<section class="folio-chapter cabinet-group"').slice(1);
  assert.equal(groups.length, CATEGORIES.length);
  for (const group of groups) {
    assert.equal((group.match(/class="cabinet-flourish /g) || []).length, 4);
    assert.equal((group.match(/class="cabinet-cartouche"/g) || []).length, 2);
    assert.match(group, /class="cabinet-head"/);
    assert.match(group, /class="tool-card"/);
    assert.equal((group.match(/class="cabinet-clasp /g) || []).length, 2);
    assert.equal(group.includes('card-open'), false);
  }
  assert.equal(cabinet.includes('card-open'), false);
  for (const tool of TOOLS) {
    assert.equal(cabinet.includes(`./tools/${tool.slug}/index.html`), true, tool.slug);
    assert.equal(cabinet.includes(`./assets/art/tools/${tool.slug}.webp`), true, tool.slug);
  }
});
