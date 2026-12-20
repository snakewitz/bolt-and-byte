// Smoke test: serve the production build, load the game headlessly, drive a few actions through
// the test hooks (pick up, place, workbench mode), take small screenshots and fail on console errors.
// Run via `npm run smoke` (builds first).
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { existsSync, mkdirSync } from 'node:fs';

const server = await preview({ preview: { port: 4173, strictPort: false, open: false } });
const url = server.resolvedUrls?.local?.[0];
if (!url) throw new Error('preview server has no URL');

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
const fail = [];
let code = 0;
const check = (cond, msg) => { if (!cond) fail.push(msg); };
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.ready === true, null, { timeout: 30000 });
  mkdirSync('tests/out', { recursive: true });
  const api = (fn, ...args) => page.evaluate(([f, a]) => window.__game.game.testApi[f](...a), [fn, args]);
  const shot = async (name) => { await page.waitForTimeout(500); await page.screenshot({ path: `tests/out/${name}.png` }); };

  await api('start');
  await api('setTime', 12 * 60);
  await api('teleport', 0.2, 0.2, 0, -0.1);
  await shot('1-shop');

  // pick up the tool case from the counter, look at the counter, check ghost + place
  await api('teleport', -1.5, -0.4, Math.PI, -0.55);
  await page.waitForTimeout(200);
  await api('pickUp', 'i-tools');
  check((await api('held')) === 'i-tools', 'pickUp should hold i-tools');
  await shot('2-carry');
  const placed = await api('place');
  check(placed === true, 'placing on the counter should succeed');
  check((await api('held')) === null, 'nothing held after placing');
  const tools = (await api('items')).find((i) => i.id === 'i-tools');
  check(tools && tools.y > 1.0 && tools.y < 1.2, 'tool case rests on the counter');

  // workbench mode with panel off and case laid down
  await api('teleport', 2.0, -1.0, 0, -0.2);
  await api('enterBench');
  await page.waitForTimeout(1000);
  check((await api('benchBusy')) === true, 'bench mode active');
  await api('togglePanel');
  await api('toggleLaid');
  await shot('3-bench');

  await api('leaveBench').catch(() => undefined);
  await api('setTime', 23 * 60);
  await api('teleport', 0.2, 0.2, 0, -0.1);
  await shot('4-night');
  await api('overlay', 'pause');
  await shot('5-pause');
  await api('overlay', 'tablet');
  await shot('6-tablet');

  if (errors.length) fail.push('Console errors:\n' + errors.join('\n'));
  if (fail.length) {
    console.error('SMOKE FAILED:\n' + fail.join('\n'));
    code = 1;
  } else {
    console.log('SMOKE OK (screenshots: tests/out/*.png)');
  }
} catch (e) {
  console.error(e);
  code = 1;
} finally {
  await browser.close();
  await server.close();
}
process.exit(code);
