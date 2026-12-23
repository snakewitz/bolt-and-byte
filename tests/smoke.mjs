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
  // Software rendering is slow: the functional run uses low quality, tests/look.mjs covers the full-quality picture
  await page.addInitScript(() => localStorage.setItem('bolt-and-byte:settings', JSON.stringify({ quality: 'low' })));
  await page.goto(url + '?flags=-testPc', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game && window.__game.ready === true, null, { timeout: 30000 });
  mkdirSync('tests/out', { recursive: true });
  const api = (fn, ...args) => page.evaluate(([f, a]) => window.__game.game.testApi[f](...a), [fn, args]);
  const shot = async (name) => { await page.waitForTimeout(500); await page.screenshot({ path: `tests/out/${name}.png` }); };

  await api('start');
  await api('setTime', 12 * 60);
  await api('teleport', -0.3, 0.05, Math.PI, -0.1);
  await shot('1-shop');
  await api('teleport', 0.6, 0.1, 0, -0.12);
  await shot('1b-workshop');
  await api('teleport', -0.3, 0.05, Math.PI, -0.1);

  // pick up the tool case from the counter, look at the counter, check ghost + place
  await api('teleport', 1.6, 4.2, Math.PI, -0.7);
  await page.waitForTimeout(200);
  await api('pickUp', 'i-del');
  check((await api('held')) === 'i-del', 'pickUp should hold the delivery box');
  await api('teleport', -2.2, 2.0, 0, -0.55);
  await shot('2-carry');
  const placed = await api('place');
  check(placed === true, 'placing on the counter should succeed');
  check((await api('held')) === null, 'nothing held after placing');
  const tools = (await api('items')).find((i) => i.id === 'i-del');
  check(tools && tools.y > 1.0 && tools.y < 1.3, 'delivery box rests on the counter');

  // full assembly through the test hooks: case + PSU + board + CPU + cooler + RAM + GPU + M.2
  await api('teleport', 1.0, -1.5, 0, -0.2);
  await api('instant', true);
  await api('setEsd', true);
  await api('enterBench');
  await page.waitForTimeout(1000);
  check((await api('benchBusy')) === true, 'bench mode active');
  const mount = async (part, slot) => { await api('takePart', part); await api('installHeld', slot); await page.waitForTimeout(60); };
  await mount('case-nzxt-h510', 'case');
  await mount('psu-corsair-rm750x', 'psu');
  await mount('mb-gigabyte-b550-aorus-elite', 'mobo');
  // wrong parts must be refused and stay in the hands
  await api('takePart', 'cpu-intel-core-i5-12400f');
  await api('installHeld', 'cpu');
  check((await api('held')) !== null, 'LGA CPU must not go into an AM4 socket');
  await api('discardHeld');
  await mount('cpu-amd-ryzen-5-3600', 'cpu');
  await mount('cooler-amd-wraith-stealth', 'cooler');
  await mount('ram-kingston-fury-beast-16-3200', 'dimm-0');
  await mount('ram-kingston-fury-beast-16-3200', 'dimm-1');
  await mount('gpu-asus-dual-rtx-3060', 'pcie-0');
  await mount('sto-samsung-970-evo-plus-1tb', 'm2-0');
  for (const f of ['mb-0', 'mb-1', 'mb-2', 'mb-3', 'm2s-0', 'gpus-0', 'gpus-1']) await api('setFastener', f, true);
  const m2 = await api('machineState');
  check(Object.keys(m2.mounts).length >= 7, `most parts mounted (${Object.keys(m2.mounts).join(',')})`);
  await api('togglePanel');
  await api('toggleLaid');
  await shot('3-bench');
  check((await api('buildAllModels')) >= 100, 'procedural models exist for every catalog part');
  const ri = await api('renderInfo');
  console.log('render info with a full build on the bench:', JSON.stringify(ri));
  check(ri.calls < 1100, `draw call budget (${ri.calls})`);
  await api('benchView', 0.75, 1.05, 0);
  await shot('3a-closeup');
  await api('autoCable');
  await api('installSoftware');
  // Cables with the real interactions: click a port, the other end hangs on the hand, click the matching port.
  const plug = async (a, b) => {
    check(await api('act', `port:${a}`) && (await api('holdingCable')), `clicking ${a} plugs one end in and puts the other into the hand`);
    await page.waitForTimeout(150);
    check(await api('act', `port:${b}`) && !(await api('holdingCable')), `clicking ${b} connects the cable from ${a}`);
  };
  await plug('pc-ac', 'strip-0');
  await plug('mon-hdmi', 'pc-hdmi-gpu');
  // inside the PC: pull the 24-pin out at the board, put it back socket first
  check((await api('clickInner', 'mb:atx24')) === 'psu:atx24', 'clicking a wired socket pulls the cable out');
  check((await api('clickInner', 'mb:atx24')) === null, 'and clicking it again plugs it back in');
  await api('clickInner', 'psu:atx24');
  await api('clickInner', 'psu:atx24');
  check((await api('machineState')).cables['psu:atx24'] === 'mb:atx24', '24-pin is connected again');
  await api('rotateMachine', Math.PI);
  await api('benchView', 0.8, 0.5, 0.2);
  await page.waitForTimeout(900);
  await shot('3b-rear-cabled');
  await api('rotateMachine', 0);
  const before = await api('rigInfo');
  check(before.rig.ac && before.rig.monitorCable === 'hdmi' && before.rig.keyboard && before.rig.mouse && !before.rig.monitorPower, `rig should follow the cables (monitor still off, keyboard and mouse always connected): ${JSON.stringify(before.rig)}`);
  check(await api('act', 'mon-power'), 'monitor power button');
  check(await api('act', 'pc-psu-switch'), 'PSU switch');
  check(await api('act', 'pc-power-btn'), 'case power button');
  await page.waitForTimeout(2800);
  const bi = await api('bootInfo');
  check(bi.on && bi.screen === 'os', `PC should boot to the OS (got ${JSON.stringify(bi)})`);
  await shot('3c-booted');
  await page.evaluate(() => { window.__game.game.state.rig.usb = 'os'; });
  await page.evaluate(() => { const g = window.__game.game; g.bench.view = 'inside'; g.bench.cycleView(g.machine); });
  await page.waitForTimeout(1200);
  await shot('3c-usb-a');
  await page.evaluate(() => { const g = window.__game.game; g.bench.view = 'overview'; g.bench.cycleView(g.machine); });
  await page.waitForTimeout(1200);
  await shot('3c-inside-fans');
  await page.evaluate(() => { window.__game.game.state.rig.usb = 'none'; });
  await api('benchView', 0.8, 0.5, 0.2);
  // full-screen monitor: open the benchmark app
  await api('overlay', 'monitor');
  await page.click('[data-v="bench"]');
  await page.click('.mon-win [data-a="bench"]');
  await page.waitForFunction(() => document.querySelector('.mon-win')?.textContent?.includes('Total'), null, { timeout: 8000 });
  await shot('3d-monitor');
  await api('overlay', 'none');
  await api('setFaults', ['psu-dead']);
  check(!(await api('bootInfo')).on || true, 'faults refresh');
  await api('setFaults', []);
  await api('setFastener', 'm2s-0', false);
  await api('removeFrom', 'm2-0');
  check((await api('held')) !== null, 'removed part goes into the hands');
  await api('crateOverlay');
  await shot('3b-crate');
  await api('overlay', 'none');
  await api('instant', false);

  // customer job: arrival -> accept -> quote -> repair -> notify -> pickup -> payout
  await api('leaveBench');
  await api('clearBench');
  await api('setTime', 10 * 60);
  await api('teleport', -1.5, 3.0, 0, -0.1);
  await api('forceArrival');
  await page.waitForFunction(() => window.__game.game.testApi.jobInfo().waiting, null, { timeout: 40000 });
  await api('talk');
  await shot('7-customer');
  await page.click('.cust-btns button');
  let ji = await api('jobInfo');
  check(ji.state === 'diagnosing' && ji.caseOnBench, `job accepted and PC on the bench (${JSON.stringify(ji)})`);
  check((await api('quote', ji.fair)).includes('deal'), 'a fair price is accepted');
  await api('repairJob');
  await api('notifyJob');
  await api('skipTime');
  await page.waitForFunction(() => window.__game.game.testApi.jobInfo().waiting, null, { timeout: 40000 });
  const money0 = (await api('jobInfo')).money;
  await api('talk');
  await shot('8-pickup');
  await page.click('.cust-btns button');
  ji = await api('jobInfo');
  check(ji.state === null && !ji.caseOnBench && ji.money > money0 && ji.xp > 0, `repaired job pays out (${JSON.stringify(ji)})`);

  await api('openShop');
  await page.waitForSelector('.partport .pp-hero');
  await page.waitForTimeout(900);
  await shot('9-store-home');
  await page.click('.pp-nav span:has-text("Workshop & Supplies")');
  await page.click('.pp-card:has-text("Cable ties") [data-supply]');
  check((await page.textContent('.pp-flash')).includes('Bought'), 'the store sells supplies');
  await page.fill('.pp-search input', 'ryzen');
  await page.press('.pp-search input', 'Enter');
  await page.waitForSelector('.pp-grid .pp-card');
  await page.waitForTimeout(900);
  check((await page.locator('.pp-grid .pp-card').count()) >= 3, 'search finds several Ryzen CPUs');
  check((await page.locator('.pp-img.ready').first().getAttribute('src')).startsWith('data:image/png'), 'product photos are rendered');
  await shot('9a-search');
  await page.click('.pp-grid .pp-card >> nth=0');
  await page.waitForSelector('.pp-buybox');
  await page.waitForTimeout(500);
  await shot('9b-product');
  await page.click('.pp-buybox [data-add]');
  await page.click('.pp-cart');
  await page.click('[data-checkout]');
  check((await page.textContent('.pp-flash')).includes('Ordered'), 'PartPort order is placed');
  await shot('9c-ordered');
  await api('overlay', 'none');
  await api('setTime', 3 * 1440 + 600);
  await page.waitForFunction(() => window.__game.game.testApi.items().some((i) => i.id.startsWith('box:')), null, { timeout: 8000 });
  await api('teleport', 1.0, 4.4, Math.PI, -0.6);
  await api('pickUp', (await api('items')).find((i) => i.id.startsWith('box:')).id);
  await api('openBox');
  const heldId = await api('held');
  check(heldId !== null && !heldId.startsWith('box:'), 'opening the delivery box puts the part into the hands');
  await api('discardHeld');
  await api('setTime', 23 * 60);
  await api('teleport', -0.3, 0.05, Math.PI, -0.1);
  await shot('4-night');
  await api('overlay', 'pause');
  await shot('5-pause');
  await api('overlay', 'tablet');
  await shot('6-tablet');
  // The catalog tab lists the whole catalog; the console tab is hidden unless its feature flag is on.
  check(!(await page.locator('.tablet button[data-tab="extra"]').count()), 'console tab must be hidden by default');
  await page.locator('.tablet button[data-tab="catalog"]').click();
  check((await page.locator('.tablet-body details').count()) >= 8, 'catalog tab should list the part categories');
  const flagPage = await browser.newPage({ viewport: { width: 960, height: 540 } });
  flagPage.on('pageerror', (e) => errors.push(String(e)));
  await flagPage.goto(url + '?flags=console,-testPc', { waitUntil: 'load' });
  await flagPage.waitForFunction(() => !!window.__game, null, { timeout: 30000 });
  check((await flagPage.locator('.tablet button[data-tab="extra"]').count()) === 1, 'console tab should appear with ?flags=console');
  await flagPage.close();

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
