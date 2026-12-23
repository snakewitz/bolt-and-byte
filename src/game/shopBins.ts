import * as THREE from 'three';
import { Builder, swatch, type Swatch } from './models/atlas';
import { font, rng, type Draw, type ShopPens } from './shopShapes';

/** Closed storage boxes and the wall cabinet (kept low-poly on purpose), and loose small parts for the drawers on the left wall. */
export type Content = 'screws' | 'ties' | 'sata' | 'brackets' | 'pads' | 'spacers';

export const tag = (text: string, color = '#d9822b'): Draw => (g, w, h) => {
  g.fillStyle = '#f7f5ee';
  g.fillRect(0, 0, w, h);
  g.fillStyle = color;
  g.fillRect(0, 0, 7, h);
  g.fillStyle = '#16181c';
  font(g, Math.round(h * 0.62));
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2 + 3, h / 2 + 1, w - 14);
};

/** Fill a w x d area (origin = its center at the bin floor) with loose parts, heaped up to about `h`. */
export function fill(kind: Content, w: number, d: number, h: number, seed: number, max = 24): Builder {
  const b = new Builder();
  const r = rng(seed * 971 + 13);
  const zinc = swatch(0xc4c9d0, 0.3, 0.9);
  const blk = swatch(0x17181b, 0.6);
  const heap = (n: number, base: Swatch, one: (i: number, x: number, y: number, z: number, a: number) => void): void => {
    // a dull core below, single parts on top: looks full without thousands of screws
    b.add(new THREE.SphereGeometry(1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(w * 0.53, h * 0.62, d * 0.53), base, 0, 0, 0);
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * w * 0.86;
      const z = (r() - 0.5) * d * 0.86;
      const e = Math.max(0, 1 - (x / (w * 0.53)) ** 2 - (z / (d * 0.53)) ** 2);
      one(i, x, Math.sqrt(e) * h * 0.72 + r() * h * 0.08, z, r() * Math.PI * 2);
    }
  };
  const n = Math.round(Math.min(max, (w * d) / 0.00018));
  const cyl = (rad: number, len: number, s: Swatch, seg: number, x: number, y: number, z: number, a: number, tilt: number): Builder => b.add(new THREE.CylinderGeometry(rad, rad, len, seg), s, x, y, z, Math.PI / 2 + tilt, a);
  switch (kind) {
    case 'screws':
      heap(n, swatch(0x858b94, 0.45, 0.7), (i, x, y, z, a) => {
        const s = i % 5 === 0 ? blk : zinc;
        const t = (r() - 0.5) * 1.1;
        cyl(0.0019, 0.013, s, 6, x, y, z, a, t);
        const k = 0.0072;
        b.add(new THREE.CylinderGeometry(0.0038, 0.0028, 0.0028, 8), s, x + Math.sin(a) * Math.cos(t) * k, y - Math.sin(t) * k, z + Math.cos(a) * Math.cos(t) * k, Math.PI / 2 + t, a);
      });
      break;
    case 'spacers':
      heap(n, swatch(0x6d727a, 0.5, 0.7), (_, x, y, z) => b.add(new THREE.TorusGeometry(0.0052, 0.0016, 4, 10).scale(1, 1, 2.2), swatch(0xeceff1, 0.5), x, y, z, (r() - 0.5) * 1.6 + 0.6, r() * 3));
      break;
    case 'ties': {
      const cols = [0x1b1c20, 0xeceff1];
      for (let i = 0; i < 26; i++) {
        const x = ((i % 13) / 12 - 0.5) * w * 0.8 + (r() - 0.5) * 0.006;
        const s = swatch(cols[i % 13 < 7 ? 0 : 1]!, 0.45);
        const y = h * 0.5 + r() * h * 0.45;
        b.box(0.0046, 0.0014, d * 0.92, s, x, y, 0, 0, (r() - 0.5) * 0.16, (r() - 0.5) * 0.2);
        b.box(0.0082, 0.0058, 0.008, s, x, y + 0.001, d * 0.44, 0);
      }
      for (const s of [-1, 1]) b.box(w * 0.38, h * 0.5, d * 0.88, swatch(s < 0 ? 0x24262b : 0xdfe2e4, 0.6), s * w * 0.21, h * 0.27, 0, 0.006);
      break;
    }
    case 'sata':
      for (let i = 0; i < 5; i++) {
        const s = swatch([0xb3261e, 0x1b1c20, 0x2f6bb0][i % 3]!, 0.5);
        const x = ((i + 0.5) / 5 - 0.5) * w * 0.9;
        const R = Math.min(d * 0.38, h * 0.62);
        for (let k = 0; k < 3; k++) b.add(new THREE.TorusGeometry(R - k * 0.004, 0.0032, 5, 20).scale(1, 1, 1.4), s, x + (k - 1) * 0.004, R + 0.006, 0, 0, Math.PI / 2 + (r() - 0.5) * 0.3);
        b.box(0.012, 0.014, 0.024, blk, x + 0.002, R * 2 + 0.002, R * 0.4, 0.001);
        b.box(0.01, 0.016, 0.012, swatch(0xf2c230, 0.6), x, 0.012 + R * 0.2, R + 0.002, 0.001);
      }
      break;
    case 'brackets':
      for (let i = 0; i < 9; i++) {
        const z = -d * 0.42 + i * d * 0.1;
        for (const s of [-1, 1]) {
          b.box(0.019, h * 0.95, 0.0012, zinc, s * w * 0.3 + (r() - 0.5) * 0.02, h * 0.48, z, 0, -0.12);
          b.box(0.019, 0.0012, 0.011, zinc, s * w * 0.3 + (r() - 0.5) * 0.004, h * 0.96, z - 0.012, 0, -0.12);
          b.box(0.024, h * 0.8, 0.0012, i % 2 ? blk : zinc, s * w * 0.1, h * 0.41, z + 0.006, 0, -0.12);
        }
      }
      break;
    case 'pads':
      for (let i = 0; i < 7; i++) {
        b.box(w * 0.4, 0.002, d * 0.7, swatch([0x7fb7d9, 0xe3a5b8, 0xb9c0c7][i % 3]!, 0.8), -w * 0.23 + r() * 0.008, h * 0.35 + i * 0.006, (r() - 0.5) * 0.02, 0, 0.1, (r() - 0.5) * 0.3);
        b.box(w * 0.36, h * 0.8, 0.003, swatch(i % 2 ? 0xd8dde1 : 0x9aa7b5, 0.25, 0.4), w * 0.23, h * 0.42, -d * 0.35 + i * 0.022, 0.001, -0.18);
      }
      b.box(w * 0.42, h * 0.32, d * 0.74, swatch(0xc7a57a, 0.9), -w * 0.23, h * 0.17, 0, 0.002);
      break;
  }
  return b;
}

/** Closed plastic box with a clipped-on lid, bottom center at the origin, label side = +z. About a dozen plain boxes. */
export function storageBox(w: number, h: number, d: number, color: number): Builder {
  const b = new Builder();
  const body = swatch(color, 0.5);
  const lid = swatch(0x23272e, 0.55);
  const lh = 0.026;
  b.box(w - 0.016, h - lh, d - 0.016, body, 0, (h - lh) / 2, 0, 0.006);
  b.box(w - 0.004, 0.012, d - 0.004, body, 0, h - lh - 0.004, 0, 0.002); // rim
  b.box(w, lh, d, lid, 0, h - lh / 2, 0, 0.005);
  b.box(w * 0.8, 0.005, d * 0.72, lid, 0, h + 0.0015, 0, 0.002);
  for (const s of [-1, 1]) b.box(0.034, 0.042, 0.007, lid, s * w * 0.32, h - 0.036, d / 2, 0.002); // clips
  return b;
}

/** Storage box with its label card, bottom center at (x, y, z), rotated around Y. */
export function labeledBox(p: ShopPens, o: { w: number; h: number; d: number; x: number; y: number; z: number; ry?: number; color: number; text: string }): void {
  const ry = o.ry ?? 0;
  p.loose.merge(storageBox(o.w, o.h, o.d, o.color), o.x, o.y, o.z, 0, ry);
  const off = o.d / 2 - 0.0072;
  const lw = o.w * 0.56;
  const lh = Math.min(0.042, o.h * 0.24);
  p.prints.face(`box-${o.text}`, 112, Math.round((112 * lh) / lw), tag(o.text), lw, lh, o.x + Math.sin(ry) * off, o.y + o.h * 0.4, o.z + Math.cos(ry) * off, { ry });
}

const ON_RAIL: [string, number][] = [['SCREWS', 0x2f6bb0], ['STANDOFFS', 0x2f6bb0], ['FUSES', 0xd9822b], ['LEDS', 0xd9822b], ['CLIPS', 0x2e7d4f], ['CABLE TIES', 0x2e7d4f]];

/** Steel wall cabinet with three doors, and a shelf of storage boxes below. Center (x, y), back at z = zb, 1.5 x 0.75 x 0.2 m. */
export function wallCabinet(p: ShopPens, x: number, y: number, zb: number): void {
  const b = p.b;
  const steel = swatch(0x3a4049, 0.45, 0.4);
  const door = swatch(0x4a7d68, 0.4, 0.15);
  const chrome = swatch(0xc4c9d0, 0.3, 0.9);
  const W = 1.5;
  const H = 0.42;
  const D = 0.18;
  const cy = y + 0.375 - H / 2;
  b.box(W, H, D, steel, x, cy, zb + D / 2, 0.004);
  const dw = (W - 0.03) / 3;
  for (let i = 0; i < 3; i++) {
    const cx = x + (i - 1) * dw;
    const f = zb + D + 0.006;
    b.box(dw - 0.008, H - 0.03, 0.014, door, cx, cy, f, 0.004);
    const side = i === 2 ? -1 : 1;
    b.box(0.012, 0.13, 0.012, chrome, cx + side * (dw / 2 - 0.035), cy, f + 0.02, 0.003);
    for (const k of [-1, 1]) b.box(0.01, 0.01, 0.018, chrome, cx + side * (dw / 2 - 0.035), cy + k * 0.05, f + 0.012, 0);
    for (let k = 0; k < 4; k++) b.box(0.14, 0.005, 0.002, swatch(0x14161a, 0.8), cx, cy + H / 2 - 0.05 - k * 0.013, f + 0.0066, 0);
    p.prints.face(`cab-${i}`, 128, 34, tag(['ELECTRONICS', 'SMALL PARTS', 'SUPPLIES'][i]!, '#2f6bb0'), 0.16, 0.0425, cx, cy + 0.02, f + 0.0076);
  }
  // shelf on two brackets
  const sy = y - 0.335;
  b.box(W, 0.012, 0.19, steel, x, sy - 0.006, zb + 0.095, 0.002);
  b.box(W, 0.022, 0.006, steel, x, sy + 0.005, zb + 0.189, 0.002);
  for (const s of [-1, 1]) b.box(0.02, 0.028, 0.16, steel, x + s * 0.6, sy - 0.026, zb + 0.08, 0.002);
  ON_RAIL.forEach(([text, color], i) => labeledBox(p, { w: 0.226, h: 0.19, d: 0.165, x: x + (i - 2.5) * 0.246, y: sy, z: zb + 0.09, color, text }));
}
