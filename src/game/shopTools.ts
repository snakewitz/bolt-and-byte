import * as THREE from 'three';
import { Builder, swatch, type Swatch } from './models/atlas';
import { extrude, font, geoOf, lathe, ring, type P3, type Pt, type ShopPens } from './shopShapes';

/** Real hand tools on the pegboard. Every tool hangs from (0, 0), the board surface is z = 0. */
const steel = (): Swatch => swatch(0xb9bec6, 0.3, 0.92);
const tool = (): Swatch => swatch(0x7d838c, 0.38, 0.85);
const black = (): Swatch => swatch(0x17181b, 0.65);

function hook(b: Builder, x: number, y: number, len = 0.032): void {
  b.box(0.012, 0.022, 0.002, steel(), x, y + 0.004, 0.001, 0);
  b.tube([[x, y, 0], [x, y, len - 0.006], [x, y + 0.002, len - 0.001], [x, y + 0.01, len]], 0.002, steel(), 12, 6);
}

function hammer(): Builder {
  const b = new Builder();
  const z = 0.02;
  // forged head: striking face left, split claw right
  b.add(extrude([[-0.03, -0.013], [0.012, -0.015], [0.045, -0.009], [0.072, -0.03], [0.066, -0.004], [0.04, 0.011], [0.012, 0.016], [-0.03, 0.013]], 0.022, { bevel: 0.003 }), tool(), 0, 0, z);
  b.cyl(0.0145, 0.0145, 0.026, steel(), -0.042, 0, z, 'x', 24);
  b.cyl(0.0115, 0.0115, 0.012, tool(), -0.026, 0, z, 'x', 24);
  b.add(lathe([[0.0085, -0.15], [0.009, -0.1], [0.0082, -0.03], [0.0095, 0.012], [0, 0.014]], 16), swatch(0xc79a5e, 0.5), 0, 0, z);
  b.add(lathe([[0, -0.295], [0.013, -0.292], [0.015, -0.28], [0.0125, -0.25], [0.0135, -0.2], [0.0118, -0.16], [0.0095, -0.15]], 18), swatch(0xb3261e, 0.6), 0, 0, z);
  for (let i = 0; i < 5; i++) b.add(new THREE.TorusGeometry(0.0132, 0.0009, 6, 20), black(), 0, -0.19 - i * 0.016, z, Math.PI / 2);
  hook(b, -0.016, -0.019, 0.04);
  hook(b, 0.016, -0.02, 0.04);
  return b;
}

function mallet(): Builder {
  const b = new Builder();
  const z = 0.034;
  b.cyl(0.026, 0.026, 0.056, black(), 0, 0, z, 'x', 28);
  for (const [s, c] of [[-1, 0xe8e4da], [1, 0xc9c4b8]] as const) b.add(lathe([[0.0265, 0], [0.028, 0.004], [0.028, 0.02], [0.024, 0.024], [0, 0.0245]], 28), swatch(c, 0.55), s * 0.028, 0, z, 0, 0, -s * Math.PI / 2);
  b.add(lathe([[0, -0.27], [0.0125, -0.268], [0.0135, -0.22], [0.0105, -0.14], [0.0095, -0.02], [0, -0.02]], 16), swatch(0xb98248, 0.5), 0, 0, z);
  hook(b, -0.017, -0.03, 0.06);
  hook(b, 0.017, -0.03, 0.06);
  return b;
}

function wrench(): Builder {
  const b = new Builder();
  const z = 0.012;
  const body: Pt[] = [[-0.007, -0.16], [0.007, -0.16], [0.011, -0.15], [0.0075, -0.05], [0.014, -0.035], [0.026, -0.022], [0.024, -0.012], [0.004, -0.012], [-0.002, 0.004], [0.004, 0.02], [-0.004, 0.026], [-0.017, 0.012], [-0.021, -0.012], [-0.016, -0.032], [-0.0075, -0.05], [-0.011, -0.15]];
  b.add(extrude(body, 0.011, { bevel: 0.0018, holes: [ring(0.0045, 16, 0, -0.148)] }), steel(), 0, 0, z, 0, 0, Math.PI);
  // sliding jaw and knurled worm
  b.add(extrude([[0.003, -0.01], [0.022, -0.014], [0.02, 0.002], [0.012, 0.012], [0.008, 0.002]], 0.008, { bevel: 0.0012 }), tool(), -0.002, 0.018, z + 0.0005, 0, 0, Math.PI);
  b.cyl(0.0052, 0.0052, 0.013, tool(), -0.012, 0.024, z + 0.003, 'x', 14);
  const moved = new Builder().merge(b, 0, -0.148);
  hook(moved, 0, -0.0045);
  return moved;
}

/** Pliers family: same forged joint, different jaws. Handles hang down, the joint rests on the hook. */
function pliers(grip: number, jaw: 'combi' | 'long' | 'cut' | 'strip'): Builder {
  const b = new Builder();
  const z = 0.014;
  const g = swatch(grip, 0.5);
  const jaws: Record<typeof jaw, Pt[]> = {
    combi: [[0.0004, -0.004], [0.012, -0.006], [0.0125, 0.008], [0.0095, 0.03], [0.007, 0.042], [0.0004, 0.042]],
    long: [[0.0004, -0.004], [0.011, -0.006], [0.0105, 0.01], [0.0055, 0.034], [0.0024, 0.07], [0.0004, 0.07]],
    cut: [[0.0004, -0.004], [0.012, -0.006], [0.0155, 0.006], [0.012, 0.02], [0.0004, 0.029]],
    strip: [[0.0004, -0.004], [0.012, -0.006], [0.014, 0.012], [0.0135, 0.046], [0.0095, 0.052], [0.0004, 0.052]],
  };
  for (const s of [-1, 1]) {
    const m = jaws[jaw].map(([x, y]): Pt => [x * s, y]);
    b.add(extrude(s < 0 ? m.reverse() : m, 0.011, { bevel: 0.0014 }), jaw === 'strip' ? tool() : steel(), 0, 0, z);
    const path: P3[] = [[s * 0.004, -0.004, z], [s * 0.011, -0.026, z], [s * 0.021, -0.06, z], [s * 0.022, -0.095, z], [s * 0.017, -0.128, z]];
    b.tube(path, 0.0042, tool(), 20, 8);
    b.tube(path.slice(1), 0.0066, g, 20, 12);
    b.tube(path.slice(2, 4), 0.0072, black(), 12, 12);
    b.add(new THREE.SphereGeometry(0.0066, 12, 8), g, s * 0.017, -0.128, z);
  }
  b.cyl(0.0125, 0.0125, 0.0125, tool(), 0, -0.004, z, 'z', 28);
  b.cyl(0.0058, 0.0058, 0.0145, steel(), 0, -0.004, z, 'z', 20);
  if (jaw === 'strip') for (let i = 0; i < 5; i++) b.cyl(0.0018 - i * 0.00022, 0.0018 - i * 0.00022, 0.0116, black(), 0, 0.012 + i * 0.008, z, 'z', 12);
  if (jaw === 'combi') for (let i = 0; i < 7; i++) b.box(0.007, 0.0006, 0.0003, black(), 0, 0.024 + i * 0.0025, z + 0.0056, 0);
  if (jaw === 'cut') b.box(0.001, 0.022, 0.0004, black(), 0, 0.014, z + 0.0056, 0);
  const moved = new Builder().merge(b, 0, 0.012);
  hook(moved, -0.0055, -0.012, 0.026);
  hook(moved, 0.0055, -0.012, 0.026);
  return moved;
}

function scissors(): Builder {
  const b = new Builder();
  const grip = swatch(0x2f6bb0, 0.5);
  for (const s of [-1, 1]) {
    const z = 0.008 + (s > 0 ? 0.0022 : 0);
    b.add(extrude([[-0.0055, 0.01], [0.0055, 0.01], [0.007, -0.03], [0.001, -0.098], [-0.002, -0.098]], 0.0018), steel(), 0, -0.048, z, 0, 0, s * 0.055);
    b.tube([[s * 0.0015, -0.046, z], [s * 0.006, -0.036, z], [s * 0.01, -0.03, z]], 0.0042, grip, 8, 8);
    const loop = new THREE.TorusGeometry(0.0145, 0.0042, 10, 28);
    b.add(loop.scale(0.9, 1.25, 1), grip, s * 0.0185, -0.0145, z, 0, 0, s * 0.35);
  }
  b.cyl(0.0035, 0.0035, 0.008, tool(), 0, -0.048, 0.009, 'z', 16);
  const moved = new Builder().merge(b, 0, -0.002);
  hook(moved, 0.0185, 0);
  hook(moved, -0.0185, 0);
  return moved;
}

/** Screwdriver standing in the rack: fluted two-component handle above y = 0, blade below. */
function screwdriver(b: Builder, x: number, z: number, k: number, len: number, color: number, flat: boolean): void {
  const flute: Pt[] = Array.from({ length: 36 }, (_, i): Pt => {
    const a = (i / 36) * Math.PI * 2;
    const r = 0.0135 * k * (1 - 0.09 * (0.5 + 0.5 * Math.cos(a * 6)));
    return [Math.cos(a) * r, Math.sin(a) * r];
  });
  const h = 0.078 * k + 0.012;
  b.add(extrude(flute, h, { bevel: 0.0025 }), swatch(color, 0.35), x, 0.014 + h / 2, z, Math.PI / 2);
  b.add(lathe([[0.0055, 0], [0.0105 * k, 0.003], [0.0085 * k, 0.012], [0.0115 * k, 0.0165]], 20), black(), x, 0, z);
  b.add(lathe([[0.012 * k, 0], [0.0125 * k, 0.004], [0.009 * k, 0.009], [0, 0.0105]], 20), black(), x, 0.0125 + h, z);
  const r = 0.0032 * k;
  b.cyl(r, r, len, steel(), x, -len / 2, z, 'y', 14);
  if (flat) b.add(extrude([[-r, 0.012], [r, 0.012], [r * 1.35, 0.002], [r * 1.35, 0], [-r * 1.35, 0], [-r * 1.35, 0.002]], 0.0014), tool(), x, -len - 0.009, z);
  else b.cyl(r * 0.96, r * 0.3, 0.009, tool(), x, -len - 0.0045, z, 'y', 4);
}

const DRIVERS: [string, number, number, number, boolean][] = [
  ['PH00', 0.62, 0.075, 0xe0a81c, false], ['PH0', 0.74, 0.09, 0xe0a81c, false], ['PH1', 0.9, 0.11, 0xe0a81c, false], ['PH2', 1.08, 0.14, 0xe0a81c, false],
  ['SL3', 0.74, 0.1, 0xb3261e, true], ['SL5', 1.0, 0.135, 0xb3261e, true], ['T10', 0.8, 0.09, 0x2f6bb0, false], ['T20', 0.95, 0.11, 0x2f6bb0, false],
];

function rack(p: ShopPens, wx: number, wy: number, wz: number): Builder {
  const b = new Builder();
  const w = 0.5;
  const gray = swatch(0x3a4049, 0.45, 0.4);
  b.box(w, 0.0025, 0.046, gray, 0, -0.0012, 0.023, 0);
  b.box(w, 0.03, 0.0025, gray, 0, 0.0135, 0.0012, 0);
  b.box(w, 0.018, 0.002, gray, 0, -0.0095, 0.0455, 0);
  DRIVERS.forEach(([name, k, len, color, flat], i) => {
    const x = -w / 2 + 0.036 + i * 0.061;
    screwdriver(b, x, 0.024, k, len, color, flat);
    p.prints.face(`drv-${name}`, 64, 24, (g, pw, ph) => {
      g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, pw, ph);
      g.fillStyle = '#1a1c20'; font(g, 18); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, pw / 2, ph / 2 + 1);
    }, 0.036, 0.0135, wx + x, wy - 0.0095, wz + 0.0469);
  });
  return b;
}

function hexKeys(): Builder {
  const b = new Builder();
  b.add(extrude([[-0.052, -0.008], [0.052, -0.02], [0.052, 0.006], [-0.052, 0.012]], 0.016, { bevel: 0.003 }), swatch(0xb3261e, 0.5), 0, 0, 0.012);
  for (let i = 0; i < 8; i++) {
    const x = 0.044 - i * 0.0125;
    const len = 0.115 - i * 0.0095;
    const r = 0.0031 - i * 0.00028;
    b.tube([[x, -len, 0.012], [x, -len * 0.5, 0.012], [x, 0.014, 0.012], [x, 0.0215 + r, 0.014], [x, 0.023 + r, 0.02], [x, 0.023 + r, 0.036 - i * 0.0014]], r, tool(), 26, 6);
  }
  hook(b, 0, 0.008, 0.03);
  return b;
}

function tweezers(kind: 0 | 1 | 2): Builder {
  const b = new Builder();
  const s = kind === 1 ? steel() : swatch(kind === 0 ? 0x24262b : 0x2f6bb0, 0.4, 0.3);
  const bend = kind === 2 ? 0.012 : 0;
  for (const k of [-1, 1]) {
    const pts: Pt[] = [[k * 0.0008, 0.004], [k * 0.0035, -0.03], [k * 0.0066, -0.065], [k * 0.0035, -0.095], [k * 0.0008 + bend, -0.122]];
    const inner = pts.map(([x, y], i): Pt => [x - k * (i === 4 ? 0.0004 : 0.0016), y]);
    b.add(extrude([...pts, ...inner.reverse()], 0.0095, { bevel: 0.0004 }), s, 0, 0, 0.012);
  }
  b.cyl(0.004, 0.004, 0.0102, s, 0, 0.001, 0.012, 'z', 14);
  hook(b, 0, -0.006, 0.026);
  return b;
}

function brush(kind: 'esd' | 'paint'): Builder {
  const b = new Builder();
  const bristle = swatch(kind === 'esd' ? 0x26282c : 0xd9c9a0, 0.95);
  const hx = kind === 'esd' ? 0.014 : 0.022;
  const col = swatch(kind === 'esd' ? 0x1c1d21 : 0xd9822b, 0.4);
  b.add(extrude([[-0.006, 0.01], [0.006, 0.01], [0.009, -0.05], [0.006, -0.085], [hx, -0.105], [-hx, -0.105], [-0.006, -0.085], [-0.009, -0.05]], 0.01, { bevel: 0.002, holes: [ring(0.003, 14, 0, 0.001)] }), col, 0, 0, 0.011);
  if (kind === 'paint') b.box(hx * 2 + 0.002, 0.022, 0.013, steel(), 0, -0.112, 0.011, 0.001);
  const y = kind === 'paint' ? -0.123 : -0.105;
  for (let i = 0; i < 13; i++) b.box(hx / 7.2, 0.034 - Math.abs(i - 6) * 0.0006, 0.009, bristle, (i - 6) * (hx / 6.4), y - 0.017, 0.011, 0, 0, 0, (i - 6) * 0.008);
  hook(b, 0, 0, 0.026);
  return b;
}

/** Digital caliper, jaws down. */
function caliper(p: ShopPens, wx: number, wy: number, wz: number): Builder {
  const b = new Builder();
  b.add(extrude([[-0.008, 0.02], [0.008, 0.02], [0.008, -0.175], [0.03, -0.18], [0.008, -0.2], [-0.008, -0.2], [-0.02, -0.185], [-0.008, -0.175]], 0.004, { bevel: 0.0005, holes: [ring(0.0035, 12, 0, 0.012)] }), steel(), 0, 0, 0.008);
  b.box(0.034, 0.072, 0.012, swatch(0x25282e, 0.45), 0.004, -0.118, 0.012, 0.003);
  b.add(extrude([[0.008, -0.152], [0.034, -0.158], [0.008, -0.17]], 0.0036), steel(), 0, 0, 0.0085);
  b.cyl(0.0062, 0.0062, 0.006, black(), 0.022, -0.146, 0.012, 'z', 18);
  p.prints.face('caliper', 72, 32, (g, w, h) => {
    g.fillStyle = '#b9c4b4'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1b2220'; font(g, 21, 'bold', 'monospace'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('12.40', w / 2, h / 2 + 1);
  }, 0.03, 0.0135, wx + 0.004, wy - 0.11, wz + 0.0183, { rz: -Math.PI / 2 });
  hook(b, 0, 0.0085, 0.026);
  return b;
}

/** Rolls of tape on long pegs, seen from the side like in every workshop. */
function tapes(b: Builder): void {
  const rolls: [number, number, number, number][] = [[0, 0.052, 0.026, 0x2f6bb0], [0.115, 0.046, 0.03, 0xc67a12], [0.222, 0.042, 0.024, 0x1b1c20], [0.322, 0.04, 0.034, 0xe8dfc6]];
  for (const [x, r, w, c] of rolls) {
    const core = 0.0195;
    const cy = -core + 0.004;
    const profile: Pt[] = [[core + 0.003, 0], [r - 0.001, 0], [r, 0.001], [r, w - 0.001], [r - 0.001, w], [core + 0.003, w]];
    b.add(lathe(profile, 40), swatch(c, 0.35), x, cy, 0.005, Math.PI / 2);
    b.add(lathe([[core + 0.0032, w + 0.0002], [core, w + 0.0002], [core, -0.0002], [core + 0.0032, -0.0002]], 32), swatch(0xa98455, 0.9), x, cy, 0.005, Math.PI / 2);
    for (let i = 1; i < 4; i++) b.add(new THREE.TorusGeometry(core + 0.003 + ((r - core - 0.003) * i) / 4, 0.00035, 4, 40), black(), x, cy, 0.005 + w);
    b.box(0.018, 0.0008, w - 0.002, swatch(c, 0.35), x + r * 0.72, cy - r * 0.7, 0.005 + w / 2, 0, 0, 0, 0.8);
    hook(b, x, 0, w + 0.018);
  }
}

function headphones(): Builder {
  const b = new Builder();
  const pad = swatch(0x222429, 0.8);
  const arc = (r: number, from: number, z: number): P3[] => Array.from({ length: 13 }, (_, i): P3 => { const a = from + (i / 12) * (Math.PI - from * 2); return [Math.cos(a) * r, Math.sin(a) * r * 1.05 - r * 1.05, z]; });
  b.tube(arc(0.083, -0.12, 0.045), 0.0055, swatch(0x34373e, 0.4, 0.3), 40, 8);
  b.tube(arc(0.077, 0.5, 0.045), 0.0088, pad, 30, 10);
  for (const s of [-1, 1]) {
    const x = s * 0.077;
    b.tube([[s * 0.0825, -0.096, 0.045], [s * 0.087, -0.112, 0.045], [s * 0.084, -0.13, 0.045]], 0.0045, steel(), 10, 8);
    b.add(lathe([[0.038, 0], [0.036, 0.014], [0.028, 0.021], [0, 0.022]], 32).scale(1, 1, 1.12), swatch(0x2a2d33, 0.4), x, -0.142, 0.045, 0, 0, -s * Math.PI / 2);
    b.add(new THREE.TorusGeometry(0.029, 0.011, 12, 32).scale(1.12, 1, 1).rotateY(Math.PI / 2), pad, x - s * 0.004, -0.142, 0.045);
    b.add(new THREE.TorusGeometry(0.0225, 0.0014, 8, 32).rotateY(Math.PI / 2), swatch(0xff8a1f, 0.4), x + s * 0.0205, -0.142, 0.045);
  }
  b.tube([[0.08, -0.182, 0.045], [0.076, -0.23, 0.03], [0.04, -0.262, 0.016], [0, -0.252, 0.014], [-0.03, -0.226, 0.013], [-0.02, -0.2, 0.012], [0.01, -0.21, 0.013], [0.02, -0.25, 0.014], [0.012, -0.29, 0.012]], 0.0019, black(), 60, 6);
  b.cyl(0.0032, 0.0018, 0.03, steel(), 0.0115, -0.302, 0.012, 'y', 12);
  hook(b, 0, -0.0165, 0.07);
  return b;
}

/** Wrist strap with its coiled grounding cord. */
function esdStrap(): Builder {
  const b = new Builder();
  const cord: P3[] = [];
  for (let i = 0; i <= 260; i++) {
    const t = i / 260;
    const a = Math.PI * (0.62 + t * 3.76);
    const r = 0.036 + Math.cos(t * 130) * 0.0034;
    cord.push([Math.cos(a) * r, -0.04 + Math.sin(a) * r, 0.012 + t * 0.01 + Math.sin(t * 130) * 0.0034]);
  }
  b.tube(cord, 0.0013, swatch(0xf2c230, 0.45), 620, 5);
  b.add(lathe([[0.0285, 0], [0.03, 0.0005], [0.03, 0.0155], [0.0285, 0.016], [0.0283, 0.008], [0.0285, 0]], 36).scale(1, 1, 0.75), swatch(0x2f6bb0, 0.85), 0, -0.118, 0.026, 0.2);
  b.box(0.02, 0.018, 0.004, black(), 0, -0.111, 0.0495, 0.001);
  b.cyl(0.0052, 0.0052, 0.005, steel(), 0, -0.111, 0.0525, 'z', 18);
  hook(b, 0, -0.0055, 0.04);
  return b;
}

/** Cans and bottles on the steel ledge below the board. */
function ledge(p: ShopPens, b: Builder, X: number, Y: number, Z: number): void {
  const st = swatch(0x3a4049, 0.45, 0.4);
  b.box(0.5, 0.003, 0.12, st, X, Y + 0.0135, Z, 0);
  b.box(0.5, 0.02, 0.003, st, X, Y + 0.004, Z + 0.0585, 0);
  for (const s of [-1, 1]) b.add(extrude([[0, 0], [0.1, 0], [0, -0.07]], 0.003), st, X + s * 0.235, Y + 0.012, Z - 0.058, 0, -Math.PI / 2);
  const y = Y + 0.015;
  // compressed air
  const cx = X - 0.18;
  b.add(lathe([[0.03, 0], [0.0325, 0.003], [0.0325, 0.006], [0.0315, 0.008], [0.0315, 0.17], [0.0325, 0.173], [0.029, 0.181], [0.012, 0.192], [0.012, 0.196], [0, 0.196]], 32), swatch(0xd7dbe0, 0.3, 0.7), cx, y, Z);
  b.add(lathe([[0.0319, 0.03], [0.0319, 0.16]], 32), swatch(0x1f6fb5, 0.35), cx, y, Z);
  b.box(0.016, 0.026, 0.034, swatch(0xb3261e, 0.4), cx, y + 0.21, Z + 0.004, 0.003);
  b.tube([[cx, y + 0.214, Z + 0.02], [cx + 0.002, y + 0.213, Z + 0.036]], 0.0011, swatch(0xe8f0f4, 0.3), 4, 6);
  p.prints.face('air-can', 96, 176, (g, w, h) => {
    g.fillStyle = '#1f6fb5'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; g.textAlign = 'center'; font(g, 26, '900'); g.fillText('AIR', w / 2, 40); g.fillText('JET', w / 2, 66);
    font(g, 11); g.fillText('DUST REMOVER', w / 2, 88);
    g.strokeStyle = '#fff'; g.lineWidth = 4; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(16, 110 + i * 14); g.quadraticCurveTo(48, 98 + i * 14, 80, 110 + i * 14); g.stroke(); }
    font(g, 11); g.fillText('400 ml', w / 2, 166);
  }, 0.04, 0.074, cx, y + 0.095, Z + 0.0322);
  // isopropyl alcohol
  const ix = X - 0.08;
  b.add(lathe([[0, 0], [0.029, 0], [0.031, 0.003], [0.031, 0.105], [0.026, 0.122], [0.0115, 0.13], [0.0115, 0.14]], 32), swatch(0xeef1f2, 0.35), ix, y, Z);
  b.add(lathe([[0.0135, 0.134], [0.0135, 0.15], [0.006, 0.153], [0.003, 0.175], [0, 0.176]], 20), swatch(0xc4231a, 0.4), ix, y, Z);
  p.prints.face('ipa', 112, 128, (g, w, h) => {
    g.fillStyle = '#f7f8f8'; g.fillRect(0, 0, w, h); g.fillStyle = '#c4231a'; g.fillRect(0, 0, w, 22);
    g.fillStyle = '#fff'; g.textAlign = 'center'; font(g, 13); g.fillText('FLAMMABLE', w / 2, 16);
    g.fillStyle = '#16181c'; font(g, 32, '900'); g.fillText('IPA', w / 2, 58); font(g, 12); g.fillText('ISOPROPYL', w / 2, 78); g.fillText('ALCOHOL 99.9%', w / 2, 94); font(g, 11, 'normal'); g.fillText('250 ml', w / 2, 116);
  }, 0.044, 0.05, ix, y + 0.056, Z + 0.0312);
  // multimeter with its leads, leaning on nothing: it stands on its own feet
  const mx = X + 0.04;
  b.box(0.078, 0.15, 0.034, swatch(0xe0a81c, 0.55), mx, y + 0.075, Z, 0.008);
  b.box(0.068, 0.14, 0.036, swatch(0x24262b, 0.5), mx, y + 0.075, Z, 0.005);
  b.cyl(0.018, 0.02, 0.008, swatch(0x3a3e46, 0.5), mx, y + 0.066, Z + 0.021, 'z', 28);
  b.box(0.004, 0.03, 0.004, swatch(0xf2f2f2, 0.5), mx, y + 0.066, Z + 0.026, 0.001);
  for (const [i, c] of [0xb3261e, 0x111214, 0xb3261e].entries()) b.cyl(0.0045, 0.0045, 0.003, swatch(c, 0.4), mx - 0.02 + i * 0.02, y + 0.022, Z + 0.0185, 'z', 14);
  p.prints.face('dmm', 96, 44, (g, w, h) => {
    g.fillStyle = '#aeb9a6'; g.fillRect(0, 0, w, h); g.fillStyle = '#18201c'; font(g, 30, 'bold', 'monospace'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('12.03', w / 2 - 4, h / 2 + 2); font(g, 11); g.fillText('V', w - 8, h / 2 + 8);
  }, 0.054, 0.0248, mx, y + 0.118, Z + 0.0183);
  // thermal paste syringes in a cup
  const px = X + 0.17;
  b.add(lathe([[0, 0.003], [0.03, 0.003], [0.033, 0.075], [0.035, 0.075], [0.032, 0], [0, 0]].reverse() as Pt[], 32), swatch(0x55606c, 0.45), px, y, Z);
  for (const [i, c] of [0x9aa0a8, 0xd9822b, 0x9aa0a8].entries()) {
    const t = new Builder();
    t.cyl(0.0068, 0.0068, 0.075, swatch(0xdfe3e6, 0.3), 0, 0.04, 0, 'y', 16);
    t.cyl(0.007, 0.007, 0.042, swatch(c, 0.4), 0, 0.045, 0, 'y', 16);
    t.box(0.026, 0.0025, 0.012, swatch(0xdfe3e6, 0.3), 0, 0.078, 0, 0.001);
    t.cyl(0.0028, 0.0028, 0.03, swatch(0xdfe3e6, 0.3), 0, 0.094, 0, 'y', 10);
    t.cyl(0.0095, 0.0095, 0.002, swatch(0xdfe3e6, 0.3), 0, 0.11, 0, 'y', 16);
    b.merge(t, px + (i - 1) * 0.013, y + 0.02, Z + (i % 2) * 0.012 - 0.006, 0, 0, (1 - i) * 0.16);
  }
}

/** All tools on the board. (x, y) = board center, z = its front face; `lx, ly, lz` = center of the ledge. */
export function buildTools(p: ShopPens, x: number, y: number, z: number, lx: number, ly: number, lz: number): void {
  const b = p.loose;
  // (dx, dy) = hanging point on the board, k = size of the tool (small, medium and large ones of the same pattern)
  const hang = (t: Builder, dx: number, dy: number, k = 1): Builder => b.raw(geoOf(t.build()).scale(k, k, k), x + dx, y + dy, z);
  hang(hammer(), -0.7, 0.43, 1.08);
  hang(mallet(), -0.54, 0.42, 1.12);
  hang(wrench(), -0.42, 0.43, 1.3);
  hang(wrench(), -0.35, 0.43, 0.95);
  hang(pliers(0xb3261e, 'combi'), -0.255, 0.38, 1.35);
  hang(pliers(0x2f6bb0, 'long'), -0.14, 0.36, 1.25);
  hang(pliers(0xe0a81c, 'cut'), -0.03, 0.39, 1.3);
  hang(pliers(0x2e7d4f, 'strip'), 0.085, 0.38, 1.35);
  hang(scissors(), 0.21, 0.42, 1.45);
  hang(headphones(), 0.42, 0.44, 1.05);
  hang(esdStrap(), 0.66, 0.42, 1.35);
  const rx = x - 0.5;
  const ry = y - 0.06;
  b.merge(rack(p, rx, ry, z), rx, ry, z);
  hang(hexKeys(), -0.1, 0.09, 1.4);
  ([0, 1, 2] as const).forEach((k) => hang(tweezers(k), 0.04 + k * 0.055, 0.1, 1.3));
  b.merge(caliper(p, x + 0.25, y + 0.1, z), x + 0.25, y + 0.1, z);
  hang(brush('esd'), 0.53, 0.12, 1.2);
  hang(brush('esd'), 0.6, 0.12, 1.45);
  hang(brush('paint'), 0.7, 0.12, 1.5);
  const t = new Builder();
  tapes(t);
  b.raw(geoOf(t.build()).scale(1.2, 1.2, 1.2), x + 0.27, y - 0.27, z);
  ledge(p, b, lx, ly, lz);
}
