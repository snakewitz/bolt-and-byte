import * as THREE from 'three';
import { Builder, swatch, type Swatch } from './models/atlas';
import { fanFrameParts, heatsink } from './shopSmallParts';
import { extrude, font, geoOf, rng, type Draw, type Pt, type ShopPens } from './shopShapes';

/** Open stacking bins with real contents, and the small-parts drawer cabinet. */
export type Content = 'screws' | 'standoffs' | 'washers' | 'clips' | 'caps' | 'jumpers' | 'ties' | 'sata' | 'fans' | 'brackets' | 'pads' | 'sinks' | 'coins' | 'leds' | 'fuses' | 'spacers';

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

/** One stacking bin: floor center at the origin, open side = +z. */
export function bin(w: number, h: number, d: number, color: Swatch): Builder {
  const b = new Builder();
  const t = Math.max(0.0018, w * 0.012);
  const lip = h * 0.46;
  const f = d / 2;
  // side walls: high at the back, swept down to a low front lip
  const side: Pt[] = [[-f, 0], [f - 0.006, 0], [f, lip], [f - h * 0.14, lip], [f - h * 0.62, h], [-f, h]];
  for (const s of [-1, 1]) {
    b.add(extrude(side, t), color, s * (w / 2 - t / 2), 0, 0, 0, -Math.PI / 2);
    // rolled rim along the top edges
    const x = s * (w / 2 + t * 0.3);
    const seg = (a: Pt, c: Pt): void => {
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      b.box(t * 2.4, t * 1.6, len + t, color, x, (a[1] + c[1]) / 2, (a[0] + c[0]) / 2, 0, -Math.atan2(c[1] - a[1], c[0] - a[0]));
    };
    seg([-f, h], [f - h * 0.62, h]);
    seg([f - h * 0.62, h], [f - h * 0.14, lip]);
    seg([f - h * 0.14, lip], [f, lip]);
  }
  b.box(w, t, d - 0.006, color, 0, t / 2, -0.003, 0);
  b.box(w, h, t, color, 0, h / 2, -f + t / 2, 0);
  b.box(w, t * 1.8, t * 3, color, 0, h, -f + t, 0);
  b.box(w - t, lip, t, color, 0, lip / 2, f - 0.003 - t / 2, 0, Math.atan2(0.006, lip));
  b.box(w + t * 2, t * 1.8, t * 3, color, 0, lip, f - t * 0.6, 0);
  return b;
}

/** Fill a w x d area (origin = its center at the bin floor) with loose parts, heaped up to about `h`. */
export function fill(kind: Content, w: number, d: number, h: number, seed: number, max = 24): Builder {
  const b = new Builder();
  const r = rng(seed * 971 + 13);
  const zinc = swatch(0xc4c9d0, 0.3, 0.9);
  const brass = swatch(0xc99a3c, 0.32, 0.9);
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
    case 'standoffs':
      heap(n, swatch(0xa07c34, 0.45, 0.7), (_, x, y, z, a) => {
        cyl(0.0034, 0.012, brass, 6, x, y, z, a, (r() - 0.5) * 1.2);
        cyl(0.0018, 0.019, brass, 6, x, y, z, a, 0);
      });
      break;
    case 'washers':
    case 'spacers':
    case 'coins':
      heap(n, swatch(0x6d727a, 0.5, 0.7), (_, x, y, z) => b.add(new THREE.TorusGeometry(kind === 'coins' ? 0.004 : 0.0052, kind === 'coins' ? 0.004 : 0.0016, 4, 10).scale(1, 1, kind === 'spacers' ? 2.2 : 0.5), kind === 'spacers' ? swatch(0xeceff1, 0.5) : zinc, x, y, z, -Math.PI / 2 + (r() - 0.5), r() * 6));
      break;
    case 'caps':
      heap(n, swatch(0x232c50, 0.5), (i, x, y, z, a) => {
        const t = (r() - 0.5) * 1.4;
        const s = 0.0058;
        cyl(0.0042, 0.011, swatch(i % 3 ? 0x23305e : 0x1b1c20, 0.35), 12, x, y, z, a, t);
        cyl(0.0043, 0.0012, zinc, 12, x + Math.sin(a) * Math.cos(t) * s, y - Math.sin(t) * s, z + Math.cos(a) * Math.cos(t) * s, a, t);
      });
      break;
    case 'leds':
      heap(n, swatch(0x565c65, 0.6), (i, x, y, z, a) => {
        cyl(0.0032, 0.008, swatch([0xd8261c, 0x35c04a, 0x2f7de0, 0xf2c230][i % 4]!, 0.2), 10, x, y, z, a, (r() - 0.5) * 1.2);
        cyl(0.0005, 0.026, zinc, 4, x, y, z, a, 0.1);
      });
      break;
    case 'fuses':
      heap(n, swatch(0x6d727a, 0.6), (_, x, y, z, a) => {
        cyl(0.0024, 0.013, swatch(0xdde6ea, 0.12), 8, x, y, z, a, 0.1);
        cyl(0.0027, 0.019, zinc, 8, x, y, z, a, 0.1);
      });
      break;
    case 'jumpers':
    case 'clips':
      heap(n, swatch(0x24262b, 0.6), (i, x, y, z, a) => b.box(0.0058, 0.0066, 0.0034, swatch(kind === 'clips' ? 0xeceff1 : [0x2f6bb0, 0xd8261c, 0xf2c230, 0x1b1c20][i % 4]!, 0.45), x, y, z, 0, (r() - 0.5) * 1.5, a, r()));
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
    case 'fans': {
      const size = Math.min(0.12, h * 1.5);
      const count = Math.min(3, Math.floor(d / 0.034));
      for (let i = 0; i < count; i++) for (const s of w > size * 2 ? [-1, 1] : [0]) b.merge(fanFrameParts(size, i % 2 === 0 ? 0x1b1c20 : 0x2c2f36), s * w * 0.245, size / 2 + 0.002, d / 2 - 0.05 - i * 0.03, -0.05);
      break;
    }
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
    case 'sinks':
      for (let i = 0; i < 6; i++) b.merge(heatsink(0.036 + (i % 2) * 0.01, 0.02 + (i % 3) * 0.006, [0x2b2e35, 0xb4b9c1, 0xb06a35][i % 3]!), ((i % 3) - 1) * w * 0.3, h * 0.32 + Math.floor(i / 3) * 0.012, i < 3 ? -d * 0.22 : d * 0.2, 0.1, r() - 0.5);
      b.box(w * 0.9, h * 0.32, d * 0.86, swatch(0x3a3e46, 0.9), 0, h * 0.17, 0, 0.002);
      break;
  }
  return b;
}

const LOOSE = new Set<Content>(['screws', 'standoffs', 'washers', 'spacers', 'coins', 'caps', 'leds', 'fuses', 'jumpers', 'clips', 'sinks']);
/** Loose parts drawn `k` times larger: readable from standing distance and far fewer of them. */
function heapOf(kind: Content, w: number, d: number, h: number, seed: number, k: number, max = 22): Builder {
  const f = LOOSE.has(kind) ? k : 1;
  return new Builder().raw(geoOf(fill(kind, w / f, d / f, h / f, seed, max).build()).scale(f, f, f));
}

/** Bin + contents + label card, floor center at (x, y, z), rotated around Y. */
export function filledBin(p: ShopPens, o: { w: number; h: number; d: number; x: number; y: number; z: number; ry?: number; color: number; kind: Content; text: string; seed: number }): void {
  const { w, h, d, x, y, z } = o;
  const ry = o.ry ?? 0;
  const one = bin(w, h, d, swatch(o.color, 0.42));
  p.loose.merge(new Builder().merge(heapOf(o.kind, w - 0.01, d - 0.014, h * (LOOSE.has(o.kind) ? 0.92 : 0.72), o.seed, w > 0.2 ? 2.3 : 1.35, w > 0.2 ? 48 : 14), 0, 0.003, -0.003), x, y, z, 0, ry);
  const lip = h * 0.46;
  const lh = Math.min(lip * 0.72, 0.05);
  one.box(w * 0.72, lh + 0.004, 0.0016, swatch(0x2a2d33, 0.5), 0, lip * 0.5, d / 2 - 0.0015, 0, Math.atan2(0.006, lip));
  p.loose.merge(one, x, y, z, 0, ry);
  const off = d / 2 + 0.0002;
  p.prints.face(`bin-${o.text}`, 112, Math.round((112 * lh) / (w * 0.7)), tag(o.text), w * 0.7, lh, x + Math.sin(ry) * off, y + lip * 0.5, z + Math.cos(ry) * off, { ry, rx: Math.atan2(0.006, lip) });
}

const ROW1: [Content, string][] = [['screws', 'M2'], ['screws', 'M2.5'], ['screws', 'M3'], ['screws', '6-32'], ['standoffs', 'STANDOFF'], ['spacers', 'SPACERS'], ['washers', 'WASHERS'], ['clips', 'CLIPS'], ['jumpers', 'JUMPERS'], ['coins', 'CR2032'], ['ties', 'TIES'], ['sinks', 'SINKS']];
const ROW2: [Content, string][] = [['caps', '470 \u00b5F'], ['caps', '1000 \u00b5F'], ['leds', 'LED 3mm'], ['fuses', 'FUSES'], ['jumpers', 'HEADERS'], ['clips', 'JST'], ['pads', 'PADS'], ['brackets', 'SLOTS'], ['screws', 'M4'], ['standoffs', 'HEX M3'], ['washers', 'O-RING'], ['screws', 'SSD M.2']];
const DRAWERS: [Content, string][] = [['leds', 'LED'], ['caps', '10 \u00b5F'], ['fuses', '2 A'], ['screws', 'M1.6'], ['jumpers', 'DIP'], ['clips', 'FAN PINS'], ['coins', 'MAGNETS'], ['standoffs', 'M2.5'], ['caps', '100 \u00b5F'], ['spacers', 'FEET']];

/** Wall organizer: clear drawers above, two rails of open bins below. Center (x, y), back at z = zb, 1.5 x 0.75 x 0.2 m. */
export function organizer(p: ShopPens, x: number, y: number, zb: number): THREE.BufferGeometry[] {
  const b = p.loose;
  const clear: THREE.BufferGeometry[] = [];
  const frame = swatch(0x3a4049, 0.45, 0.4);
  const dark = swatch(0x1c1e22, 0.7);
  const W = 1.5;
  // louvred steel panel with rails
  b.box(W, 0.4, 0.008, frame, x, y - 0.175, zb + 0.004, 0);
  for (let i = 0; i < 8; i++) for (let k = 0; k < 14; k++) b.box(0.07, 0.007, 0.006, frame, x - W / 2 + 0.055 + k * 0.107, y - 0.35 + i * 0.05, zb + 0.01, 0, 0.5);
  ([ROW1, ROW2] as const).forEach((row, i) => row.forEach(([kind, text], k) => {
    filledBin(p, { w: 0.114, h: 0.1, d: 0.165, x: x - W / 2 + 0.063 + k * 0.125, y: y - 0.365 + i * 0.178, z: zb + 0.013 + 0.0825, color: i ? 0xd9822b : 0x2f6bb0, kind, text, seed: k + i * 20 });
  }));
  // cabinet with clear drawers
  const y0 = y + 0.035;
  const H = 0.34;
  const D = 0.17;
  const cols = 10;
  const rows = 4;
  b.box(W, H, 0.004, dark, x, y0 + H / 2, zb + 0.002, 0);
  for (const s of [-1, 1]) b.box(0.01, H, D, frame, x + s * (W / 2 - 0.005), y0 + H / 2, zb + D / 2, 0.002);
  for (const s of [0, 1]) b.box(W, 0.01, D, frame, x, y0 + 0.005 + s * (H - 0.01), zb + D / 2, 0.002);
  const cw = (W - 0.02) / cols;
  const rh = (H - 0.02) / rows;
  for (let c = 1; c < cols; c++) b.box(0.003, H - 0.02, D - 0.008, frame, x - W / 2 + 0.01 + c * cw, y0 + H / 2, zb + D / 2 - 0.004, 0);
  for (let r = 0; r < rows; r++) {
    if (r) b.box(W - 0.02, 0.003, D - 0.008, frame, x, y0 + 0.01 + r * rh, zb + D / 2 - 0.004, 0);
    for (let c = 0; c < cols; c++) {
      const [kind, text] = DRAWERS[(c + r * 3) % DRAWERS.length]!;
      const cx = x - W / 2 + 0.01 + (c + 0.5) * cw;
      const cy = y0 + 0.01 + r * rh;
      const fz = zb + D - 0.002;
      p.loose.merge(heapOf(kind, cw - 0.02, 0.07, 0.072, c + r * 11, 1.9, 10), cx, cy + 0.004, fz - 0.042);
      clear.push(new THREE.BoxGeometry(cw - 0.007, rh - 0.007, 0.003).translate(cx, cy + rh / 2, fz));
      const grip = swatch(0xdfe6ea, 0.3);
      b.box(cw - 0.007, 0.004, 0.012, grip, cx, cy + 0.0055, fz + 0.004, 0);
      for (const s of [-1, 1]) b.box(0.0025, rh - 0.007, 0.005, grip, cx + s * (cw / 2 - 0.0048), cy + rh / 2, fz + 0.001, 0);
      b.box(cw - 0.007, 0.0025, 0.005, grip, cx, cy + rh - 0.0048, fz + 0.001, 0);
      b.box(0.034, 0.005, 0.014, grip, cx, cy + 0.028, fz + 0.008, 0.0015);
      p.prints.face(`drawer-${text}`, 96, 24, tag(text, '#2f6bb0'), 0.07, 0.0145, cx, cy + 0.0155, fz + 0.0022);
    }
  }
  return clear;
}
