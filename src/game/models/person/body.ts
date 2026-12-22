import * as THREE from 'three';
import { tint } from './head';
import type { Look } from './looks';
import { B, gauss, loft, mix, smooth, v3, type Bind, type PointFn, type Ring, type Sculpt } from './sculpt';

/** Joint positions of the nominal 1.75 m body (arms hang straight down in the bind pose). */
export interface Joints { shoulder: number; hip: number }
export const Y = { hip: 0.92, knee: 0.49, ankle: 0.085, waist: 1.02, chest: 1.2, shoulder: 1.405, elbow: 1.125, wrist: 0.87, neck: 1.475, head: 1.565 } as const;

export const joints = (l: Look): Joints => ({ shoulder: (l.fem ? 0.163 : 0.187) + l.build * 0.014, hip: (l.fem ? 0.083 : 0.086) + l.build * 0.012 });

const torsoBind = (p: THREE.Vector3): Bind => (p.y < 1.1 ? [B.hips, B.spine, smooth(0.93, 1.1, p.y)] : p.y < 1.4 ? [B.spine, B.chest, smooth(1.1, 1.26, p.y)] : [B.chest, B.neck, 0.5 * smooth(1.46, 1.54, p.y)]);
export { torsoBind };

const hemY = (l: Look): number => (l.top === 'jacket' ? 0.9 : l.top === 'hoodie' ? 0.885 : 0.865);

/** Outside of the upper garment: u 0 = back, 0.5 = front; v 0 = hem, 1 = neck. */
export function torso(l: Look, pad = 0): PointFn {
  const m = l.build;
  const f = l.fem ? 1 : 0;
  const loose = (l.top === 'hoodie' ? 0.014 : l.top === 'jacket' ? 0.012 : 0.004) + pad;
  const gather = l.top === 'hoodie' || l.top === 'jacket' ? 1 : 0;
  const h = hemY(l);
  const belly = 0.075 * m * m + 0.012 * m;
  const r = (y: number, w: number, fr: number, b: number, k = 1): Ring => ({ y, w: w + loose * k + m * 0.03, f: fr + loose * k + (y < 1.2 ? belly : belly * 0.35), b: b + loose * k + m * 0.018 });
  const sh = joints(l).shoulder;
  const top = (y: number, w: number, fr: number, b: number): Ring => ({ y, w: w + pad, f: fr + pad + loose * 0.3, b: b + pad + loose * 0.4 });
  const surf = loft([
    { ...r(h + 0.012, 0.166 - gather * 0.006, 0.1, 0.108), w: 0.155 + m * 0.03 },
    r(h, 0.171 - gather * 0.008, 0.104, 0.112),
    r(h + 0.05, 0.172 + f * 0.004 - gather * 0.004, 0.107, 0.115 + f * 0.006),
    r(1.04, 0.158 - f * 0.016, 0.105, 0.1),
    r(1.16, 0.168 - f * 0.018, 0.114 + f * 0.004, 0.108),
    r(1.27, 0.182 - f * 0.018, 0.12 + f * 0.017, 0.116),
    top(1.35, sh - 0.002 + m * 0.01, 0.112 + f * 0.006 + m * 0.02, 0.114 + m * 0.012),
    top(1.41, sh + 0.006, 0.09, 0.102 + m * 0.006),
    top(1.443, sh * 0.8, 0.07, 0.09),
    top(1.468, sh * 0.55, 0.055, 0.08),
    top(1.482, 0.069 + m * 0.01, 0.047, 0.074),
  ], 2.35);
  return (u, v, out) => {
    surf(u, v, out);
    // cloth folds: soft pulls around the waist and under the arms
    const a = (u - 0.5) * Math.PI * 2;
    const k = 0.0035 * gauss(out.y - (gather ? 0.96 : 1.02), 0.07) * Math.sin(a * 5 + out.y * 60) + 0.0025 * gauss(out.y - 1.24, 0.06) * gauss(Math.abs(a) - 1.1, 0.4) * Math.sin(out.y * 130 + a * 6);
    out.x += Math.sin(a) * k;
    out.z += Math.cos(a) * k;
    out.y -= 0.034 * smooth(1.43, 1.48, out.y) * smooth(-0.1, 1, Math.cos(a)); // the neckline dips in front
  };
}

/** v of the torso surface at a given height. */
export function torsoV(at: PointFn, y: number, u = 0.5): number {
  const p = v3(0, 0, 0);
  let lo = 0.1;
  let hi = 1;
  for (let i = 0; i < 18; i++) {
    const m = (lo + hi) / 2;
    at(u, m, p);
    if (p.y < y) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

const ring = (x: number, z: number, y: number, w: number, d = w, b = d): Ring => ({ y, w, f: d, b, x, z });

const armBind = (p: THREE.Vector3): Bind => (p.y > 1.25 ? [B.arm, B.chest, 0.55 * smooth(1.4, 1.46, p.y)] : p.y > 1.0 ? [B.arm, B.fore, smooth(1.165, 1.085, p.y)] : [B.fore, B.hand, smooth(0.885, 0.855, p.y)]);

export function buildArms(s: Sculpt, l: Look): void {
  const x = joints(l).shoulder;
  const m = 1 + l.build * 0.22 - (l.fem ? 0.13 : 0);
  const long = l.top !== 'tee';
  const pad = l.top === 'hoodie' ? 0.009 : l.top === 'jacket' ? 0.007 : long ? 0.004 : 0.005;
  const sleeve = new THREE.Color(l.color);
  s.sides(() => {
    // bare arm (hidden under long sleeves except the wrist)
    s.add({
      nu: 18, nv: 30, closed: true, cell: 'skin', color: l.skin, bind: armBind,
      at: loft([ring(x, -0.004, 0.852, 0.02 * m, 0.026 * m), ring(x, -0.003, 0.88, 0.021 * m, 0.027 * m), ...(long ? [ring(x, -0.004, 0.94, 0.021 * m)] : [ring(x, -0.004, 0.97, 0.03 * m, 0.033 * m), ring(x, -0.007, 1.05, 0.038 * m, 0.038 * m), ring(x, -0.01, 1.125, 0.036 * m, 0.037 * m), ring(x, -0.006, 1.24, 0.043 * m, 0.047 * m), ring(x, -0.006, 1.3, 0.036 * m)])], 2.05),
    });
    const end = long ? 0.875 : 1.22;
    const w = (r: number): number => r * m + pad;
    const shape = loft([
      ring(x, -0.004, end + 0.02, w(long ? 0.026 : 0.045), w(long ? 0.028 : 0.049)),
      ring(x, -0.004, end, w(long ? 0.029 : 0.05), w(long ? 0.031 : 0.055)),
      ring(x, -0.004, end + 0.03, w(long ? 0.03 : 0.05), w(long ? 0.034 : 0.055)),
      ...(long ? [ring(x, -0.006, 0.98, w(0.037), w(0.041)), ring(x, -0.01, 1.125, w(0.041), w(0.043)), ring(x, -0.007, 1.24, w(0.046), w(0.051))] : []),
      ring(x - 0.006, -0.007, 1.34, w(0.05), w(0.057)),
      ring(x - 0.014, -0.007, 1.395, w(0.044), w(0.052)),
      ring(x - 0.026, -0.007, 1.425, w(0.031), w(0.04)),
      ring(x - 0.036, -0.007, 1.44, 0.001),
    ], 2.1);
    s.add({
      nu: 24, nv: long ? 60 : 30, closed: true, cell: l.top === 'shirt' ? l.fabric : 'cloth', bind: armBind, uv: (u, _v, p) => [u * 0.5, (p.y - 0.86) / 0.62], color: (_u, _v, _p, c) => c.copy(sleeve),
      at: (u, v, out) => {
        shape(u, v, out);
        const a = (u - 0.5) * Math.PI * 2;
        // folds around the elbow and above the cuff
        const k = long ? 0.0045 * gauss(out.y - 1.12, 0.05) * Math.sin(out.y * 170 + Math.cos(a) * 2.2) + 0.004 * gauss(out.y - 0.94, 0.03) * Math.sin(out.y * 260 + a) : 0.0015 * Math.sin(out.y * 120 + a * 2);
        out.x += Math.sin(a) * k;
        out.z += Math.cos(a) * k;
      },
    });
    // cuff
    if (long) {
      const shirt = l.top === 'shirt';
      const cw = w(0.0255);
      s.add({ nu: 24, nv: 8, closed: true, cell: shirt ? l.fabric : 'rib', uv: (u, v) => [u, v * 0.2], color: (_u, _v, _p, c) => c.copy(sleeve).multiplyScalar(shirt ? 1 : 0.8), bind: armBind, at: loft([ring(x, -0.004, 0.865, cw - 0.006, cw - 0.002), ring(x, -0.004, 0.858, cw + 0.001, cw + 0.005), ring(x, -0.004, 0.9, cw + 0.002, cw + 0.007), ring(x, -0.004, 0.908, cw - 0.005, cw - 0.001)], 2.1) });
    } else s.tube(Array.from({ length: 12 }, (_, i) => v3(x + Math.sin((i / 12) * 6.283) * (w(0.05) + 0.0004), 1.236, -0.004 + Math.cos((i / 12) * 6.283) * (w(0.055) + 0.0004))), 0.0014, { loop: true, seg: 26, round: 5, color: tint(l.color, -0.06).getHex(), bind: B.arm });
    hand(s, l, x);
  });
}

/** Relaxed hand: palm facing the leg, softly curled fingers. Thumb points forward. */
function hand(s: Sculpt, l: Look, x: number): void {
  const k = l.fem ? 0.9 : 1;
  const o = { cell: 'skin' as const, color: l.skin, bind: B.hand };
  s.add({
    ...o, nu: 16, nv: 14, closed: true, bind: (p) => [B.hand, B.fore, smooth(0.855, 0.88, p.y)],
    at: loft([ring(x, 0.004, 0.764, 0.004, 0.02), ring(x, 0.004, 0.768, 0.011 * k, 0.036 * k), ring(x, 0.004, 0.79, 0.0135 * k, 0.041 * k), ring(x, 0.001, 0.825, 0.0155 * k, 0.037 * k), ring(x, -0.003, 0.86, 0.018 * k, 0.027 * k), ring(x, -0.003, 0.885, 0.018 * k, 0.025 * k)], 2.4),
  });
  const nail = tint(l.skin, 0.07);
  const finger = (path: THREE.Vector3[], r: number): void => {
    s.tube(path, (t) => r * (1 - 0.18 * t) * Math.sqrt(Math.max(0.0001, 1 - smooth(0.86, 1, t) ** 2)), { ...o, seg: 14, round: 8 });
    const a = path[path.length - 1]!;
    s.ball(v3(a.x + r * 0.35, a.y + r * 1.0, a.z), r * 0.55, r * 0.75, r * 0.62, { ...o, cell: 'leather', color: nail.getHex(), seg: 6 });
  };
  [[0.031, 0.069, 0.0085], [0.0105, 0.077, 0.0088], [-0.0095, 0.071, 0.0084], [-0.028, 0.056, 0.0074]].forEach(([z, len, r], i) => {
    const c = 0.35 + i * 0.12; // little finger curls more
    const zz = 0.004 + z! * k;
    finger([v3(x, 0.782, zz), v3(x - 0.002, 0.77 - len! * 0.32 * k, zz), v3(x - 0.01 * c * 2, 0.77 - len! * 0.7 * k, zz * 0.98), v3(x - 0.028 * c * 2, 0.77 - len! * k, zz * 0.95)], r! * k);
  });
  finger([v3(x - 0.004, 0.84, 0.022 * k), v3(x - 0.008, 0.815, 0.046 * k), v3(x - 0.013, 0.79, 0.056 * k), v3(x - 0.019, 0.766, 0.057 * k)], 0.0102 * k);
}

export function buildLegs(s: Sculpt, l: Look): void {
  const hx = joints(l).hip;
  const m = 1 + l.build * 0.24;
  const f = l.fem ? 1 : 0;
  const cell = l.denim ? 'denim' : 'cloth';
  const wear = (p: THREE.Vector3): number => (l.denim ? 0.35 * gauss(p.y - 0.68, 0.1) * smooth(0, 0.08, p.z) + 0.3 * gauss(p.y - 0.49, 0.04) * smooth(0, 0.05, p.z) : 0);
  const cloth = new THREE.Color(l.legs);
  const worn = tint(l.legs, 0.12);
  const stitch = l.denim && l.legs !== 0x2b2f3a ? 0xc98d3f : tint(l.legs, 0.08).getHex();
  const color = (_u: number, _v: number, p: THREE.Vector3, c: THREE.Color): void => void c.copy(cloth).lerp(worn, wear(p));
  const pw = 0.152 + l.build * 0.03;
  const pelvis = loft([ring(0, -0.004, 0.795, 0.001), ring(0, -0.004, 0.797, 0.07, 0.05, 0.06), ring(0, -0.004, 0.83, pw - 0.02, 0.088, 0.1), ring(0, -0.004, 0.9, pw, 0.094 + l.build * 0.05, 0.106), ring(0, -0.004, 1.02, pw - 0.012, 0.09 + l.build * 0.06, 0.09)], 2.4);
  s.add({ nu: 36, nv: 16, closed: true, cell, color, uv: (u, _v, p) => [u, (p.y - 0.05) / 1], bind: B.hips, at: pelvis });
  s.sides(() => {
    const leg = loft([
      ring(hx, 0.002, 0.075, 0.044, 0.05, 0.05), ring(hx, 0.002, 0.052, 0.049, 0.055, 0.056), ring(hx, 0, 0.09, 0.048, 0.053, 0.056), ring(hx, -0.006, 0.28, 0.05 * m, 0.053 * m, 0.06 * m),
      ring(hx, 0, 0.49, 0.054 * m, 0.058 * m), ring(hx * 0.985, 0, 0.68, 0.068 * m + f * 0.003, 0.074 * m), ring(hx * 0.95, -0.002, 0.82, 0.077 * m + f * 0.005, 0.086 * m), ring(hx * 0.95, -0.004, 0.93, 0.07 * m, 0.08 * m),
    ], 2.15);
    s.add({
      nu: 26, nv: 64, closed: true, cell, color, uv: (u, _v, p) => [u * 0.6, (p.y - 0.05) / 1],
      bind: (p) => (p.y > 0.7 ? [B.thigh, B.hips, 0.85 * smooth(0.82, 0.94, p.y)] : [B.thigh, B.shin, smooth(0.54, 0.44, p.y)]),
      at: (u, v, out) => {
        leg(u, v, out);
        const a = (u - 0.5) * Math.PI * 2;
        const k = 0.0045 * gauss(out.y - 0.12, 0.045) * Math.sin(out.y * 190 + a * 1.5) + 0.0035 * gauss(out.y - 0.47, 0.05) * Math.sin(out.y * 150 + Math.cos(a) * 2) - 0.0012 * gauss(Math.abs(a) - 1.57, 0.05);
        out.x += Math.sin(a) * k;
        out.z += Math.cos(a) * k;
      },
    });
    // hem seam
    s.tube(Array.from({ length: 12 }, (_, i) => v3(hx + Math.sin((i / 12) * 6.283) * 0.0492, 0.072, Math.cos((i / 12) * 6.283) * 0.0552)), 0.0013, { loop: true, seg: 26, round: 5, color: stitch, bind: B.shin });
    // back pocket
    const p = v3(0, 0, 0);
    s.add({
      nu: 8, nv: 8, cell, bind: (q) => [B.hips, B.thigh, 0.15 * smooth(0.9, 0.82, q.y)], color: (u, v, _p, c) => c.set(Math.min(u, 1 - u, v) < 0.02 ? stitch : l.legs), uv: (u, v) => [u * 0.15, v * 0.15],
      at: (u, v, out) => {
        const w = 0.034 * (v < 0.25 ? 0.7 + v * 1.2 : 1);
        const x = hx * 0.9 + (u - 0.5) * 2 * w;
        const y = mix(0.805, 0.9, v);
        pelvis(0, 0, p);
        leg(0, 1, p);
        out.set(x, y, -(0.106 + l.build * 0.018) + 1.6 * (x - hx * 0.9) ** 2 - 0.002 - 0.01 * gauss(y - 0.84, 0.03));
      },
    });
    shoe(s, l, hx);
  });
}

function shoe(s: Sculpt, l: Look, x: number): void {
  const formal = l.shoes < 0x800000 && l.shoes !== 0x2c2a2a;
  const o = { bind: (p: THREE.Vector3): Bind => [B.foot, B.shin, 0.4 * smooth(0.09, 0.12, p.y)] };
  const r = (y: number, w: number, front: number, back: number): Ring => ({ y, w, f: front, b: back, x, z: 0 });
  const sole = formal ? 0x2a1d16 : 0xf1efe8;
  s.add({ nu: 36, nv: 12, closed: true, cell: 'flat', color: (_u, v, _p, c) => c.set(!formal && v > 0.52 && v < 0.62 ? 0xb9b5aa : sole), ...o, at: loft([r(0.001, 0.001, 0.001, 0.001), r(0.001, 0.043, 0.176, 0.066), r(0.006, 0.047, 0.187, 0.071), r(0.016, 0.0478, 0.189, 0.072), r(0.027, 0.0478, 0.188, 0.072), r(0.03, 0.044, 0.18, 0.066)], 2.5) });
  const main = new THREE.Color(l.shoes);
  const upper = loft([r(0.026, 0.0445, 0.182, 0.067), r(0.038, 0.0455, 0.181, 0.068), r(0.054, 0.0445, 0.166, 0.067), r(0.068, 0.043, 0.125, 0.065), r(0.082, 0.041, 0.085, 0.062), r(0.1, 0.039, 0.062, 0.06), r(0.108, 0.036, 0.056, 0.057), r(0.098, 0.031, 0.05, 0.05)], 2.35);
  s.add({ nu: 40, nv: 24, closed: true, cell: 'leather', ...o, at: upper, color: (u, v, p, c) => c.copy(main).multiplyScalar(!formal && p.z > 0.135 + 0.6 * (p.x - x) ** 2 ? 0.86 : u < 0.06 || u > 0.94 ? 0.8 : v > 0.93 ? 0.5 : 1) });
  // laces across the instep
  const lace = formal ? 0x1d1410 : l.shoes > 0xd00000 ? 0xffffff : 0xefece4;
  for (let i = 0; i < 4; i++) {
    const v = 0.46 + i * 0.085;
    const pts = [0.435, 0.465, 0.5, 0.535, 0.565].map((u) => {
      const q = v3(0, 0, 0);
      upper(u, v, q);
      q.y += 0.0015;
      q.z += 0.0015;
      return q;
    });
    s.tube(pts, 0.0019, { seg: 8, round: 5, color: lace, bind: B.foot });
  }
}

export function buildNeck(s: Sculpt, l: Look): void {
  const w = (l.fem ? 0.049 : 0.058) + l.build * 0.011;
  const fold = tint(l.skin, -0.03);
  s.add({
    nu: 26, nv: 16, closed: true, cell: 'skin', bind: (p) => (p.y < 1.52 ? [B.chest, B.neck, smooth(1.45, 1.51, p.y)] : [B.neck, B.head, smooth(1.52, 1.6, p.y)]), color: (_u, _v, p, c) => c.set(l.skin).lerp(fold, smooth(1.5, 1.55, p.y)),
    at: loft([ring(0, 0, 1.4, 0.07, 0.05, 0.06), ring(0, -0.008, 1.45, w + 0.008, w - 0.002, w + 0.003), ring(0, -0.012, 1.49, w + 0.002, w - 0.002), ring(0, -0.01, 1.54, w - 0.002, w), ring(0, -0.004, 1.62, w - 0.004, w)], 2.1),
  });
}
