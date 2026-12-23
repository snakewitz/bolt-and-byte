// Reachability audit: node tests/reach.mjs [pcs per worker]   (needs an up-to-date `npx vite build`)
// Random customer PCs; every screw must be visible AND clickable from several camera angles, every part removable once its screws are out.
import { chromium } from 'playwright-core';
import { preview } from 'vite';

const N = Number(process.argv[2] ?? 8);
const server = await preview({ preview: { port: 4200 + Math.floor(Math.random() * 600), open: false } });
const audit = (only) => {
  const g = window.__game.game;
  const V = g.camera.position.constructor;
  const T = g.interaction.raycaster.constructor;
  const view = g.buildView;
  const out = [];
  g.scene.updateMatrixWorld(true);
  const solid = [];
  g.machine.tilt.traverse((o) => {
    let vis = true;
    for (let p = o; p; p = p.parent) if (!p.visible) vis = false;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (o.isMesh && vis && m.visible !== false && (!m.transparent || m.opacity > 0.6)) solid.push(o);
  });
  const rc = new T();
  const pool = [...g.interaction.entries.values()].flatMap((e) => e.meshes);
  // what a click at this ray would hit, like Game.frame decides it
  const click = (ray, closed) => {
    const h = view.pick(ray, closed);
    rc.ray.copy(ray); rc.far = 14;
    const e = rc.intersectObjects(pool, false)[0];
    return e && (!h || e.distance < h.dist) ? { kind: 'other', id: e.object.userData.interactableId } : h;
  };
  const dirs = (n) => {
    const u = Math.abs(n.y) > 0.9 ? new V(1, 0, 0) : new V(0, 1, 0);
    const s = new V().crossVectors(n, u).normalize(), t = new V().crossVectors(n, s);
    return [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45], [0.35, 0.35], [-0.35, 0.35], [0.35, -0.35], [-0.35, -0.35]].map(([a, b]) => n.clone().addScaledVector(s, a).addScaledVector(t, b).normalize());
  };
  // steeper looks from the open side of the case, for screws inside
  const side = new V(-1, 0, 0).transformDirection(view.group.matrixWorld), up = new V(0, 1, 0).transformDirection(view.group.matrixWorld);
  const more = (n) => [[0.9, 0], [1.6, 0], [2.6, 0], [1.6, 0.5], [1.6, -0.5]].map(([a, b]) => n.clone().addScaledVector(side, a).addScaledVector(up, b).normalize());
  const closed = g.machine.panelClosed;
  for (const [id, f] of view.fastenerPos) {
    if (!view.visuals.get(id).tight || f.type === 'standoff' || (only && !only.includes(f.requires))) continue;
    const vis = view.visuals.get(id).mesh;
    const outside = view.outsideProxies.some((p) => p.userData.fastenerId === id);
    if (closed && !outside) continue;
    const n = new V(...f.axis).transformDirection(view.group.matrixWorld);
    const at = vis.getWorldPosition(new V()).addScaledVector(n, 0.001);
    let seen = 0, hit = 0;
    const why = {};
    for (const d of [...dirs(n), ...more(n)]) {
      const ray = { origin: at.clone().addScaledVector(d, 0.5), direction: d.clone().negate() };
      rc.ray.origin.copy(ray.origin); rc.ray.direction.copy(ray.direction); rc.far = 14;
      const r = rc.ray.clone();
      const first = rc.intersectObjects(solid, false)[0];
      if (first && (first.object === vis || first.distance > 0.4965)) seen++;
      else if (first) { let nm = first.object.name; for (let p = first.object; p && !nm; p = p.parent) nm = p.name || p.userData.slotId; why['behind ' + (nm || first.object.material.name || first.object.geometry.type) + ' ' + Math.round((0.5 - first.distance) * 1000) + 'mm'] = 1; }
      const h = click(r, closed);
      if (h && h.kind === 'fastener' && h.id === id) hit++;
      else why['click ' + (h ? h.kind + ':' + h.id : 'nothing')] = 1;
    }
    if (seen < 2 || hit < 2) out.push(`${closed ? 'closed' : 'open'} ${id} seen ${seen}/14 hit ${hit}/14 ${Object.keys(why).slice(0, 5).join('; ')}`);
  }
  return out;
};
/** From how many looks at the box around `slot` does a click land on it? kind: 'part' (take it out) or 'slot' (put `held` back in). */
const clicks = ([slot, kind, held]) => {
  const g = window.__game.game, view = g.buildView, V = g.camera.position.constructor;
  g.build.sync('hand');
  g.scene.updateMatrixWorld(true);
  const pts = [];
  if (kind === 'part') {
    const p = new V();
    view.partObject(slot).traverse((o) => {
      const a = o.isMesh && o.geometry.getAttribute('position');
      if (a) for (let i = 0; i < a.count; i += Math.max(1, Math.floor(a.count / 12))) pts.push(o.localToWorld(p.fromBufferAttribute(a, i)).clone());
    });
  } else {
    const box = view.slotProxies.find((o) => o.userData.slotId === slot);
    if (!box) return 0;
    for (const x of [-0.3, 0, 0.3]) for (const y of [-0.3, 0, 0.3]) for (const z of [-0.3, 0, 0.3]) pts.push(box.localToWorld(new V(x, y, z)));
  }
  let n = 0;
  for (const [y, z] of [[0, 0], [0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) {
    const d = new V(1, y, z).normalize().transformDirection(view.group.matrixWorld);
    for (const at of pts) {
      const ray = g.interaction.raycaster.ray.clone();
      ray.direction.copy(d); ray.origin.copy(at).addScaledVector(d, -0.6);
      const h = view.pick(ray, false, held);
      if (h && h.kind === kind && h.id === slot && ++n >= 5) return n;
    }
  }
  return n;
};
const worker = async (xp) => {
  const browser = await chromium.launch({ executablePath: process.env.PW_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage({ viewport: { width: 240, height: 135 } });
  page.on('pageerror', (e) => console.log('PAGE ERROR', String(e)));
  await page.addInitScript(() => localStorage.setItem('bolt-and-byte:settings', JSON.stringify({ quality: 'low' })));
  await page.goto(server.resolvedUrls.local[0] + '?flags=testPc', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__game?.ready === true, null, { timeout: 60000 });
  const api = (fn, ...a) => page.evaluate(([f, x]) => window.__game.game.testApi[f](...x), [fn, a]);
  await api('start'); await api('instant', true); await api('teleport', 1.0, -1.5, 0, -0.2);
  await page.evaluate((x) => { const g = window.__game.game; g.state.xp = x; g.state.esdOn = true; }, xp);
  const res = [];
  for (let i = 0; i < N; i++) {
    await api('clearBench');
    await page.evaluate(() => { window.__game.game.jobs.emptyFor = 9; });
    await page.waitForFunction(() => window.__game.game.testApi.jobInfo().caseOnBench, null, { timeout: 20000 });
    if (i === 0) await api('enterBench');
    await page.waitForTimeout(350);
    const name = await page.evaluate(() => { const g = window.__game.game; return `${g.state.job.pc}, ${g.state.parts[g.state.build.mounts.cooler].defId}, ${g.state.parts[g.state.build.mounts.mobo].defId}`; });
    const bad = [];
    if (await page.evaluate(() => window.__game.game.machine.panelClosed)) bad.push(...(await page.evaluate(audit)));
    await api('setFastener', 'thumb-0', false); await api('setFastener', 'thumb-1', false);
    await api('togglePanel'); await page.waitForTimeout(350);
    // take the PC apart like a player: a part comes out only when each of its screws can be seen and clicked right now
    for (let round = 0; round < 8; round++) {
      const left = await page.evaluate(() => Object.keys(window.__game.game.state.build.mounts));
      if (!left.length) break;
      const stuck = await page.evaluate(audit, left);
      const [taken, notes] = await page.evaluate(([left, stuck, src]) => {
        const clicks = new Function(`return ${src}`)();
        const notes = [];
        const g = window.__game.game, b = g.state.build;
        const req = (line) => g.buildView.fastenerPos.get(line.split(' ')[1]).requires;
        const blocked = new Set(stuck.map(req));
        const screws = [...g.buildView.fastenerPos.values()];
        let n = 0;
        for (const s of left) {
          if (blocked.has(s)) continue;
          for (const f of screws) if (f.requires === s) g.testApi.setFastener(f.id, false);
          const can = !Object.keys(b.mounts).some((k) => (s === 'cpu' && k === 'cooler') || (s === 'mobo' && /^(cpu|cooler|dimm|pcie|m2)/.test(k)));
          if (can && clicks([s, 'part', null]) < 5) { notes.push(`${s} cannot be clicked`); continue; }
          const cat = b.mounts[s] && g.models && g.state.parts[b.mounts[s]].defId;
          g.testApi.removeFrom(s);
          if (!b.mounts[s] && clicks([s, 'slot', { cpu: 'cpu', cooler: 'cooler', mobo: 'motherboard', psu: 'psu', 'pcie-0': 'gpu' }[s] ?? (s.startsWith('dimm') ? 'ram' : s.startsWith('fan') ? 'fan' : 'storage')]) < 5) notes.push(`${s} (${cat}) cannot be put back`);
          if (!b.mounts[s]) { n++; if (g.state.heldId) g.carry.removeItem(g.state.heldId); }
        }
        return [n, notes];
      }, [left, stuck, clicks.toString()]);
      bad.push(...notes);
      if (!taken) { bad.push(`stuck: ${left.join(', ')}`, ...stuck); break; }
      await page.waitForTimeout(150);
    }
    await api('togglePanel');
    res.push([name, bad]);
  }
  await browser.close();
  return res;
};
const all = (await Promise.all([worker(0), worker(150), worker(900)])).flat();
await server.close();
const bad = all.filter(([, b]) => b.length);
for (const [n, b] of bad) console.log(`${n}\n  ${b.join('\n  ')}`);
console.log(`${all.length} PCs checked, ${bad.length} with problems`);
process.exit(bad.length ? 1 : 0);
