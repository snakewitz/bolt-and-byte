// Visual check: node tests/look.mjs '<json>' [outPrefix]   (needs an up-to-date `npx vite build`)
// json = [{ "name": "bench", "pc": true, "do": [["teleport", 0.6, 0.1, 0, -0.12]], "items": [["cable-power", x, y, z, rotY]], "eval": "js with g = game" }]
// "pc": build a full, cabled PC on the bench first and enter bench mode ("benchView", dist, pitch, yaw to aim).
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { mkdirSync } from 'node:fs';

const shots = JSON.parse(process.argv[2]);
const prefix = process.argv[3] ?? 'look-';
const server = await preview({ preview: { port: 4200 + Math.floor(Math.random() * 600), strictPort: false, open: false } });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', String(e)); });
  page.on('console', (m) => m.type() === 'error' && console.log('console:', m.text()));
  await page.goto(server.resolvedUrls.local[0] + '?flags=-testPc', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60000 });
  const api = (fn, ...args) => page.evaluate(([f, a]) => window.__game.game.testApi[f](...a), [fn, args]);
  await api('start');
  await api('setTime', 12 * 60);
  await page.addStyleTag({ content: '#app > *:not(canvas) { opacity: 0 !important }' });
  let built = false;
  mkdirSync('tests/out', { recursive: true });
  for (const s of shots) {
    if (s.pc && !built) {
      built = true;
      await api('teleport', 1.0, -1.5, 0, -0.2);
      await api('instant', true);
      await api('setEsd', true);
      await api('enterBench');
      await page.waitForTimeout(900);
      const parts = [['case-nzxt-h510', 'case'], ['psu-corsair-rm750x', 'psu'], ['mb-gigabyte-b550-aorus-elite', 'mobo'], ['cpu-amd-ryzen-5-3600', 'cpu'], ['cooler-amd-wraith-stealth', 'cooler'], ['ram-kingston-fury-beast-16-3200', 'dimm-0'], ['ram-kingston-fury-beast-16-3200', 'dimm-1'], ['gpu-asus-dual-rtx-3060', 'pcie-0'], ['sto-samsung-970-evo-plus-1tb', 'm2-0']];
      for (const [p, slot] of parts) { await api('takePart', p); await api('installHeld', slot); }
      for (const f of ['mb-0', 'mb-1', 'mb-2', 'mb-3', 'm2s-0', 'gpus-0', 'gpus-1', 'psus-0', 'psus-1', 'psus-2']) await api('setFastener', f, true);
      await api('togglePanel');
      await api('toggleLaid');
      await api('autoCable');
    }
    if (s.items) await page.evaluate((its) => { const g = window.__game.game; its.forEach(([kind, x, y, z, rotY], i) => g.carry.addItem({ id: `look${Math.random()}${i}`, kind, x, y, z, rotY: rotY ?? 0 }, false)); }, s.items);
    for (const [fn, ...args] of s.do ?? []) await api(fn, ...args);
    if (s.eval) await page.evaluate((code) => new Function('g', code)(window.__game.game), s.eval);
    await page.waitForTimeout(s.wait ?? 1500);
    await page.screenshot({ path: `tests/out/${prefix}${s.name}.png` });
    console.log(`tests/out/${prefix}${s.name}.png`, JSON.stringify(await api('renderInfo')));
  }
} finally {
  await browser.close();
  await server.close();
}
process.exit(bad ? 1 : 0);
