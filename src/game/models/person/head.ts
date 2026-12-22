import * as THREE from 'three';
import type { Look } from './looks';
import { B, curve, gauss, mix, smooth, spow, v3, type Sculpt } from './sculpt';

/** Head height (chin to crown) and where the chin sits on the nominal 1.75 m body. */
export const HEAD = { h: 0.245, chin: 1.508, z: 0.012 } as const;
export const EYE = { x: 0.0335, y: 0.47, r: 0.0168 } as const;

/** Parametric head: all sizes in head heights, y 0 = chin, 1 = crown, x = 0 centre, +z = face. */
export class HeadShape {
  private mw: (y: number) => number;
  private mc = curve([[0, 0.24], [0.05, 0.235], [0.1, 0.205], [0.2, 0.13], [0.35, 0.03], [0.5, -0.02], [0.8, -0.04], [1, -0.04]]);
  private md = curve([[0, 0.27], [0.1, 0.29], [0.2, 0.32], [0.35, 0.375], [0.5, 0.4], [0.65, 0.43], [0.8, 0.455], [1, 0.46]]);

  constructor(private l: Look) {
    const j = l.jaw;
    const fat = l.build * 0.018;
    this.mw = curve([[0, 0.29 + j * 0.13], [0.1, 0.272 + j * 0.075 + fat], [0.2, 0.284 + j * 0.05 + fat], [0.35, 0.312 + j * 0.022 + fat], [0.5, 0.335], [0.65, 0.36], [0.8, 0.392], [1, 0.4]]);
  }

  /** Skull without face features. a = angle around the head, 0 = face. */
  skull(a: number, y: number, out: THREE.Vector3): THREE.Vector3 {
    const s = 2 * Math.sqrt(Math.max(0, y * (1 - y)));
    const c = Math.cos(a);
    const e = 2 / (c > 0 ? 2.3 : 2.05);
    return out.set(s * this.mw(y) * spow(Math.sin(a), e), y, this.mc(y) + s * this.md(y) * spow(c, e));
  }

  /** Depth of the face features at (x, y). */
  relief(x: number, y: number): number {
    const l = this.l;
    const ax = Math.abs(x);
    let z = 0;
    z -= 0.036 * gauss(ax - 0.14, 0.062) * gauss(y - 0.475, 0.045); // eye sockets
    z += (l.fem ? 0.006 : 0.014) * gauss(ax - 0.11, 0.08) * gauss(y - 0.575, 0.03); // brow ridge
    z += 0.016 * gauss(ax - 0.17, 0.07) * gauss(y - 0.33, 0.06); // cheeks
    z += 0.016 * gauss(x, 0.09) * gauss(y - 0.2, 0.06); // mouth area
    z += (0.012 + 0.014 * l.jaw) * gauss(x, 0.07) * gauss(y - 0.055, 0.04); // chin
    z -= 0.012 * gauss(x, 0.07) * gauss(y - 0.125, 0.018); // below the lip
    // nose: bridge rising to the tip, wings, short underside
    const n = l.nose;
    const t = smooth(0.545, 0.35, y);
    const under = smooth(0.288, 0.336, y);
    z += 0.092 * n * t * t * under * gauss(x, mix(0.024, 0.036, t) * mix(1, n, 0.6));
    z += 0.022 * smooth(0.6, 0.5, y) * under * gauss(x, 0.032);
    z += 0.026 * n * gauss(ax - 0.05 * n, 0.018) * gauss(y - 0.33, 0.02);
    return z;
  }

  /** Skin surface. */
  skin(a: number, y: number, out: THREE.Vector3): THREE.Vector3 {
    this.skull(a, y, out);
    if (Math.cos(a) > 0) out.z += this.relief(out.x, y) * smooth(0, 0.35, Math.cos(a));
    return out;
  }

  /** Point on the face in front view coordinates, lifted by `off`. */
  face(x: number, y: number, off: number, out: THREE.Vector3): THREE.Vector3 {
    const w = 2 * Math.sqrt(y * (1 - y)) * this.mw(y);
    const a = Math.asin(spow(Math.max(-0.98, Math.min(0.98, x / w)), 2.3 / 2));
    this.skin(a, y, out);
    out.z += off;
    return out;
  }

  /** Head units -> body space. */
  world(p: THREE.Vector3): THREE.Vector3 {
    return p.set(p.x * HEAD.h, HEAD.chin + p.y * HEAD.h, HEAD.z + p.z * HEAD.h);
  }
}

const tint = (hex: number, by: number, sat = 0): THREE.Color => {
  const hsl = { h: 0, s: 0, l: 0 };
  const c = new THREE.Color(hex);
  c.getHSL(hsl);
  return c.setHSL(hsl.h, Math.min(1, hsl.s + sat), Math.min(1, Math.max(0, hsl.l + by)));
};
export { tint };

const ROWS = [0, 0.004, 0.014, 0.03, 0.05, 0.072, ...Array.from({ length: 40 }, (_, i) => 0.09 + i * 0.0125), 0.6, 0.63, 0.67, 0.72, 0.77, 0.82, 0.87, 0.91, 0.945, 0.97, 0.987, 0.997, 1];

export function buildHead(s: Sculpt, h: HeadShape, l: Look): void {
  const skin = new THREE.Color(l.skin);
  const red = tint(l.skin, -0.07, 0.12).lerp(new THREE.Color(0xc0493c), 0.3);
  const shade = l.beard ? new THREE.Color(l.hair) : null;
  s.add({
    nu: 68, nv: ROWS.length - 1, closed: true, cell: 'skin', bind: (_p, _u, v) => [B.head, B.jaw, smooth(0.24, 0.1, ROWS[Math.round(v * (ROWS.length - 1))]!) * 0.8],
    at: (u, v, out) => {
      const t = u * 2 - 1;
      h.world(h.skin(spow(t, 1.3) * Math.PI, ROWS[Math.round(v * (ROWS.length - 1))]!, out));
    },
    color: (_u, _v, p, c) => {
      const x = p.x / HEAD.h;
      const y = (p.y - HEAD.chin) / HEAD.h;
      const front = smooth(0, 0.2, (p.z - HEAD.z) / HEAD.h);
      const ax = Math.abs(x);
      const blush = 0.45 * gauss(ax - 0.19, 0.06) * gauss(y - 0.33, 0.055) + 0.35 * gauss(x, 0.045) * gauss(y - 0.34, 0.03);
      c.copy(skin).lerp(red, blush * front);
      if (shade) {
        const jawline = smooth(0.34, 0.2, y - ax * 0.35) * front * (1 - 0.8 * gauss(x, 0.05) * gauss(y - 0.2, 0.02));
        c.lerp(shade, jawline * (l.beard === 1 ? 0.24 : 0.4));
      }
    },
  });
  eyes(s, h, l);
  mouth(s, h, l);
  ears(s, h, l);
}

/** Eyeballs, iris, lids with lash line, brows. Both eyes share their bones: same height and depth. */
export function eyeCentre(h: HeadShape): THREE.Vector3 {
  const p = h.world(h.face(EYE.x / HEAD.h, EYE.y, 0, v3(0, 0, 0)));
  p.z -= EYE.r * 0.62;
  return p;
}

function eyes(s: Sculpt, h: HeadShape, l: Look): void {
  const c = eyeCentre(h);
  const r = EYE.r;
  const cap = (rad: number, ang: number, ang0: number, color: (t: number, c: THREE.Color) => void, dx = 0, dy = 0): void =>
    s.add({
      nu: 20, nv: 4, closed: true, cell: 'eye', bind: B.eyes, color: (_u, v, _p, k) => color(v, k),
      at: (u, v, out) => {
        const a = u * Math.PI * 2;
        const e = mix(ang, ang0, v);
        out.set(Math.sin(e) * Math.cos(a) + dx, Math.sin(e) * Math.sin(a) + dy, 0);
        out.z = Math.sqrt(Math.max(0, 1 - out.x * out.x - out.y * out.y));
        out.multiplyScalar(rad).add(c);
      },
    });
  const iris = new THREE.Color(l.eyes);
  const rim = iris.clone().multiplyScalar(0.35);
  const lash = tint(l.hair, -0.1).lerp(new THREE.Color(0x120c0a), 0.6);
  // lids are parts of a slightly larger ball, turning around the axis through the corners of the eye
  const lid = (from: number, to: number, rad: number, bind: number, color: number | THREE.Color, nv: number): void =>
    s.add({
      nu: 18, nv, cell: 'skin', bind, color: (_u, _v, _p, k) => k.set(color),
      at: (u, v, out) => {
        const b = (1 - u) * Math.PI;
        const open = Math.sin(b);
        const g = mix(from * (0.35 + 0.65 * open), to, v);
        out.set(Math.cos(b), open * Math.sin(g), open * Math.cos(g)).multiplyScalar(rad).add(c);
        out.y += Math.cos(b) * 0.0012; // outer corner slightly higher: friendly
      },
    });
  const lidSkin = tint(l.skin, -0.035, 0.03);
  s.sides(() => {
    s.ball(c, r, r, r, { seg: 20, cell: 'eye', bind: B.eyes, color: 0xf6f2ec });
    cap(r * 1.012, 0.53, 0.2, (t, k) => k.copy(rim).lerp(iris, smooth(0, 0.45, t)));
    cap(r * 1.02, 0.25, 0, (_t, k) => k.set(0x0a0808));
    cap(r * 1.045, 0.085, 0, (_t, k) => k.set(0xffffff), 0.16, 0.2);
    const top = l.fem ? 0.62 : 0.52;
    lid(top, 2.7, r * 1.09, B.lids, lidSkin, 9);
    lid(-2.4, -0.5, r * 1.07, B.head, lidSkin, 8);
    lid(top - (l.fem ? 0.13 : 0.08), top + 0.03, r * (l.fem ? 1.15 : 1.115), B.lids, lash, 1);
    if (l.fem) s.tube([v3(c.x + r * 0.86, c.y + r * 0.42, c.z + r * 0.66), v3(c.x + r * 1.16, c.y + r * 0.66, c.z + r * 0.52)], (t) => 0.001 * (1.1 - t), { seg: 4, round: 5, cell: 'flat', bind: B.lids, color: lash.getHex() });
    brow(s, h, l);
  });
}

function brow(s: Sculpt, h: HeadShape, l: Look): void {
  const col = tint(l.hair, l.hair === 0x8d8a86 ? -0.12 : -0.04);
  const thick = l.fem ? 0.017 : 0.026;
  s.add({
    nu: 14, nv: 4, cell: 'hair', bind: B.head, color: (_u, _v, _p, c) => c.copy(col), uv: (u, v) => [v * 0.2, u],
    at: (u, v, out) => {
      const x = mix(0.062, 0.235, u);
      const mid = 0.592 + 0.022 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.62) - 0.022 * smooth(0.6, 1, u);
      const w = thick * (0.55 + 0.45 * smooth(0, 0.25, u)) * (1 - 0.75 * smooth(0.45, 1, u));
      const k = v * 2 - 1;
      h.world(h.face(x, mid + k * w, 0.012 * (1 - k * k) - 0.002, out));
    },
  });
}

/** Mouth: lips over a dark opening; the lower lip follows the jaw bone. A slight smile when closed. */
function mouth(s: Sculpt, h: HeadShape, l: Look): void {
  const W = l.fem ? 0.098 : 0.106;
  const Y = 0.2;
  const line = (u: number): number => Y + 0.022 * (u * 2 - 1) ** 2 - 0.004 * gauss(u - 0.5, 0.08);
  const lip = tint(l.skin, -0.11, 0.08).lerp(new THREE.Color(0xb84a48), l.fem ? 0.5 : 0.22);
  const fade = new THREE.Color(l.skin);
  const strip = (lo: number, hi: number, puff: number, jaw: boolean): void =>
    s.add({
      nu: 20, nv: 6, cell: 'leather', bind: (_p, u) => [B.head, B.jaw, jaw ? smooth(0, 0.3, u) * smooth(1, 0.7, u) : 0],
      color: (u, v, _p, c) => c.copy(lip).lerp(fade, Math.max(smooth(0.8, 1, jaw ? 1 - v : v), smooth(0.9, 1, Math.abs(u * 2 - 1))) * 0.75),
      at: (u, v, out) => {
        const t = u * 2 - 1;
        const full = (1 - t * t) ** 0.7;
        const cupid = jaw ? 1 : 1 - 0.18 * gauss(t, 0.12);
        h.world(h.face(t * W, line(u) + mix(lo, hi, v) * full * cupid, puff * Math.sin(v * Math.PI) * full + 0.001, out));
      },
    });
  strip(0, l.fem ? 0.03 : 0.024, 0.012, false);
  strip(l.fem ? -0.036 : -0.03, 0, 0.016, true);
  // inside: dark, with a row of teeth behind the upper lip
  const inner = (y0: number, y1: number, off: number, color: number, jawAt: number): void =>
    s.add({
      nu: 16, nv: 2, cell: 'flat', color, bind: (_p, u, v) => [B.head, B.jaw, v < 0.4 ? jawAt * smooth(0, 0.3, u) * smooth(1, 0.7, u) : 0],
      at: (u, v, out) => {
        const t = (u * 2 - 1) * 0.94;
        h.world(h.face(t * W, line(0.5 + t / 2) + mix(y0, y1, v), off, out));
      },
    });
  inner(-0.004, 0.004, 0.0015, 0x4a1a1a, 1);
}

function ears(s: Sculpt, h: HeadShape, l: Look): void {
  const at = h.world(h.skull(Math.PI * 0.53, 0.45, v3(0, 0, 0)));
  const deep = tint(l.skin, -0.12, 0.1);
  const skin = new THREE.Color(l.skin);
  s.sides(() => {
    // u around the outline, v from the centre to the rim and back behind the ear
    s.add({
      nu: 24, nv: 12, closed: true, cell: 'skin', bind: B.head, flip: true,
      color: (_u, v, _p, c) => c.copy(skin).lerp(deep, 0.75 * smooth(0.45, 0.15, v)),
      at: (u, v, out) => {
        const a = u * Math.PI * 2;
        const rad = v < 0.65 ? v / 0.65 : 1 - ((v - 0.65) / 0.35) * 0.35;
        const ry = Math.sin(a) > 0 ? 0.031 : 0.032;
        const rz = Math.sin(a) > 0 ? 0.021 : 0.0135;
        const up = Math.sin(a) * ry * rad;
        const back = -Math.cos(a) * rz * rad;
        const dish = v < 0.65 ? -0.004 + 0.0095 * smooth(0.35, 0.85, rad) - 0.002 * smooth(0.85, 1, rad) : 0.0035 - 0.012 * smooth(0.65, 1, v);
        out.set(at.x + 0.004 + dish - back * 0.55, at.y + up, at.z - 0.006 + back - up * 0.2);
      },
    });
  });
}
