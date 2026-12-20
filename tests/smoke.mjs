// Smoke test: serve the production build, load the game headlessly, take a small screenshot,
// and fail on console errors. Run via `npm run smoke` (builds first).
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { existsSync, mkdirSync } from 'node:fs';

const server = await preview({ preview: { port: 4173, strictPort: false, open: false } });
const url = server.resolvedUrls?.local?.[0];
if (!url) throw new Error('preview server has no URL');

// Browser lookup: env override -> bundled Chromium (cloud) -> Edge/Chrome installed on Windows.
const candidates = [
  { executablePath: process.env.PW_CHROMIUM_PATH },
  { executablePath: '/opt/pw-browsers/chromium' },
  { channel: 'msedge' },
  { channel: 'chrome' },
];
let browser;
for (const c of candidates) {
  if (c.executablePath && !existsSync(c.executablePath)) continue;
  try {
    browser = await chromium.launch({
      ...c,
      args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    });
    break;
  } catch {
    /* try next */
  }
}
if (!browser) throw new Error('No Chromium/Edge/Chrome found. Set PW_CHROMIUM_PATH.');

const errors = [];
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.ready === true, null, { timeout: 30000 });
  await page.evaluate(() => { const o = document.querySelector('.overlay'); if (o) o.style.display = 'none'; });
  await page.waitForTimeout(500);
  mkdirSync('tests/out', { recursive: true });
  await page.screenshot({ path: 'tests/out/smoke.png' });
  const fps = await page.evaluate(() => window.__game.game.state.gameMinutes);
  console.log('game clock minutes:', fps.toFixed(2));
  if (errors.length) {
    console.error('Console errors:\n' + errors.join('\n'));
    code = 1;
  } else {
    console.log('SMOKE OK (screenshot: tests/out/smoke.png)');
  }
} catch (e) {
  console.error(e);
  code = 1;
} finally {
  await browser.close();
  await server.close();
}
process.exit(code);
