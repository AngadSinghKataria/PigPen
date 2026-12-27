import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOOLS } from '../scripts/catalog.mjs';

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
  for (const art of ['pig-hero.webp', 'pig-quill.webp', 'pig-barn.webp', 'pig-detective.webp', 'pig-machine.webp', 'pig-seal.webp', 'og-card.png']) {
    assert.equal(exists(`assets/art/${art}`), true, art);
  }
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
});
