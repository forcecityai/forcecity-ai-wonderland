// Smoke test for the split web release (dist-web/): node tests/web.cjs
// Requires Playwright with a local Chrome channel.
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', 'dist-web');
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.png': 'image/png',
};
const BASE = '/demo/ai-wonderland/';

function serve(port) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/demo/ai-wonderland') {
      res.writeHead(308, { Location: BASE });
      return res.end();
    }
    if (!p.startsWith(BASE)) {
      res.writeHead(404);
      return res.end();
    }
    p = p.slice(BASE.length);
    if (p === '' || p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT) || !fs.existsSync(file)) {
      res.writeHead(404);
      return res.end('not found');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(resolve => server.listen(port, '127.0.0.1', () => resolve(server)));
}

(async () => {
  const server = await serve(8799);
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const errors = [];
    let lobbyBytes = 0;
    page.on('pageerror', e => errors.push(String(e)));
    page.on('response', async r => {
      if (r.url().includes(BASE) && r.ok()) {
        try {
          const body = await r.body();
          if (r.url().endsWith(BASE) || r.url().endsWith(BASE + 'index.html')) lobbyBytes = body.length;
        } catch {}
      }
    });
    await page.goto('http://127.0.0.1:8799/demo/ai-wonderland/', { waitUntil: 'networkidle' });
    const cards = await page.locator('.experience').count();
    if (cards !== 8) throw new Error('expected 8 cards, got ' + cards);
    if (lobbyBytes > 60000) throw new Error('lobby HTML too large: ' + lobbyBytes);
    const ids = await page.locator('.experience').evaluateAll(els => els.map(e => e.dataset.id));
    for (const id of ids) {
      await page.locator(`.experience[data-id="${id}"]`).click();
      const frame = page.locator('iframe');
      await frame.waitFor({ state: 'attached', timeout: 15000 });
      const meta = await frame.evaluate(el => ({ src: el.getAttribute('src'), srcdoc: el.hasAttribute('srcdoc') }));
      if (meta.srcdoc || !meta.src || !meta.src.startsWith('experiences/')) throw new Error('not split for ' + id + ': ' + JSON.stringify(meta));
      const target = page.frames().find(f => f.url().includes('/experiences/'));
      await target.waitForLoadState('domcontentloaded', { timeout: 20000 });
      const title = await target.title();
      if (!title.trim()) throw new Error('empty scene title for ' + id);
      if (id === 'garden') {
        const chooser = await target.evaluate(() => {
          const box = document.getElementById('kinds').getBoundingClientRect();
          const rows = [...document.querySelectorAll('#kinds button')].map(b => b.getBoundingClientRect());
          return { height: box.height, pitch: rows[1].y - rows[0].y };
        });
        if (chooser.height > 400 || chooser.pitch > 80) {
          throw new Error('garden chooser rows stretched: ' + JSON.stringify(chooser));
        }
      }
      console.log('PASS scene', id, '-', title);
      await page.locator('#back').click();
      await page.waitForFunction(() => !document.getElementById('lobby').hidden);
    }
    await page.goto('http://127.0.0.1:8799/demo/ai-wonderland/#garden', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('iframe');
    const deepSrc = await page.locator('iframe').getAttribute('src');
    if (deepSrc !== 'experiences/garden.html') throw new Error('deep link failed: ' + deepSrc);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('#back').click();
    await page.waitForFunction(() => !document.getElementById('lobby').hidden);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    if (overflow) throw new Error('horizontal overflow at 390px');
    if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
    console.log('PASS lobby', lobbyBytes, 'bytes; cards', cards, '; mobile 390px ok');
  } finally {
    await browser.close();
    server.close();
  }
})().catch(e => {
  console.error(e);
  process.exit(1);
});
