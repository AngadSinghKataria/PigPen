import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import net from 'node:net';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const artifacts = '/opt/cursor/artifacts';
fs.mkdirSync(artifacts, { recursive: true });

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }

function getFreePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
    s.on('error', reject);
  });
}

async function cdp(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0;
  const pending = new Map();
  const events = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method) {
      events.push(msg);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const next = ++id;
    pending.set(next, { resolve, reject });
    ws.send(JSON.stringify({ id: next, method, params }));
  });
  return { send, events, close: () => ws.close() };
}

async function main() {
  const httpPort = 4173;
  const debugPort = await getFreePort();
  const server = spawn('python3', ['-m', 'http.server', String(httpPort)], { cwd: root, stdio: 'ignore' });
  const chrome = spawn('/usr/local/bin/google-chrome', [
    '--headless=new', '--disable-gpu', '--no-sandbox', '--disable-dev-shm-usage',
    `--remote-debugging-port=${debugPort}`, 'about:blank'
  ], { stdio: 'ignore' });

  const errors = [];
  try {
    await wait(800);
    const version = await fetch(`http://127.0.0.1:${debugPort}/json/version`).then(r => r.json());
    const browser = await cdp(version.webSocketDebuggerUrl);
    const { targetId } = await browser.send('Target.createTarget', { url: 'about:blank' });
    const targets = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then(r => r.json());
    const pageInfo = targets.find(t => t.id === targetId) || targets.find(t => t.type === 'page');
    const page = await cdp(pageInfo.webSocketDebuggerUrl);
    await page.send('Runtime.enable');
    await page.send('Page.enable');
    await page.send('DOM.enable');
    await page.send('CSS.enable');
    await page.send('Console.enable').catch(() => {});

    const collectErrors = () => {
      for (const ev of page.events) {
        if (ev.method === 'Runtime.exceptionThrown') {
          errors.push(ev.params.exceptionDetails?.text || 'exception');
        }
        if (ev.method === 'Runtime.consoleAPICalled' && ev.params.type === 'error') {
          errors.push((ev.params.args || []).map(a => a.value || a.description).join(' '));
        }
      }
      page.events.length = 0;
    };

    async function goto(url) {
      await page.send('Page.navigate', { url });
      await wait(700);
      await evalExpr(`document.fonts ? document.fonts.ready.then(() => true) : true`).catch(() => {});
      await evalExpr(`(async () => {
        const imgs = [...document.images];
        for (const img of imgs) {
          img.loading = 'eager';
          if (!img.complete) await new Promise(res => { img.onload = img.onerror = () => res(true); });
        }
        return true;
      })()`).catch(() => {});
      collectErrors();
    }
    async function evalExpr(expression) {
      const r = await page.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.text);
      return r.result?.value;
    }
    async function paintPage() {
      await evalExpr(`(async () => {
        const imgs = [...document.images];
        for (const img of imgs) {
          img.loading = 'eager';
          if (!img.complete) await new Promise(res => { img.onload = img.onerror = () => res(true); });
        }
        const height = document.documentElement.scrollHeight;
        for (let y = 0; y < height; y += 640) {
          window.scrollTo(0, y);
          await new Promise(r => setTimeout(r, 40));
        }
        window.scrollTo(0, 0);
        return true;
      })()`);
    }
    async function screenshot(file, width, height, fullPage = false) {
      await page.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: width < 500 });
      await wait(200);
      if (fullPage) await paintPage();
      const shot = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: fullPage });
      fs.writeFileSync(path.join(artifacts, file), Buffer.from(shot.data, 'base64'));
    }

    await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await goto(`http://127.0.0.1:${httpPort}/index.html`);
    const title = await evalExpr('document.title');
    if (!/Pig Pen/.test(title)) throw new Error('Homepage title missing');
    const homeImgs = await evalExpr(`[...document.images].every(img => img.complete && img.naturalWidth > 0)`);
    if (!homeImgs) throw new Error('Homepage images failed to load');
    const fontsOk = await evalExpr(`document.fonts.check('700 32px "Grenze Gotisch"') && document.fonts.check('700 20px Almendra') && document.fonts.check('400 16px Lora')`);
    if (!fontsOk) throw new Error('Self-hosted fonts did not load');
    const creditOk = await evalExpr(`document.body.innerText.includes('Frolicking Piggy')`);
    if (!creditOk) throw new Error('Frolicking Piggy credit missing');
    const navbarCredit = await evalExpr(`(() => {
      const name = document.querySelector('.site-header .brand-name');
      const credit = document.querySelector('.site-header .brand-credit');
      if (!name || !credit) return { ok: false, reason: 'missing lockup' };
      const nameBox = name.getBoundingClientRect();
      const creditBox = credit.getBoundingClientRect();
      const text = credit.textContent.trim();
      return {
        ok: text === 'A project by the Frolicking Piggy team' && creditBox.top >= nameBox.bottom - 1 && creditBox.height < 22 && credit.scrollWidth <= credit.clientWidth + 1,
        text,
        stacked: creditBox.top >= nameBox.bottom - 1,
        height: creditBox.height,
        wrap: credit.scrollWidth > credit.clientWidth + 1
      };
    })()`);
    if (!navbarCredit?.ok) throw new Error('Navbar Frolicking Piggy credit is not stacked cleanly: ' + JSON.stringify(navbarCredit));
    const heroDup = await evalExpr(`document.querySelector('.hero-studio .studio-credit') !== null`);
    if (heroDup) throw new Error('Homepage hero still repeats the navbar team credit');
    const uniqueCards = await evalExpr(`new Set([...document.querySelectorAll('.tool-card .card-pig')].map(img => img.getAttribute('src'))).size`);
    if (uniqueCards !== 72) throw new Error('Homepage tool thumbnails are not unique: ' + uniqueCards);
    const listing = await evalExpr(`(() => {
      const cabinet = document.querySelector('.tools-cabinet');
      const nav = document.querySelector('.nav-links');
      const menu = document.querySelector('#tools-menu');
      if (!cabinet || !nav || !menu) return { ok: false, reason: 'missing listing or menu' };
      const cards = [...cabinet.querySelectorAll('.tool-card')];
      const groups = [...cabinet.querySelectorAll('.cabinet-group')];
      const categoryArt = [...cabinet.querySelectorAll('.cabinet-head img')];
      const heights = cards.map(card => card.getBoundingClientRect().height);
      const avg = heights.reduce((a, b) => a + b, 0) / (heights.length || 1);
      return {
        ok: !nav.textContent.includes('Catalog')
          && !nav.textContent.includes('All tools')
          && menu.querySelectorAll('.menu-group').length === 8
          && menu.querySelectorAll('.menu-tools a').length === 72
          && cards.length === 72
          && groups.length === 8
          && categoryArt.length === 8
          && new Set(categoryArt.map(img => img.getAttribute('src'))).size === 8
          && cabinet.querySelectorAll('.cabinet-group').length === 8
          && [...cabinet.querySelectorAll('.cabinet-group')].every(group => group.querySelectorAll('.cabinet-flourish').length === 4 && group.querySelectorAll('.cabinet-cartouche').length === 2 && getComputedStyle(group).opacity === '1')
          && cabinet.querySelector('#tool-search') !== null
          && cabinet.querySelector('.card-open') === null
          && avg > 0 && avg < 78
          && Math.max(...heights) < 92,
        catalogInNav: nav.textContent.includes('Catalog'),
        menuGroups: menu.querySelectorAll('.menu-group').length,
        menuTools: menu.querySelectorAll('.menu-tools a').length,
        cards: cards.length,
        groups: groups.length,
        avgCard: Math.round(avg),
        maxCard: Math.round(Math.max(...heights)),
        countGroup: Math.round(cabinet.querySelector('.cabinet-group[data-category="count"]')?.getBoundingClientRect().height || 0)
      };
    })()`);
    if (!listing?.ok) throw new Error('Homepage listing or side menu is incomplete: ' + JSON.stringify(listing));
    if (listing.countGroup > 460) throw new Error('Count group enclosure is not compact enough: ' + listing.countGroup);
    await evalExpr(`document.querySelector('#tools-menu .menu-group')?.setAttribute('open', '')`);
    const groupToggle = await evalExpr(`(() => {
      const group = document.querySelector('#tools-menu .menu-group');
      const before = group.open;
      group.open = false;
      const closed = group.open === false;
      group.open = true;
      return { before, closed, reopened: group.open === true };
    })()`);
    if (!groupToggle?.closed || !groupToggle?.reopened) throw new Error('Side menu dropdown did not expand and collapse: ' + JSON.stringify(groupToggle));
    await screenshot('side-menu-homepage.png', 1280, 900, false);
    await evalExpr(`document.getElementById('menu-toggle').click()`);
    await wait(120);
    const collapsed = await evalExpr(`document.body.classList.contains('menu-collapsed') && getComputedStyle(document.querySelector('#tools-menu')).display === 'none'`);
    if (!collapsed) throw new Error('Desktop tools menu did not collapse');
    await evalExpr(`document.getElementById('menu-toggle').click()`);
    await wait(120);
    const reopenedMenu = await evalExpr(`!document.body.classList.contains('menu-collapsed') && getComputedStyle(document.querySelector('#tools-menu')).display !== 'none'`);
    if (!reopenedMenu) throw new Error('Desktop tools menu did not expand again');
    await evalExpr(`(() => {
      const group = document.querySelector('.cabinet-group');
      const header = document.querySelector('.site-header');
      if (!group) return;
      const top = group.getBoundingClientRect().top + window.scrollY - (header?.getBoundingClientRect().height || 72) - 10;
      window.scrollTo({ top, behavior: 'instant' });
    })()`);
    await wait(200);
    const enclosureVisible = await evalExpr(`(() => {
      const groups = [...document.querySelectorAll('.cabinet-group')];
      if (groups.length !== 8) return { ok: false, reason: 'expected 8 group enclosures', groups: groups.length };
      const visibleGroups = groups.filter(group => {
        const box = group.getBoundingClientRect();
        return getComputedStyle(group).opacity === '1' && box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight;
      });
      const cards = [...document.querySelectorAll('.cabinet-group .tool-card')].filter(card => {
        const box = card.getBoundingClientRect();
        return box.width > 0 && box.height > 0 && box.bottom > 0 && box.top < innerHeight && box.right > 0 && box.left < innerWidth;
      });
      const opacities = groups.map(group => getComputedStyle(group).opacity);
      return {
        ok: visibleGroups.length >= 2 && cards.length > 0 && opacities.every(opacity => opacity === '1') && groups.every(group => group.querySelectorAll('.cabinet-flourish').length === 4 && group.querySelectorAll('.cabinet-cartouche').length === 2 && group.querySelectorAll('.cabinet-clasp').length === 2 && group.querySelector('.card-open') === null),
        visibleGroups: visibleGroups.length,
        visibleCards: cards.length,
        opacities,
        sample: cards[0] ? { width: cards[0].getBoundingClientRect().width, height: cards[0].getBoundingClientRect().height, top: cards[0].getBoundingClientRect().top } : null
      };
    })()`);
    if (!enclosureVisible?.ok) throw new Error('Filigree group enclosures are not immediately visible: ' + JSON.stringify(enclosureVisible));
    await screenshot('filigree-tools-listing.png', 1280, 900, false);
    const closeup = await evalExpr(`(() => {
      const group = document.querySelector('.cabinet-group');
      const box = group.getBoundingClientRect();
      return { x: Math.max(0, box.x + window.scrollX), y: Math.max(0, box.y + window.scrollY), width: Math.max(1, box.width), height: Math.max(1, Math.min(box.height, 460)), scale: 1 };
    })()`);
    const closeShot = await page.send('Page.captureScreenshot', { format: 'png', clip: closeup, captureBeyondViewport: true });
    fs.writeFileSync(path.join(artifacts, 'filigree-enclosure-closeup.png'), Buffer.from(closeShot.data, 'base64'));
    const motionReady = await evalExpr(`typeof window.PigPenMotion === 'object' && document.querySelector('.scroll-ink') !== null`);
    if (!motionReady) throw new Error('Motion runtime missing');
    await wait(400);
    const heroVisible = await evalExpr(`getComputedStyle(document.querySelector('.hero-studio')).opacity !== '0'`);
    if (!heroVisible) throw new Error('Hero stayed hidden after reveal');
    await screenshot('homepage-hero.png', 1280, 900, false);

    await evalExpr(`document.querySelector('.pill[data-category="count"]')?.scrollIntoView({ block: 'center' })`);
    await wait(120);
    const pillDoc = await page.send('DOM.getDocument');
    const pillNode = await page.send('DOM.querySelector', { nodeId: pillDoc.root.nodeId, selector: '.pill[data-category="count"]' });
    await page.send('CSS.forcePseudoState', { nodeId: pillNode.nodeId, forcedPseudoClasses: ['hover'] });
    await wait(280);
    const pillHover = await evalExpr(`getComputedStyle(document.querySelector('.pill[data-category="count"]')).transform`);
    if (!pillHover || pillHover === 'none') throw new Error('Pill hover transform missing');
    await screenshot('homepage-hover-pill.png', 1280, 900, false);
    await page.send('CSS.forcePseudoState', { nodeId: pillNode.nodeId, forcedPseudoClasses: [] });

    await evalExpr(`document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-in'))`);
    await screenshot('homepage-desktop.png', 1280, 900, true);
    await screenshot('homepage-mobile.png', 390, 844, false);
    const homeOverflow = await evalExpr(`document.documentElement.scrollWidth > document.documentElement.clientWidth + 1`);
    if (homeOverflow) throw new Error('Homepage mobile layout overflowed');
    const homeMobileCredit = await evalExpr(`(() => {
      const credit = document.querySelector('.site-header .brand-credit');
      if (!credit) return { ok: false };
      return { ok: credit.textContent.trim() === 'A project by the Frolicking Piggy team' && credit.scrollWidth <= credit.clientWidth + 1 && credit.getBoundingClientRect().height < 22, wrap: credit.scrollWidth > credit.clientWidth + 1 };
    })()`);
    if (!homeMobileCredit?.ok) throw new Error('Homepage mobile navbar credit wrapped or missing: ' + JSON.stringify(homeMobileCredit));
    const mobileHeader = await evalExpr(`(() => {
      const header = document.querySelector('.site-header');
      const toggle = document.querySelector('#menu-toggle').getBoundingClientRect();
      const brand = document.querySelector('.brand').getBoundingClientRect();
      const nav = document.querySelector('.nav-links').getBoundingClientRect();
      const firstRow = Math.abs(toggle.top - brand.top) < 18;
      const secondRow = nav.top >= Math.max(toggle.bottom, brand.bottom) - 6;
      return { ok: header.getBoundingClientRect().height <= 120 && firstRow && secondRow, height: Math.round(header.getBoundingClientRect().height), firstRow, secondRow, toggleTop: Math.round(toggle.top), brandTop: Math.round(brand.top), navTop: Math.round(nav.top) };
    })()`);
    if (!mobileHeader?.ok) throw new Error('Mobile header is not compact: ' + JSON.stringify(mobileHeader));
    await evalExpr(`document.getElementById('menu-toggle').click()`);
    await wait(360);
    const drawerOpen = await evalExpr(`(() => {
      const menu = document.querySelector('#tools-menu');
      const box = menu.getBoundingClientRect();
      return {
        open: document.body.classList.contains('menu-open'),
        visible: getComputedStyle(menu).display !== 'none' && box.left >= -1 && box.width > 180,
        left: box.left,
        width: box.width,
        tools: menu.querySelectorAll('.menu-tools a').length,
        closeVisible: getComputedStyle(document.querySelector('#menu-collapse')).display !== 'none'
      };
    })()`);
    if (!drawerOpen?.open || !drawerOpen?.visible || drawerOpen.tools !== 72 || !drawerOpen.closeVisible) throw new Error('Mobile tools drawer did not open: ' + JSON.stringify(drawerOpen));
    await screenshot('side-menu-mobile.png', 390, 844, false);
    await evalExpr(`document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))`);
    await wait(360);
    const drawerClosed = await evalExpr(`!document.body.classList.contains('menu-open') && document.querySelector('#tools-menu').getBoundingClientRect().right <= 1`);
    if (!drawerClosed) throw new Error('Mobile tools drawer did not close on Escape');
    const mobileListingOverflow = await evalExpr(`document.documentElement.scrollWidth > document.documentElement.clientWidth + 1`);
    if (mobileListingOverflow) throw new Error('Homepage mobile listing overflowed after drawer checks');

    await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await evalExpr(`document.getElementById('tool-search').value='pipeline'; document.getElementById('tool-search').dispatchEvent(new Event('input'));`);
    await wait(150);
    const visiblePainted = await evalExpr(`[...document.querySelectorAll('.tool-card')].filter(c => getComputedStyle(c).display !== 'none').length`);
    if (visiblePainted !== 1) throw new Error('Homepage search did not visually hide non-matching cards; painted=' + visiblePainted);
    const countText = await evalExpr(`document.getElementById('visible-count').textContent`);
    if (!/1 tool ready/.test(countText)) throw new Error('Homepage count text mismatch: ' + countText);
    await screenshot('homepage-filtered.png', 1280, 900, true);

    await evalExpr(`document.getElementById('tool-search').value=''; document.getElementById('tool-search').dispatchEvent(new Event('input')); document.querySelector('.pill[data-category="power"]').click();`);
    await wait(150);
    const filteredGroups = await evalExpr(`(() => {
      const groups = [...document.querySelectorAll('.cabinet-group')];
      const visible = groups.filter(group => !group.hidden && getComputedStyle(group).display !== 'none');
      return { ok: visible.length === 1 && visible[0].dataset.category === 'power' && groups.filter(group => group.hidden).length === 7, visible: visible.map(group => group.dataset.category) };
    })()`);
    if (!filteredGroups?.ok) throw new Error('Empty group enclosures stayed visible after filtering: ' + JSON.stringify(filteredGroups));
    const powerPainted = await evalExpr(`[...document.querySelectorAll('.tool-card')].filter(c => getComputedStyle(c).display !== 'none').length`);
    if (powerPainted !== 7) throw new Error('Category filter failed; painted=' + powerPainted);

    await evalExpr(`document.querySelector('.pill[data-category="all"]').click(); document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-in'));`);
    await wait(120);
    await evalExpr(`[...document.querySelectorAll('.tool-card')].find(c => !c.hidden).scrollIntoView({ block: 'center' })`);
    await wait(200);
    const { root } = await page.send('DOM.getDocument');
    const { nodeId } = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.tool-card' });
    await page.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: ['hover'] });
    await wait(280);
    const cardHover = await evalExpr(`(() => { const el = [...document.querySelectorAll('.tool-card')].find(c => !c.hidden); return { match: el.matches(':hover'), shadow: getComputedStyle(el).boxShadow, bg: getComputedStyle(el).backgroundColor, color: getComputedStyle(el).color }; })()`);
    if (!cardHover.match || cardHover.bg === 'rgba(0, 0, 0, 0)' || !/3px 3px 0/.test(cardHover.shadow)) throw new Error('Card hover state missing: ' + JSON.stringify(cardHover));
    await screenshot('homepage-hover-card.png', 1280, 900, false);
    await page.send('CSS.forcePseudoState', { nodeId, forcedPseudoClasses: [] });

    const checks = [
      ['word-counter', `document.getElementById('btn-sample').click(); document.getElementById('output').value.includes('Words')`],
      ['case-converter', `document.getElementById('btn-sample').click(); document.getElementById('output').value.includes('PIG')`],
      ['unformatter', `document.getElementById('btn-sample').click(); document.getElementById('output').value.includes('PigPen')`],
      ['schema-inferencer', `document.getElementById('btn-sample').click(); document.getElementById('output').value.includes('properties')`],
      ['pipeline-builder', `document.getElementById('btn-preset').click(); document.getElementById('output').value.length > 0`],
      ['three-way-diff', `document.getElementById('btn-sample').click(); document.getElementById('output').value.length > 0`],
      ['batch-processor', `document.getElementById('dropzone') !== null`],
      ['json-formatter', `document.getElementById('btn-sample').click(); document.getElementById('output').value.includes('barn')`],
      ['pii-redactor', `document.getElementById('btn-sample').click(); !document.getElementById('output').value.includes('pip@example.test')`]
    ];

    for (const [slug, expr] of checks) {
      await goto(`http://127.0.0.1:${httpPort}/tools/${slug}/index.html`);
      const ok = await evalExpr(expr);
      if (!ok) throw new Error(`Interactive check failed for ${slug}`);
      const imgsOk = await evalExpr(`[...document.images].every(img => img.complete && img.naturalWidth > 0)`);
      if (!imgsOk) throw new Error(`Images failed to load on ${slug}`);
      const workbenchFirst = await evalExpr(`(() => { const w = document.querySelector('.workbench'); const q = document.querySelector('.quick-answer'); return w && q && (w.compareDocumentPosition(q) & Node.DOCUMENT_POSITION_FOLLOWING); })()`);
      if (!workbenchFirst) throw new Error(`Workbench is not above Quick Answer on ${slug}`);
    }

    await goto(`http://127.0.0.1:${httpPort}/tools/word-counter/index.html`);
    await evalExpr(`document.getElementById('btn-sample').click()`);
    const sampleFlash = await evalExpr(`document.getElementById('btn-sample').classList.contains('ink-confirm')`);
    if (!sampleFlash) throw new Error('Sample button confirmation animation missing');
    const chartsReady = await evalExpr(`document.querySelectorAll('#charts .ink-chart').length >= 3`);
    if (!chartsReady) throw new Error('Word Counter charts missing');
    const toolArt = await evalExpr(`document.querySelector('.tool-mast img.ink-art')?.getAttribute('src')`);
    if (!String(toolArt || '').includes('tools/word-counter.webp')) throw new Error('Word Counter unique art missing');
    const desktopPlate = await evalExpr(`(() => { const plate = document.querySelector('.tool-mast .framed-pig'); const img = plate?.querySelector('img.ink-art'); if (!plate || !img) return null; const box = plate.getBoundingClientRect(); const art = img.getBoundingClientRect(); return { width: box.width, height: box.height, artBottomGap: box.bottom - art.bottom }; })()`);
    if (!desktopPlate || desktopPlate.width < 160 || desktopPlate.width > 200 || desktopPlate.height > 220 || desktopPlate.artBottomGap > 16) {
      throw new Error(`Desktop tool plate is not compact: ${JSON.stringify(desktopPlate)}`);
    }
    await evalExpr(`document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-in'))`);
    await screenshot('classic-tool.png', 1280, 900, true);
    await evalExpr(`document.querySelector('.related')?.scrollIntoView({ block: 'center' })`);
    await wait(200);
    await screenshot('classic-tool-related.png', 1280, 900, false);
    await screenshot('classic-tool-mobile.png', 390, 844, true);
    const mobilePlate = await evalExpr(`(() => { const plate = document.querySelector('.tool-mast .framed-pig'); const img = plate?.querySelector('img.ink-art'); if (!plate || !img) return null; const box = plate.getBoundingClientRect(); const art = img.getBoundingClientRect(); return { width: box.width, height: box.height, artBottomGap: box.bottom - art.bottom }; })()`);
    if (!mobilePlate || mobilePlate.width < 130 || mobilePlate.width > 160 || mobilePlate.height > 180 || mobilePlate.artBottomGap > 16) {
      throw new Error(`Mobile tool plate is not compact: ${JSON.stringify(mobilePlate)}`);
    }
    const overflow = await evalExpr(`document.documentElement.scrollWidth > document.documentElement.clientWidth + 1`);
    if (overflow) throw new Error('Word Counter mobile layout overflowed');
    const mobileCredit = await evalExpr(`(() => {
      const name = document.querySelector('.site-header .brand-name');
      const credit = document.querySelector('.site-header .brand-credit');
      if (!name || !credit) return { ok: false };
      const nameBox = name.getBoundingClientRect();
      const creditBox = credit.getBoundingClientRect();
      return {
        ok: credit.textContent.trim() === 'A project by the Frolicking Piggy team' && creditBox.top >= nameBox.bottom - 1 && credit.scrollWidth <= credit.clientWidth + 1 && creditBox.height < 22,
        text: credit.textContent.trim(),
        wrap: credit.scrollWidth > credit.clientWidth + 1,
        height: creditBox.height
      };
    })()`);
    if (!mobileCredit?.ok) throw new Error('Mobile navbar credit wrapped or missing: ' + JSON.stringify(mobileCredit));

    await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await goto(`http://127.0.0.1:${httpPort}/tools/readability-score/index.html`);
    await evalExpr(`document.getElementById('btn-sample').click()`);
    const gaugeReady = await evalExpr(`document.querySelector('#charts .ink-gauge') !== null`);
    if (!gaugeReady) throw new Error('Readability gauge missing');
    await evalExpr(`document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-in'))`);
    await screenshot('readability-tool.png', 1280, 900, true);
    await screenshot('readability-tool-mobile.png', 390, 844, true);
    await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

    await goto(`http://127.0.0.1:${httpPort}/tools/pipeline-builder/index.html`);
    await evalExpr(`document.getElementById('btn-preset').click()`);
    await wait(150);
    const nodeCount = await evalExpr(`document.querySelectorAll('.pipe-node').length`);
    const arrowCount = await evalExpr(`document.querySelectorAll('.pipe-arrow').length`);
    if (nodeCount !== 2 || arrowCount !== 1) throw new Error('Pipeline nodes/arrows missing');
    const relatedOk = await evalExpr(`[...document.querySelectorAll('.related-card img')].every(img => img.complete && img.naturalWidth > 0)`);
    if (!relatedOk) throw new Error('Related tool thumbnails failed to load');
    await evalExpr(`document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-in'))`);
    await wait(200);
    await screenshot('pipeline-builder.png', 1280, 900, true);
    await screenshot('pipeline-builder-mobile.png', 390, 844, true);

    await goto(`http://127.0.0.1:${httpPort}/tools/unformatter/index.html`);
    await evalExpr(`document.getElementById('btn-sample').click()`);
    await evalExpr(`document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-in'))`);
    await screenshot('unformatter-tool.png', 1280, 900);

    await page.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });
    await goto(`http://127.0.0.1:${httpPort}/tools/morse-code/index.html`);
    const morseCredit = await evalExpr(`document.querySelector('.site-header .brand-credit')?.textContent.trim()`);
    if (morseCredit !== 'A project by the Frolicking Piggy team') throw new Error('Morse page navbar credit missing');
    const morseMenu = await evalExpr(`(() => {
      const nav = document.querySelector('.nav-links');
      const menu = document.querySelector('#tools-menu');
      const current = menu?.querySelector('a[aria-current="page"]');
      const open = [...(menu?.querySelectorAll('.menu-group') || [])].filter(group => group.open);
      return {
        ok: !nav.textContent.includes('Catalog')
          && !nav.textContent.includes('All tools')
          && menu.querySelectorAll('.menu-tools a').length === 72
          && current?.textContent.trim() === 'Morse Code Translator'
          && open.length === 1
          && open[0].dataset.category === 'convert',
        current: current?.textContent.trim(),
        open: open.map(group => group.dataset.category)
      };
    })()`);
    if (!morseMenu?.ok) throw new Error('Morse side menu did not highlight the active tool: ' + JSON.stringify(morseMenu));
    await evalExpr(`document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-in'))`);
    await screenshot('morse-code-tool.png', 1280, 900);
    await screenshot('side-menu-tool.png', 1280, 900, false);

    collectErrors();
    const realErrors = errors.filter(e => e && !/favicon|SpeechRecognition|speechSynthesis/i.test(e));
    if (realErrors.length) {
      console.error(realErrors);
      throw new Error('Console/page errors found');
    }
    console.log('Browser verification passed.');
    page.close();
    browser.close();
  } finally {
    chrome.kill();
    server.kill();
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
