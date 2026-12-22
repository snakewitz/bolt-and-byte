import * as THREE from 'three';
import { HEAD, tint, type HeadShape } from './head';
import type { Look } from './looks';
import { B, curve, gauss, mix, smooth, v3, type Bind, type Sculpt } from './sculpt';

const DEG = Math.PI / 180;
/** Hair line height by angle around the head (degrees from the face), in head heights. */
const LINE_SHORT = curve([[0, 0.79], [28, 0.8], [44, 0.76], [58, 0.66], [70, 0.52], [79, 0.4], [86, 0.52], [100, 0.55], [112, 0.4], [135, 0.24], [180, 0.19]]);
const LINE_FEM = curve([[0, 0.8], [28, 0.785], [48, 0.7], [64, 0.55], [80, 0.42], [96, 0.46], [115, 0.36], [140, 0.22], [180, 0.17]]);
const LINE_BALD = curve([[0, 1.3], [62, 1.1], [72, 0.64], [79, 0.42], [86, 0.55], [100, 0.57], [112, 0.42], [135, 0.25], [180, 0.2]]);

interface Style { line: (d: number) => number; thick: (d: number, y: number, x: number) => number; ridge: number; across: (x: number, y: number, a: number) => number }

/** Thickness in head heights; `across` runs perpendicular to the strands. */
function styleOf(l: Look): Style {
  const radial = (_x: number, _y: number, a: number): number => a / Math.PI;
  const line = l.fem ? LINE_FEM : LINE_SHORT;
  switch (l.style) {
    case 'side': return { line, ridge: 0.008, across: (x, y) => y * 1.6 - x * 0.7, thick: (d, y, x) => mix(0.03, 0.085, smooth(0.6, 0.92, y)) + 0.03 * gauss(d, 45) * smooth(0.75, 0.9, y) * (1 + x * 2) - 0.03 * gauss(x + 0.17, 0.012) * smooth(0.8, 0.9, y) };
    case 'quiff': return { line, ridge: 0.011, across: (x) => x * 2.2, thick: (d, y) => mix(0.018, 0.075, smooth(0.62, 0.9, y)) + 0.085 * gauss(d, 42) * smooth(0.76, 0.92, y) };
    case 'curly': return { line, ridge: 0, across: radial, thick: (d, y, x) => mix(0.05, 0.13, smooth(0.45, 0.85, y)) + 0.017 * Math.sin(d * 0.31 + y * 11) * Math.sin(y * 37 + x * 21) + 0.011 * Math.sin(d * 0.53 - y * 29) };
    case 'balding': return { line: LINE_BALD, ridge: 0.004, across: radial, thick: () => 0.026 };
    case 'crop': return { line, ridge: 0.005, across: radial, thick: (d, y) => mix(0.02, 0.05, smooth(0.55, 0.9, y)) + 0.012 * gauss(d, 40) };
    case 'ponytail': case 'bun': return { line, ridge: 0.006, across: (x, y, a) => y * 1.1 + a * 0.12 + x * 0.3, thick: (_d, y) => mix(0.022, 0.042, smooth(0.5, 0.95, y)) };
    default: return { line, ridge: 0.007, across: (x, y, a) => a / Math.PI + y * 0.15 + x * 0.1, thick: (_d, y, x) => mix(0.05, 0.075, smooth(0.5, 0.95, y)) - 0.022 * gauss(x, 0.012) * smooth(0.8, 0.95, y) };
  }
}

const up = v3(0, 0, 0);

export function buildHair(s: Sculpt, h: HeadShape, l: Look): void {
  const st = styleOf(l);
  const base = new THREE.Color(l.hair);
  const light = tint(l.hair, 0.07, 0.04);
  const dark = tint(l.hair, -0.05);
  const long = l.style === 'bob' || l.style === 'long';
  s.add({
    nu: 96, nv: 44, closed: true, cell: 'hair', bind: B.head,
    uv: (u, v, p) => [Math.abs((st.across(p.x / HEAD.h, (p.y - HEAD.chin) / HEAD.h, (u - 0.5) * Math.PI * 2) * 1.6) % 1), v],
    color: (u, _v, p, c) => {
      const x = p.x / HEAD.h;
      const y = (p.y - HEAD.chin) / HEAD.h;
      const k = Math.sin(st.across(x, y, (u - 0.5) * Math.PI * 2) * 95);
      c.copy(base).lerp(k > 0 ? light : dark, Math.abs(k) * 0.45);
    },
    at: (u, v, out) => {
      const a = (u - 0.5) * Math.PI * 2;
      const y = mix(0.12, 1, 1 - (1 - v) ** 1.35);
      h.skull(a, y, out);
      const d = Math.abs(a) / DEG;
      const edge = smooth(-0.01, 0.05, y - st.line(d));
      let t = st.thick(d, y, out.x);
      t += st.ridge * Math.sin(st.across(out.x, y, a) * 95) * smooth(0.1, 0.7, edge);
      if (l.cap !== null) t = mix(t, 0.012, smooth(0.6, 0.68, y));
      // outside the hair line the shell dives under the skin
      const lift = edge > 0 ? 0.004 + (t - 0.004) * edge ** 0.6 : -0.03;
      up.set(out.x, (y - 0.5) * 0.9, out.z + 0.03).normalize();
      h.world(out.addScaledVector(up, lift));
    },
  });
  if (long) curtain(s, h, l, base, light, dark);
  if (l.style === 'ponytail') {
    s.tube([v3(0, 1.69, -0.1), v3(0, 1.7, -0.145), v3(0, 1.64, -0.175), v3(0, 1.54, -0.165), v3(0, 1.43, -0.15)], (t) => 0.012 + 0.03 * Math.sin(Math.min(1, t * 1.15 + 0.12) * Math.PI) ** 0.8, { seg: 22, round: 16, cell: 'hair', color: (u, _v, _p, c) => c.copy(base).lerp(light, 0.4 * Math.sin(u * 40) ** 2), bind: (_p, _u, v) => [B.head, B.neck, v * 0.5] });
    s.tube([v3(-0.018, 1.7, -0.128), v3(0, 1.718, -0.126), v3(0.018, 1.7, -0.128), v3(0, 1.682, -0.13)], 0.007, { loop: true, cell: 'cloth', color: l.color, bind: B.head });
  }
  if (l.style === 'bun') {
    s.add({
      nu: 30, nv: 14, closed: true, cell: 'hair', bind: B.head, color: (u, v, _p, c) => c.copy(base).lerp(Math.sin((u + v * 0.35) * 60) > 0 ? light : dark, 0.35),
      at: (u, v, out) => {
        const a = (u - 0.5) * Math.PI * 2;
        const e = (v - 0.5) * Math.PI;
        const r = 0.046 * (1 + 0.045 * Math.sin((u + v * 0.35) * 60));
        out.set(r * Math.cos(e) * Math.sin(a), 1.735 + r * 0.9 * Math.sin(e), -0.085 + r * Math.cos(e) * Math.cos(a));
      },
    });
  }
  if (l.beard === 2) beard(s, h, base, light, dark);
  if (l.cap !== null) cap(s, h, l.cap);
  if (l.glasses !== null) glasses(s, h, l.glasses);
}

/** Long hair: a closed sheet that falls from the temples around the back. */
function curtain(s: Sculpt, h: HeadShape, l: Look, base: THREE.Color, light: THREE.Color, dark: THREE.Color): void {
  const bottom = l.style === 'long' ? -0.42 : 0.02;
  const bind = (p: THREE.Vector3): Bind => [B.head, B.chest, 0.75 * smooth(1.52, 1.4, p.y)];
  const surf = (inner: boolean) => (u: number, v: number, out: THREE.Vector3): void => {
    const y = mix(bottom, 0.82, v);
    const open = mix(l.style === 'long' ? 74 : 66, 50, smooth(0.35, 0.82, y)) * DEG;
    const side = (u - 0.5) * 2; // -1..1 around the back
    const a = Math.PI + side * (Math.PI - open);
    h.skull(a, Math.max(0.46, y), out);
    out.y = y;
    const fall = smooth(0.5, -0.4, y);
    const tip = smooth(0, 0.12, v) ** 0.5;
    const edge = (1 - side ** 8) ** 0.5;
    let t = (0.062 + 0.02 * Math.sin(Math.min(1, fall * 1.4) * Math.PI)) * mix(0.75, 1, tip);
    t += 0.008 * Math.sin(a * 30 + y * 3) * (inner ? 0 : 1);
    if (inner) t = 0.012;
    else t = mix(0.012, t, edge * mix(0.35, 1, tip));
    const flat = 1 - 0.25 * fall * (l.style === 'long' ? 1 : 0.2);
    out.x = out.x * (1 - 0.12 * fall) + Math.sin(a) * t;
    out.z = out.z * flat + Math.cos(a) * t - 0.02 * fall;
    out.y -= 0.03 * Math.sin(a * 7) * (1 - v) ** 3;
    h.world(out);
  };
  const color = (u: number, _v: number, _p: THREE.Vector3, c: THREE.Color): void => void c.copy(base).lerp(Math.sin(u * 150) > 0 ? light : dark, 0.35);
  const uv = (u: number, v: number): [number, number] => [(u * 1.99) % 1, v];
  s.add({ nu: 72, nv: 26, cell: 'hair', bind, color, uv, at: surf(false) });
  s.add({ nu: 36, nv: 12, cell: 'hair', bind, color: (_u, _v, _p, c) => c.copy(dark).multiplyScalar(0.6), uv, at: surf(true), flip: true });
}

function beard(s: Sculpt, h: HeadShape, base: THREE.Color, light: THREE.Color, dark: THREE.Color): void {
  const color = (u: number, v: number, _p: THREE.Vector3, c: THREE.Color): void => void c.copy(base).lerp(Math.sin(u * 210 + v * 8) > 0 ? light : dark, 0.4);
  const top = curve([[0, 0.12], [18, 0.135], [30, 0.24], [50, 0.3], [70, 0.42], [80, 0.56], [90, 0.56]]);
  s.add({
    nu: 70, nv: 20, cell: 'hair', color, uv: (u, v) => [(u * 3) % 1, v], bind: (_p, _u, v) => [B.head, B.jaw, 0.8 * smooth(1, 0.5, v)],
    at: (u, v, out) => {
      const a = (u - 0.5) * 2 * 84 * DEG;
      const d = Math.abs(a) / DEG;
      const y = mix(0.004, top(d), v ** 0.8);
      h.skin(a, y, out);
      const edge = Math.min(smooth(1, 0.8, v), smooth(84, 74, d));
      const t = 0.045 * edge * (1 - 0.35 * smooth(40, 80, d)) - 0.004;
      out.x += Math.sin(a) * t;
      out.z += Math.cos(a) * t;
      out.y -= t * 0.9 * smooth(0.2, 0, y);
      h.world(out);
    },
  });
  // moustache
  s.sides(() => s.add({
    nu: 14, nv: 6, cell: 'hair', color, uv: (u, v) => [v * 0.4, u], bind: B.head,
    at: (u, v, out) => {
      const x = mix(0.002, 0.135, u);
      const c = 0.262 - 0.055 * u * u - 0.05 * smooth(0.6, 1, u);
      const w = 0.024 * (1 - 0.6 * u);
      const k = v * 2 - 1;
      h.world(h.face(x, c + k * w, 0.022 * Math.sqrt(1 - k * k) * (1 - u ** 4) - 0.002, out));
    },
  }));
}

function cap(s: Sculpt, h: HeadShape, color: number): void {
  const shell = (a: number, y: number, off: number, out: THREE.Vector3): void => {
    h.skull(a, y, out);
    up.set(out.x, (y - 0.5) * 1.1, out.z + 0.03).normalize();
    h.world(out.addScaledVector(up, off));
  };
  const seam = (a: number): number => Math.max(...[0, 60, 120, 180].map((d) => gauss(Math.abs(a) / DEG - d, 1.6)));
  s.add({
    nu: 96, nv: 22, closed: true, bind: B.head, color: (u, _v, _p, c) => c.set(color).multiplyScalar(1 - 0.35 * seam((u - 0.5) * 2 * Math.PI)),
    at: (u, v, out) => {
      const a = (u - 0.5) * Math.PI * 2;
      const low = 0.665 - 0.05 * smooth(60, 170, Math.abs(a) / DEG);
      shell(a, v < 0.09 ? low : mix(low, 1, ((v - 0.09) / 0.91) ** 0.8), v < 0.05 ? 0.01 : 0.055 + 0.03 * smooth(0.7, 1, v), out);
    },
  });
  s.ball(v3(0, HEAD.chin + HEAD.h * 1.092, HEAD.z - 0.008), 0.009, 0.005, 0.009, { color, bind: B.head });
  // visor: curved plate, two sides
  s.add({
    nu: 26, nv: 14, closed: true, bind: B.head, color: (_u, v, _p, c) => c.set(color).multiplyScalar(v > 0.5 ? 1 : 0.6),
    at: (u, v, out) => {
      // closed cross section: under side then top side
      const a = u * Math.PI * 2;
      const r = Math.sin(v * Math.PI);
      out.set(Math.sin(a) * 0.082 * r, 0, Math.cos(a) * 0.082 * r);
      out.z = out.z * (out.z > 0 ? 1.02 : 0.4) + 0.1;
      out.y = 1.672 - 0.004 * Math.cos(v * Math.PI) - 5.5 * out.x * out.x * 0.7 - 0.12 * (out.z - 0.1);
      out.z += HEAD.z;
    },
  });
  // stitched badge
  s.add({
    nu: 14, nv: 8, cell: 'print0', bind: B.head, color: 0xffffff,
    at: (u, v, out) => shell(((u - 0.5) * 44 + 0) * DEG, mix(0.72, 0.9, v), 0.071, out),
  });
}

function glasses(s: Sculpt, h: HeadShape, color: number): void {
  const metal = color === 0xb8863a;
  const o = { color, cell: metal ? 'metal' as const : 'gloss' as const, bind: B.head };
  const front = h.world(h.face(0.14, 0.56, 0, v3(0, 0, 0))).z + 0.007;
  const cy = HEAD.chin + HEAD.h * 0.462;
  const cx = 0.0345;
  const [rx, ry] = metal ? [0.0245, 0.0235] : [0.0265, 0.0205];
  const r = metal ? 0.0011 : 0.0019;
  const bow = (x: number): number => front - x * x * 3.2;
  const side = h.world(h.skull(Math.PI * 0.42, 0.52, v3(0, 0, 0)));
  s.sides(() => {
    s.tube(Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * Math.PI * 2;
      const k = metal ? 1 : 1 / (Math.abs(Math.cos(a)) ** 3 + Math.abs(Math.sin(a)) ** 3) ** 0.333;
      const x = cx + Math.cos(a) * rx * k;
      return v3(x, cy + Math.sin(a) * ry * k, bow(x));
    }), r, { ...o, loop: true, seg: 40, round: 6 });
    const x0 = cx + rx;
    s.tube([v3(x0, cy + 0.007, bow(x0)), v3(x0 + 0.007, cy + 0.008, bow(x0) - 0.004), v3(side.x + 0.006, cy + 0.008, side.z), v3(side.x + 0.005, cy + 0.006, -0.002), v3(side.x + 0.002, cy - 0.016, -0.022)], r * 1.1, { ...o, seg: 24, round: 6 });
  });
  s.tube([v3(-cx + rx - 0.001, cy + 0.004, bow(0.009)), v3(0, cy + 0.008, front + 0.001), v3(cx - rx + 0.001, cy + 0.004, bow(0.009))], r, { ...o, seg: 8, round: 6 });
}
