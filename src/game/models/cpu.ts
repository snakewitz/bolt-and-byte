import * as THREE from 'three';
import type { CpuDef } from '../../sim/parts/types';
import { swatch } from './atlas';
import { C, smd } from './boardParts';
import { fit, MM, Plan, Print, rectPts, seeded } from './partKit';

/** CPU native pose (mm): green substrate at the bottom, nickel heat spreader on +y, pins or contact pads on -y. */
export function buildCpu(d: CpuDef): THREE.Group {
  const g = new THREE.Group();
  const w = d.size[0] * 1000, dd = d.size[2] * 1000, H = d.size[1] * 1000;
  const p = new Plan(0, -d.size[1] / 2, 0);
  const pga = d.socket === 'AM4', am5 = d.socket === 'AM5';
  const x = w / 2, z = dd / 2;
  const nickel = swatch(0xa4a8ae, 0.33, 0.9);
  // substrate with the key notches (Intel) or cut corners (AMD)
  const sub: [number, number][] = d.socket === 'LGA1700'
    ? [[-x, -z], [-x + 13, -z], [-x + 13, -z + 1.2], [-x + 15, -z + 1.2], [-x + 15, -z], [x, -z], [x, z], [-x + 15, z], [-x + 15, z - 1.2], [-x + 13, z - 1.2], [-x + 13, z], [-x, z]]
    : rectPts(0, 0, w, dd, 0.8);
  p.slab(sub, 1.2, swatch(am5 ? 0x1d4a34 : 0x2a6b43, 0.45));
  p.slab([[-x + 0.8, -z + 0.8], [-x + 4, -z + 0.8], [-x + 0.8, -z + 4]], 0.08, C.gold(), 1.2);
  // heat spreader: glued flange, then the raised lid
  if (am5) {
    // eight-legged lid with capacitors in the gaps
    const a = 17.4, b = 13.6, n = 5.4;
    p.slab([[-a, -a], [-n - 4, -a], [-n - 4, -b], [-n, -b], [-n, -a], [n, -a], [n, -b], [n + 4, -b], [n + 4, -a], [a, -a], [a, -n - 4], [b, -n - 4], [b, -n], [a, -n], [a, n], [b, n], [b, n + 4], [a, n + 4],
      [a, a], [n + 4, a], [n + 4, b], [n, b], [n, a], [-n, a], [-n, b], [-n - 4, b], [-n - 4, a], [-a, a], [-a, n + 4], [-b, n + 4], [-b, n], [-a, n], [-a, -n], [-b, -n], [-b, -n - 4], [-a, -n - 4]], 1.7, nickel, 1.3, 0.35);
    p.slab(rectPts(0, 0, 31.5, 31.5, 2.2), H - 2.6, nickel, 2.6, 0.5);
    const q = new Plan(0, -d.size[1] / 2 + 0.0012, 0);
    for (const s of [-1, 1]) for (const t of [-1, 1]) for (let i = 0; i < 2; i++) {
      smd(q, s * (n + 1.2 + i * 1.7), t * 15.6, true, 'c');
      smd(q, t * 15.6, s * (n + 1.2 + i * 1.7), false, 'c');
    }
    p.b.merge(q.b);
  } else {
    const fw = pga ? 38 : 37, fd = pga ? 38 : 30;
    p.slab(rectPts(0, 0, fw, fd, 1.4), 1.5, nickel, 1.3, 0.35);
    p.slab(pga ? rectPts(0, 0, 34.5, 34.5, 2.4) : [[-16, -13], [16, -13], [17, -12], [17, 12], [16, 13], [-16, 13], [-17, 12], [-17, 4], [-18, 3], [-18, -3], [-17, -4], [-17, -12]], H - 2.4, nickel, 2.4, 0.5);
  }
  const pr = new Print(1024, 512);
  const lid = pr.cell(0, 0, 512, pga || am5 ? 512 : 400, (c, cw, ch) => engrave(c, cw, ch, d));
  const lw = pga ? 32 : am5 ? 29 : 31;
  pr.up(lid, lw * MM, (lw * (pga || am5 ? 1 : 400 / 512) * (pga || am5 ? 1 : 0.98)) * MM, 0, (H / 2 + 0.06) * MM, 0);
  // underside
  if (pga) {
    const n = 27, pitch = 1.38;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      if (Math.abs(i - 13) < 4 && Math.abs(j - 13) < 4) continue;
      if (i < 1 && j < 1) continue; // missing pins mark the key corner
      const pin = new THREE.CylinderGeometry(0.00024, 0.00024, 0.002, 4, 1, true);
      p.b.add(pin, C.gold(), (i - 13) * pitch * MM, (-H / 2 - 1) * MM, (j - 13) * pitch * MM);
    }
  } else {
    const pads = pr.cell(512, 0, 512, 512, (c, cw) => {
      c.fillStyle = am5 ? '#1d4a34' : '#2a6b43';
      c.fillRect(0, 0, cw, cw);
      const n = 40, q = cw / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        if (Math.abs(i - 19.5) < 6 && Math.abs(j - 19.5) < 5) continue;
        c.fillStyle = (i + j) % 2 ? '#dcb45a' : '#cba148';
        c.fillRect(i * q + q * 0.16, j * q + q * 0.2, q * 0.68, q * 0.6);
      }
    });
    pr.quad(pads, (w - 2) * MM, (dd - 2) * MM, 0, (-H / 2 - 0.05) * MM, 0, Math.PI / 2);
    for (let i = 0; i < 12; i++) p.bit(1.8, 0.5, 1, i % 3 ? C.mlcc() : C.resistor(), -4 + (i % 4) * 2.7, -2.4 + Math.floor(i / 4) * 2.4, -0.5);
  }
  g.add(p.b.build(true), pr.build(0.45, 0.75));
  return g;
}

/** Laser engraving on the lid. */
function engrave(c: CanvasRenderingContext2D, w: number, h: number, d: CpuDef): void {
  const r = seeded(d.id);
  c.fillStyle = '#a4a8ae';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '60,62,68'},0.05)`; c.fillRect(r() * w - 60, r() * h, 60 + r() * 240, 1); }
  c.fillStyle = '#2c2f35';
  const code = `${Math.floor(r() * 9000) + 1000}PGT ${Math.floor(r() * 90000) + 10000}`;
  if (d.brand === 'AMD') {
    const [a, b, ...rest] = d.model.split(' ');
    fit(c, 'AMD', w * 0.1, h * 0.17, 58, w * 0.4, 'left');
    fit(c, (a ?? '').toUpperCase(), w * 0.1, h * 0.38, 104, w * 0.8, 'left');
    fit(c, `${b ?? ''} ${rest.join(' ')}`, w * 0.1, h * 0.58, 70, w * 0.8, 'left');
  } else {
    fit(c, 'intel', w * 0.09, h * 0.2, 74, w * 0.5, 'left');
    fit(c, 'CORE', w * 0.09, h * 0.4, 46, w * 0.5, 'left', '');
    fit(c, d.model.replace(/^Core /, ''), w * 0.09, h * 0.61, 84, w * 0.8, 'left');
  }
  fit(c, `${d.cores}C/${d.threads}T  ${d.boostGhz.toFixed(1)}GHz  ${d.socket}`, w * 0.09, h * 0.77, 30, w * 0.62, 'left', '');
  fit(c, code, w * 0.09, h * 0.87, 28, w * 0.6, 'left', '');
  for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) if (r() > 0.45 || !i || !j) c.fillRect(w * 0.76 + i * 6, h * 0.75 + j * 6 * (h / w), 5.4, 5);
}
