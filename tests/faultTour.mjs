// Plays every fault once in the real game: node tests/faultTour.mjs   (needs an up-to-date `npx vite build`)
// Prints what the player notices after switching on, and checks the new hands-on repairs and the test kit.
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const server = await preview({ preview: { port: 4300 + Math.floor(Math.random() * 600), strictPort: false, open: false } });
const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
let bad = 0;
const check = (ok, what) => { if (!ok) { bad++; console.log('FAIL', what); } };
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } });
  page.on('pageerror', (e) => { bad++; console.log('PAGE ERROR', String(e)); });
  await page.goto(server.resolvedUrls.local[0] + '?flags=-testPc');
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60000 });
  const out = await page.evaluate(async () => {
    const g = window.__game.game;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const rows = [];
    const fails = [];
    const ok = (v, what) => void (v || fails.push(what));
    g.testApi.start(); g.testApi.instant(true); g.testApi.teleport(1.0, -1.5, 0, -0.2); g.testApi.enterBench();
    g.audio.init();
    await wait(1500);
    let heard = [];
    const toast = g.hud.toast.bind(g.hud);
    g.hud.toast = (t) => { heard.push(t); toast(t); };
    const RIG = { ac: true, psuSwitch: true, monitorPower: true, monitorCable: 'hdmi', monitorPort: 'gpu', monitorSource: 'hdmi', usb: 'none', keyboard: true, mouse: true, lan: true };
    const run = () => { heard = []; Object.assign(g.state.rig, RIG); g.rig.refresh(); g.rig.press(); for (let i = 0; i < 90; i++) g.rig.update(0.1); };
    const all = ['cpu-pins', 'vrm-burnt', 'bulging-caps', 'cmos-battery', 'cpu-fan-unplugged', 'sata-data-missing', 'atx24-missing', 'fan-dead', 'xmp-unstable', 'os-corrupt', 'drivers-missing', 'malware', 'psu-dead', 'psu-weak', 'gpu-short', 'ram-bad', 'ram-loose', 'eps-missing', 'pcie-missing', 'paste-dried', 'dust', 'ssd-dead', 'fp-misplugged', 'gpu-artifacts', 'gpu-loose', 'disk-full', 'drive-worn', 'fan-rattle', 'cable-in-fan', 'coffee'];
    const fixed = () => g.jobs.repaired();
    for (const f of all) {
      g.testApi.faultPc(f, 1);
      ok(!fixed(), `${f}: broken at first`);
      ok(g.jobs.hintFaults()[0] === f, `${f}: hint`);
      run();
      rows.push(`${f}: ${g.rig.on ? g.rig.res.screen : 'does not run'} | ${heard.join(' / ')}`);
      await wait(60); // let it draw
      if (g.rig.on) g.rig.press();
      const lent = { 'psu-dead': 'psu', 'gpu-short': 'pcie-0', 'gpu-artifacts': 'pcie-0', 'ram-bad': 'dimm-0', 'gpu-loose': 'pcie-0' }[f];
      if (lent) {
        g.testApi.swapTest(lent);
        run();
        ok(heard.some((t) => t.includes('It works with your test')) === (f !== 'gpu-loose'), `${f}: verdict: ${heard.join(' / ')}`);
        ok(/still in the PC/.test((g.state.job.state = 'repairing', g.jobs.notify())), `${f}: test part must come out`);
        g.testApi.swapTest(lent);
        ok(fixed() === (f === 'gpu-loose'), `${f}: state after swapping back`);
      }
      if (f === 'coffee') {
        for (let i = 0; i < 5; i++) { ok(!fixed(), 'coffee gone too early'); g.build.secondary({ hit: { kind: 'part', id: 'mobo', dist: 1 } }); }
        ok(fixed(), 'coffee: wiped');
      }
      if (f === 'cable-in-fan') {
        g.machine.state.panelOff = true; g.machine.panelT = 1; g.state.ties = 20;
        await g.build.tidyAll();
        ok(fixed(), 'cable tied');
      }
      if (f === 'disk-full') {
        run(); g.rig.t = 9; g.setOverlay('monitor');
        const click = async (sel, ms) => { document.querySelector(sel).click(); await wait(ms); };
        await click('[data-v="disk"]', 2300);
        await click('[data-a="tidy"]', 2600);
        ok(fixed(), 'disk cleaned');
        g.setOverlay('none');
      }
    }
    return { rows, fails };
  });
  console.log(out.rows.join('\n'));
  for (const f of out.fails) check(false, f);
} finally {
  await browser.close();
  await server.close();
}
console.log(bad ? `${bad} problem(s)` : 'FAULT TOUR OK');
process.exit(bad ? 1 : 0);
