import * as THREE from 'three';
import { torso, torsoBind, torsoV } from './body';
import { tint } from './head';
import type { Look } from './looks';
import { B, gauss, mix, smooth, spow, v3, type PointFn, type Sculpt } from './sculpt';

const P = v3(0, 0, 0);

/** Point on the torso at height y, `a` radians from the front, lifted by `off`. */
function on(at: PointFn, a: number, y: number, off: number): THREE.Vector3 {
  const u = 0.5 + a / (Math.PI * 2);
  const p = v3(0, 0, 0);
  at(u, torsoV(at, y, u), p);
  p.x += Math.sin(a) * off;
  p.z += Math.cos(a) * off;
  return p;
}

/** Front angle for a wanted x offset at height y. */
function angleFor(at: PointFn, x: number, y: number): number {
  let lo = 0;
  let hi = 1.5;
  for (let i = 0; i < 14; i++) {
    const m = (lo + hi) / 2;
    if (on(at, m, y, 0).x < Math.abs(x)) lo = m;
    else hi = m;
  }
  return ((lo + hi) / 2) * Math.sign(x);
}

export function buildTop(s: Sculpt, l: Look): void {
  const at = torso(l);
  const main = new THREE.Color(l.color);
  const deep = tint(l.color, -0.07);
  const uv = (u: number, _v: number, p: THREE.Vector3): [number, number] => [u, (p.y - 0.86) / 0.65];
  const cell = l.top === 'shirt' ? l.fabric : 'cloth';
  if (l.top === 'jacket') {
    const tee = torso({ ...l, top: 'tee' }, -0.005);
    s.add({ nu: 32, nv: 20, closed: true, color: l.accent, uv, bind: torsoBind, at: tee });
    collarRing(s, l, tint(l.accent, -0.05).getHex(), 0.005);
    // open front: the shell runs around the back from one zip edge to the other and folds inward there
    const gap = (v: number): number => mix(0.05, 0.075, smooth(0.1, 0.6, v)) + 0.03 * smooth(0.8, 1, v);
    s.add({
      nu: 56, nv: 32, color: (_u, _v, _p, c) => c.copy(main), uv, bind: torsoBind,
      at: (u, v, out) => {
        const t = u * 2 - 1;
        const g = gap(v);
        const e = Math.min(1, Math.abs(t) / 0.94);
        at((1 + 0.5 + (t < 0 ? -1 : 1) * e * (0.5 - g) + 0.5) % 1, v, out);
        const fold = smooth(0.94, 1, Math.abs(t));
        out.z -= fold * 0.011;
        out.x *= 1 + fold * 0.03;
      },
    });
    for (const sg of [-1, 1]) {
      s.tube(Array.from({ length: 12 }, (_, i) => { const v = mix(0.12, 0.99, i / 11); at(0.5 + sg * gap(v), v, P); return v3(P.x, P.y, P.z + 0.001); }), 0.0026, { seg: 60, round: 6, cell: 'metal', color: (_u, v, _p, c) => c.set(Math.round(v * 60) % 2 ? 0xc9ccd2 : 0x55585f), bind: torsoBind });
      s.tube([on(at, sg * 0.85, 1.05, 0.001), on(at, sg * 0.98, 1.0, 0.001), on(at, sg * 1.1, 0.955, 0.001)], 0.0032, { seg: 8, round: 6, color: deep.getHex(), bind: torsoBind });
    }
    standCollar(s, l, deep);
  } else s.add({ nu: 48, nv: 36, closed: true, cell, color: (_u, _v, _p, c) => c.copy(main), uv, bind: torsoBind, at });

  if (l.top === 'hoodie' || l.top === 'jacket') {
    const gap = l.top === 'jacket' ? 0.05 : 0;
    const base = torso(l, 0.003);
    s.add({ nu: 56, nv: 6, closed: gap === 0, cell: 'rib', color: (_u, _v, _p, c) => c.copy(deep), uv: (u, v) => [(u * 3) % 1, v * 0.3], bind: torsoBind, at: (u, v, out) => base(gap ? (1 + gap + u * (1 - gap * 2) + 0.5) % 1 : u, mix(0.02, 0.17, v), out) });
  } else {
    const y = 0.878;
    s.tube(Array.from({ length: 24 }, (_, i) => on(at, (i / 24) * Math.PI * 2 - Math.PI, y, 0.0003)), 0.0012, { loop: true, seg: 60, round: 5, color: deep.getHex(), bind: torsoBind });
  }
  if (l.top === 'tee') collarRing(s, l, deep.getHex(), 0.0062);
  if (l.top === 'hoodie') hood(s, l, at, deep);
  if (l.top === 'shirt') shirtFront(s, l);
  if (l.print !== null && l.top !== 'jacket') {
    const y0 = l.top === 'hoodie' ? 1.16 : 1.14;
    const skin = torso(l, 0.0016);
    s.add({
      nu: 24, nv: 24, cell: `print${l.print}` as const, color: 0xffffff, bind: torsoBind,
      at: (u, v, out) => {
        const u1 = 0.5 + (u - 0.5) * 0.235;
        skin(u1, torsoV(skin, y0 + v * 0.2, u1), out);
      },
    });
  }
  if (l.bag !== 'none') bag(s, l);
}

/** Round neckline ribbing. */
function collarRing(s: Sculpt, l: Look, color: number, r: number): void {
  const w = (l.fem ? 0.068 : 0.071) + l.build * 0.011;
  s.tube(Array.from({ length: 20 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    const c = Math.cos(a);
    return v3(Math.sin(a) * w, 1.474 - 0.021 * c - 0.012 * smooth(0.3, 1, c), -0.012 + c * (c > 0 ? 0.062 + l.build * 0.006 : 0.066 + l.build * 0.008));
  }), r, { loop: true, seg: 48, round: 8, cell: 'rib', uv: (u, v) => [(v * 4) % 1, u * 0.2], color, bind: B.chest });
}

/** Standing collar of a jacket, open in front. */
function standCollar(s: Sculpt, l: Look, color: THREE.Color): void {
  const w = (l.fem ? 0.074 : 0.08) + l.build * 0.012;
  s.add({
    nu: 40, nv: 12, both: true, color: (_u, _v, _p, c) => c.copy(color), bind: (p) => [B.chest, B.neck, 0.35 * smooth(1.48, 1.53, p.y)],
    at: (u, v, out) => {
      const a = (u - 0.5) * 2 * 2.55 + Math.PI;
      const c = Math.cos(a);
      const t = v < 0.5 ? v * 2 : 2 - v * 2; // up outside, down inside
      const thick = v < 0.5 ? 0.004 : -0.003;
      const flare = 1 + 0.13 * t;
      out.set(Math.sin(a) * (w * flare + thick), 1.462 - 0.024 * c + 0.05 * t, -0.012 + c * ((c > 0 ? 0.075 : 0.07 + l.build * 0.01) * flare + thick));
    },
  });
}

function hood(s: Sculpt, l: Look, at: PointFn, deep: THREE.Color): void {
  const main = new THREE.Color(l.color);
  const w = 0.088 + l.build * 0.012;
  // collar roll that widens into the hood lying on the back
  s.add({
    nu: 44, nv: 22, closed: true, bind: B.chest, color: (_u, v, _p, c) => c.copy(main).lerp(deep, v > 0.3 && v < 0.7 ? 1 : 0),
    at: (u, v, out) => {
      const a = (u - 0.5) * Math.PI * 2; // 0 = front
      const c = Math.cos(a);
      const back = smooth(0.5, -0.9, c);
      const g = v * Math.PI * 2;
      const r = mix(0.014, 0.036, back);
      const h = mix(0.017, 0.052, back);
      const cr = mix(w - 0.006, w + 0.022, back);
      out.set(Math.sin(a) * (cr + r * Math.cos(g)), 1.472 - 0.028 * c - 0.03 * back - 0.016 * smooth(0.6, 1, c) + h * Math.sin(g), -0.014 + c * ((c > 0 ? cr * 0.88 : cr * 0.98) + r * Math.cos(g)));
      out.y += 0.004 * Math.sin(a * 9) * back;
    },
    flip: true,
  });
  // point of the hood on the back
  s.add({
    nu: 26, nv: 14, bind: (p) => [B.chest, B.spine, 0.2 * smooth(1.35, 1.25, p.y)], color: (_u, _v, _p, c) => c.copy(main), flip: true,
    at: (u, v, out) => {
      const t = u * 2 - 1;
      const y = mix(1.27 + 0.1 * t * t, 1.43, v);
      const half = 0.125 * Math.sin(mix(0.25, 1, v) * Math.PI * 0.5);
      const x = t * half;
      const q = on(at, Math.PI - angleFor(at, x || 0.0001, y) * 1, y, 0);
      out.set(x, y, q.z - 0.004 - 0.036 * (1 - t * t) ** 0.6 * smooth(-0.02, 0.45, v));
    },
  });
  // draw cords with metal tips
  s.sides(() => {
    const p = [v3(0.03, 1.436, 0), v3(0.036, 1.4, 0), v3(0.037, 1.35, 0), v3(0.041, 1.29, 0)];
    for (const q of p) q.z = on(at, angleFor(at, q.x, Math.min(1.43, q.y)), Math.min(1.43, q.y), 0).z + 0.006;
    s.tube(p, 0.0026, { seg: 14, round: 6, color: 0xf1ede2, bind: B.chest });
    const e = p[3]!;
    s.ball(v3(e.x, e.y - 0.005, e.z), 0.0036, 0.009, 0.0036, { cell: 'metal', color: 0xb9bdc4, bind: B.chest, seg: 8 });
  });
  // kangaroo pocket
  const px = torso(l, 0.006);
  s.add({
    nu: 26, nv: 14, bind: torsoBind, color: (u, v, _p, c) => c.copy(main).lerp(deep, Math.min(u, 1 - u) < 0.05 || v > 0.93 ? 1 : 0),
    at: (u, v, out) => {
      const half = 0.112 - 0.045 * smooth(0.25, 1, v);
      const y = mix(0.945, 1.085, v);
      const a = angleFor(px, (u * 2 - 1) * half || 0.0001, y);
      const rim = smooth(0, 0.07, Math.min(u, 1 - u, v, 1 - v));
      out.copy(on(px, a, y, (rim - 1) * 0.006 + 0.004 * gauss(v - 0.4, 0.3)));
    },
  });
}

function shirtFront(s: Sculpt, l: Look): void {
  const main = new THREE.Color(l.color);
  const cell = l.fabric;
  const lift = torso(l, 0.0028);
  // button strip
  s.add({
    nu: 6, nv: 36, cell, bind: torsoBind, color: (u, _v, _p, c) => c.copy(main).multiplyScalar(Math.min(u, 1 - u) < 0.1 ? 0.75 : 1), uv: (u, _v, p) => [0.5 + (u - 0.5) * 0.03, (p.y - 0.86) / 0.65],
    at: (u, v, out) => { out.copy(on(lift, angleFor(lift, (u - 0.5) * 0.032 || 0.0001, 1.2), mix(0.872, 1.437, v), u === 0 || u === 1 ? -0.003 : 0)); },
  });
  for (let i = 0; i < 6; i++) {
    const p = on(lift, 0, 0.93 + i * 0.087, 0.0012);
    s.ball(p, 0.0052, 0.0052, 0.0018, { cell: 'gloss', color: 0xf3efe4, bind: torsoBind, seg: 12 });
    s.ball(v3(p.x, p.y, p.z + 0.0012), 0.0018, 0.0018, 0.0012, { cell: 'flat', color: 0x6b665c, bind: torsoBind, seg: 6 });
  }
  // chest pocket
  s.add({
    nu: 10, nv: 10, cell, bind: torsoBind, color: (u, v, _p, c) => c.copy(main).multiplyScalar(Math.min(u, 1 - u, v) < 0.06 || v > 0.85 ? 0.78 : 1), uv: (u, _v, p) => [0.62 + (u - 0.5) * 0.1, (p.y - 0.86) / 0.65],
    at: (u, v, out) => { out.copy(on(lift, angleFor(lift, 0.078 + (u - 0.5) * 0.078, 1.25), mix(1.2 - 0.012 * (1 - Math.abs(u * 2 - 1)), 1.29, v), Math.min(u, 1 - u, v, 1 - v) < 0.01 ? -0.002 : 0)); },
  });
  // folded collar: stands up at the neck, falls outside, with two points in front
  const w = (l.fem ? 0.068 : 0.074) + l.build * 0.012;
  s.add({
    nu: 56, nv: 14, both: true, cell: l.fabric === 'plaid' ? 'plaid' : 'cloth', uv: (u, v) => [u, v * 0.14], bind: (p) => [B.chest, B.neck, 0.3 * smooth(1.48, 1.53, p.y)], color: (_u, v, _p, c) => c.copy(main).multiplyScalar(v > 0.95 ? 0.8 : 1),
    at: (u, v, out) => {
      const a = Math.PI + (u - 0.5) * 2 * (Math.PI - 0.13); // around the back
      const c = Math.cos(a);
      const front = smooth(0.55, 1, c);
      const point = front ** 2.5;
      const up = v < 0.4 ? v / 0.4 : 1;
      const down = v < 0.4 ? 0 : (v - 0.4) / 0.6;
      const fall = mix(0.042, 0.068, point);
      const r = w + 0.004 * up + down * mix(0.026, 0.016, front);
      out.set(Math.sin(a) * r + Math.sin(a) * point * down * 0.05, 1.472 - 0.026 * c - 0.012 * front + 0.034 * up - fall * down, -0.012 + c * (r * (c > 0 ? 0.92 : 1.02)) + point * down * 0.012);
      // the fold lies on the shirt, never inside it
      if (down > 0 && out.y < 1.475) {
        const q = on(lift, Math.atan2(out.x, out.z + 0.01), out.y, 0.004);
        const k = Math.hypot(q.x, q.z + 0.01) / Math.hypot(out.x, out.z + 0.01);
        if (k > 1) out.set(out.x * k, out.y, (out.z + 0.01) * k - 0.01);
      }
    },
  });
}

function bag(s: Sculpt, l: Look): void {
  const at = torso(l, 0.002);
  const canvas = l.bag === 'backpack' ? 0x3a4152 : 0x7a5236;
  const dark = tint(canvas, -0.08);
  const trim = l.bag === 'backpack' ? 0xffb347 : 0xc9a063;
  const strap = (pts: THREE.Vector3[], half: number): void => {
    const crv = new THREE.CatmullRomCurve3(pts);
    const t = v3(0, 0, 0);
    const side = v3(0, 0, 0);
    s.add({
      nu: 8, nv: 44, closed: true, cell: l.bag === 'messenger' ? 'leather' : 'cloth', color: (_u, _v, _p, c) => c.copy(dark), bind: torsoBind,
      at: (u, v, out) => {
        crv.getPointAt(v, out);
        crv.getTangentAt(v, t);
        const nrm = v3(out.x * 0.8, 0.25 * smooth(1.35, 1.46, out.y), out.z).normalize();
        side.crossVectors(t, nrm).normalize();
        const a = u * Math.PI * 2;
        out.addScaledVector(side, Math.cos(a) * half).addScaledVector(nrm, 0.0055 + Math.sin(a) * 0.004);
      },
    });
  };
  if (l.bag === 'backpack') {
    const pack = (z0: number, cy: number, w: number, h: number, d: number, color: number): void => s.add({
      nu: 40, nv: 24, closed: true, bind: (p) => [B.chest, B.spine, 0.4 * smooth(1.25, 1.05, p.y)], color: (_u, v, _p, c) => c.set(color).multiplyScalar(Math.abs(v - 0.72) < 0.02 ? 0.5 : 1),
      at: (u, v, out) => {
        const a = (u - 0.5) * Math.PI * 2;
        const e = (v - 0.5) * Math.PI;
        const r = spow(Math.cos(e), 0.35);
        out.set(w * spow(Math.sin(a), 0.5) * r, cy + h * spow(Math.sin(e), 0.6), z0 + d * spow(Math.cos(a), 0.5) * r);
      },
    });
    const back = on(at, Math.PI, 1.25, 0).z;
    pack(back - 0.062, 1.2, 0.138, 0.205, 0.062, canvas);
    pack(back - 0.128, 1.12, 0.108, 0.1, 0.026, tint(canvas, 0.04).getHex());
    s.tube([v3(-0.03, 1.39, back - 0.03), v3(-0.025, 1.43, back - 0.035), v3(0.025, 1.43, back - 0.035), v3(0.03, 1.39, back - 0.03)], 0.006, { seg: 14, color: dark.getHex(), bind: B.chest });
    s.tube([v3(-0.07, 1.185, back - 0.152), v3(0, 1.19, back - 0.156), v3(0.07, 1.185, back - 0.152)], 0.0025, { seg: 10, round: 6, cell: 'metal', color: trim, bind: B.chest });
    s.sides(() => strap([v3(0.085, 1.4, back - 0.01), on(at, 2.3, 1.445, 0.002), on(at, 1.45, 1.452, 0.004), on(at, 0.95, 1.4, 0.003), on(at, 0.82, 1.3, 0.002), on(at, 0.95, 1.2, 0.002), on(at, 1.3, 1.1, 0.003), on(at, 2.1, 1.06, 0.004), v3(0.1, 1.05, back - 0.02)], 0.019));
    return;
  }
  // messenger bag on the hip, strap across the chest
  const hx = 0.215 + l.build * 0.03;
  s.add({
    nu: 36, nv: 20, closed: true, cell: 'leather', bind: B.hips, color: (_u, v, p, c) => c.set(canvas).multiplyScalar(p.x > hx + 0.02 && v > 0.36 && v < 0.4 ? 0.55 : 1),
    at: (u, v, out) => {
      const a = (u - 0.5) * Math.PI * 2;
      const e = (v - 0.5) * Math.PI;
      const r = spow(Math.cos(e), 0.3);
      out.set(hx + 0.04 * spow(Math.sin(a), 0.6) * r, 0.86 + 0.105 * spow(Math.sin(e), 0.5), -0.05 + 0.145 * spow(Math.cos(a), 0.4) * r);
    },
  });
  for (const z of [-0.11, 0.01]) s.ball(v3(hx + 0.041, 0.825, z), 0.004, 0.013, 0.011, { cell: 'metal', color: trim, bind: B.hips, seg: 10 });
  strap([v3(hx - 0.02, 0.955, 0.06), on(at, 1.05, 1.03, 0.004), on(at, 0.55, 1.14, 0.003), on(at, -0.02, 1.27, 0.003), on(at, -0.75, 1.4, 0.004), on(at, -1.5, 1.453, 0.006), on(at, -2.4, 1.43, 0.004), on(at, -3.0, 1.3, 0.004), on(at, -3.9, 1.13, 0.004), on(at, -4.5, 1.02, 0.006), v3(hx - 0.02, 0.955, -0.14)], 0.017);
}
