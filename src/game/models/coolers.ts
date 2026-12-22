import * as THREE from 'three';
import type { CoolerDef } from '../../sim/parts/types';
import { Builder, swatch, type Swatch } from './atlas';
import { fanFrame, line } from './fans';
import { fanRotor } from './kit';

/** CPU coolers. Native pose: contact face at -y, height along +y. AIO: pump at x = -0.12, radiator towards +x. */
interface TowerLook {
  towers: 1 | 2;
  fans: 1 | 2;
  fin: number;
  pipes: number;
  pipe: number;
  frame: number;
  blade: number;
  cap?: number;
  ink?: string;
}
const TOWER: Record<string, TowerLook> = {
  'cooler-coolermaster-hyper-212': { towers: 1, fans: 1, fin: 0x23262b, pipes: 4, pipe: 0x2b2e34, frame: 0x17181c, blade: 0x24272d, cap: 0x15171a, ink: '#d8dbe0' },
  'cooler-arctic-freezer-34-esports-duo': { towers: 1, fans: 2, fin: 0xb9bfc8, pipes: 4, pipe: 0xb9bfc8, frame: 0x1b1d21, blade: 0xe4e6ea, cap: 0x1b1d21, ink: '#ffffff' },
  'cooler-noctua-nh-d15': { towers: 2, fans: 2, fin: 0xcfd4db, pipes: 6, pipe: 0xcfd4db, frame: 0xcdb791, blade: 0x6e3f2b },
  'cooler-bequiet-pure-rock-2': { towers: 1, fans: 1, fin: 0xc3c8d0, pipes: 4, pipe: 0xb87333, frame: 0x17181c, blade: 0x1f2126, cap: 0x9aa0a8, ink: '#15171a' },
  'cooler-thermalright-peerless-assassin-120': { towers: 2, fans: 2, fin: 0xc3c8d0, pipes: 6, pipe: 0xc3c8d0, frame: 0x1a1b1f, blade: 0x26292f },
  'cooler-deepcool-ak400': { towers: 1, fans: 1, fin: 0xb4bac3, pipes: 4, pipe: 0xb87333, frame: 0x16171a, blade: 0x202328, cap: 0x131417, ink: '#22c7a9' },
};
const FALLBACK: TowerLook = TOWER['cooler-deepcool-ak400']!;

export function buildCooler(d: CoolerDef): THREE.Group {
  if (d.kind === 'stock') return stock(d);
  if (d.kind === 'aio') return aio(d);
  if (d.kind === 'lowprofile') return lowProfile(d);
  return tower(d);
}

/** Copper contact plate, steel bracket and four sprung mounting screws. */
function mount(b: Builder, y0: number, plate: Swatch): void {
  const steel = swatch(0xa6acb4, 0.35, 0.9);
  b.box(0.038, 0.003, 0.038, swatch(0xc47a45, 0.25, 0.95), 0, y0 + 0.0015, 0, 0.0004);
  b.box(0.042, 0.011, 0.042, plate, 0, y0 + 0.0082, 0, 0.001);
  for (const z of [-0.028, 0.028]) {
    b.box(0.088, 0.0018, 0.012, steel, 0, y0 + 0.0125, z, 0.0006);
    for (const x of [-0.039, 0.039]) {
      b.cyl(0.0024, 0.0024, 0.013, steel, x, y0 + 0.0075, z, 'y', 12);
      b.cyl(0.0042, 0.0042, 0.004, swatch(0x24272c, 0.4, 0.6), x, y0 + 0.0155, z, 'y', 18);
    }
  }
}

function tower(d: CoolerDef): THREE.Group {
  const g = new THREE.Group();
  const turn = d.size[0] < 0.1; // some data sheets give the airflow along x
  const inner = new THREE.Group();
  if (turn) inner.rotation.y = Math.PI / 2;
  g.add(inner);
  const [w, dd] = turn ? [d.size[2], d.size[0]] : [d.size[0], d.size[2]];
  const h = d.size[1];
  const l = TOWER[d.id] ?? FALLBACK;
  const y0 = -h / 2;
  const y1 = h / 2;
  const b = new Builder();
  const fin = swatch(l.fin, 0.32, 0.85);
  const pipe = swatch(l.pipe, 0.25, 0.95);
  const ft = l.towers === 2 && dd < 0.12 ? 0.02 : 0.025;
  const td = (dd - l.fans * ft) / l.towers;
  // from +z backwards: fan, tower, (fan, tower)
  const towerZ: number[] = [];
  const fanZ: number[] = [];
  let z = dd / 2;
  for (let i = 0; i < 2; i++) {
    if (i < l.fans) {
      fanZ.push(z - ft / 2);
      z -= ft;
    }
    if (i < l.towers) {
      towerZ.push(z - td / 2);
      z -= td;
    }
  }
  mount(b, y0, swatch(0x9aa0a8, 0.4, 0.85));
  const fy0 = y0 + 0.04;
  const fy1 = y1 - 0.0045;
  const n = Math.round((fy1 - fy0) / 0.0023);
  const depth = td - 0.002;
  for (const tz of towerZ) {
    for (let i = 0; i <= n; i++) {
      const y = fy0 + ((fy1 - fy0) * i) / n;
      b.box(w - 0.004, 0.00045, depth, fin, 0, y, tz, 0);
      if (i % 2) for (const s of [-1, 1]) b.box(0.0012, 0.0024, depth * 0.3, fin, s * (w / 2 - 0.0024), y, tz, 0); // folded, interlocking edges
    }
    if (l.cap !== undefined) b.box(w - 0.002, 0.0028, depth + 0.001, swatch(l.cap, 0.35, 0.5), 0, y1 - 0.0018, tz, 0.0008);
  }
  // heatpipes: across the base, up through the fins, crimped ends on top
  const bend = y0 + 0.0085;
  for (let i = 0; i < l.pipes; i++) {
    const k = (i / (l.pipes - 1) - 0.5) * 2;
    const single = l.towers === 1;
    const leg = single ? 0.026 + (i % 2) * 0.017 : 0;
    const [p, q] = single ? [k * depth * 0.32, leg] : [k * (w * 0.36), 0];
    const pts: [number, number, number][] = single
      ? [[-q, y1 + 0.001, towerZ[0]! + p], [-q, y0 + 0.034, towerZ[0]! + p], [-q * 0.72, bend + 0.004, p * 0.9], [0, bend, k * 0.014], [q * 0.72, bend + 0.004, p * 0.9], [q, y0 + 0.034, towerZ[0]! + p], [q, y1 + 0.001, towerZ[0]! + p]]
      : [[p, y1 + 0.001, towerZ[0]!], [p, y0 + 0.036, towerZ[0]!], [p * 0.6, bend + 0.006, towerZ[0]! * 0.6], [k * 0.015, bend, 0], [p * 0.6, bend + 0.006, towerZ[1]! * 0.6], [p, y0 + 0.036, towerZ[1]!], [p, y1 + 0.001, towerZ[1]!]];
    b.tube(pts, 0.003, pipe, 48, 10);
    const ends = single ? [[-q, towerZ[0]! + p], [q, towerZ[0]! + p]] : [[p, towerZ[0]!], [p, towerZ[1]!]];
    for (const [x, ez] of ends) b.cyl(0.0012, 0.003, 0.003, pipe, x!, y1 + 0.0024, ez!, 'y', 12);
  }
  // fans, clipped on with spring wire
  const S = Math.min(0.12, h - 0.036);
  const cy = y1 - S / 2 - 0.001;
  const wire = swatch(0xcfd4db, 0.25, 0.95);
  for (const fz of fanZ) {
    b.merge(fanFrame(S, ft, swatch(l.frame, 0.55), d.brand), 0, cy, fz);
    for (const s of [-1, 1]) {
      const x = s * (S / 2 + 0.0008);
      b.tube([[s * (S / 2 - 0.007), cy + S * 0.4375, fz + ft / 2 + 0.0008], [x, cy + S * 0.4, fz + ft * 0.3], [x + s * 0.0006, cy + S * 0.22, fz - ft / 2 - 0.006], [x + s * 0.0006, cy - S * 0.22, fz - ft / 2 - 0.006], [x, cy - S * 0.4, fz + ft * 0.3], [s * (S / 2 - 0.007), cy - S * 0.4375, fz + ft / 2 + 0.0008]], 0.0007, wire, 40, 6);
    }
    fanRotor(inner, S * 0.45, 0, cy, fz + 0.001, 'z', l.blade, 9);
  }
  // brand on the top plate
  if (l.cap !== undefined) b.label(`cooler-${d.id}`, 160, 32, line(d.brand, `#${l.cap.toString(16).padStart(6, '0')}`, l.ink ?? '#ffffff'), 0.05, 0.01, 0, y1 - 0.0002, towerZ[0]!, -Math.PI / 2);
  inner.add(b.build(true));
  return g;
}

/** Round aluminium cooler that comes in the CPU box: radial fins, solid core, shrouded fan on top, four mounting arms. */
function stock(d: CoolerDef): THREE.Group {
  const g = new THREE.Group();
  const b = new Builder();
  const [w, h] = d.size;
  const y0 = -h / 2;
  const y1 = h / 2;
  const R = w / 2 - 0.001;
  const alu = swatch(0xc6ccd4, 0.35, 0.85);
  const black = swatch(0x17181c, 0.5);
  const intel = d.brand === 'Intel';
  const finTop = y1 - 0.021;
  b.cyl(0.0165, 0.0165, 0.003, swatch(intel ? 0xc47a45 : 0xd7dbe1, 0.25, 0.95), 0, y0 + 0.0015, 0, 'y', 36);
  b.cyl(0.0175, 0.0165, finTop - y0 - 0.003, alu, 0, (finTop + y0 + 0.003) / 2, 0, 'y', 36);
  // forked, slightly swept radial fins
  const N = 44;
  const fh = finTop - y0 - 0.007;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const [r0, r1] = [0.016, R - 0.002];
    const rm = (r0 + r1) / 2;
    b.box(r1 - r0, fh, 0.0008, alu, Math.cos(a) * rm, y0 + 0.007 + fh / 2, Math.sin(a) * rm, 0, 0, -a + 0.16);
    const a2 = a + Math.PI / N;
    b.box((r1 - r0) * 0.52, fh, 0.0007, alu, Math.cos(a2) * (r1 - (r1 - r0) * 0.26), y0 + 0.007 + fh / 2, Math.sin(a2) * (r1 - (r1 - r0) * 0.26), 0, 0, -a2 + 0.16);
  }
  // shroud around the fan
  const sh: [number, number][] = [[R - 0.0025, finTop - 0.003], [R - 0.0025, y1 - 0.003], [R - 0.001, y1], [R + 0.0006, y1 - 0.0008], [R + 0.0006, finTop - 0.004], [R - 0.0025, finTop - 0.003]];
  b.add(new THREE.LatheGeometry(sh.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 48), black);
  if (intel) b.add(new THREE.TorusGeometry(R - 0.0004, 0.0009, 8, 48).rotateX(Math.PI / 2), swatch(0x1f6fd0, 0.3), 0, y1 - 0.0002, 0);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    b.box(R * 0.8, 0.0022, 0.004, black, Math.cos(a) * R * 0.55, finTop + 0.0025, Math.sin(a) * R * 0.55, 0.0005, 0, -a);
  }
  // mounting arms with sprung screws (AMD) or push pins (Intel)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const a = Math.atan2(sz * (intel ? 1 : 0.72), sx);
    const r = intel ? 0.0505 : 0.047;
    b.box(0.018, 0.0026, 0.008, black, Math.cos(a) * (r - 0.009), y0 + 0.012, Math.sin(a) * (r - 0.009), 0.0006, 0, -a);
    const [px, pz] = [Math.cos(a) * r, Math.sin(a) * r];
    b.cyl(0.005, 0.005, 0.005, black, px, y0 + 0.0125, pz, 'y', 18);
    if (intel) {
      b.cyl(0.0034, 0.0034, 0.014, swatch(0x24262b, 0.5), px, y0 + 0.021, pz, 'y', 14);
      b.cyl(0.0052, 0.0052, 0.003, swatch(0xe4e6ea, 0.5), px, y0 + 0.0285, pz, 'y', 18);
    } else {
      for (let k = 0; k < 4; k++) b.add(new THREE.TorusGeometry(0.0032, 0.0005, 6, 14).rotateX(Math.PI / 2), swatch(0xcfd4db, 0.25, 0.95), px, y0 + 0.016 + k * 0.0015, pz);
      b.cyl(0.0036, 0.0036, 0.0022, swatch(0xb9bec6, 0.3, 0.9), px, y0 + 0.0232, pz, 'y', 18);
    }
  }
  const hubR = R * 0.33;
  b.add(new THREE.CircleGeometry(hubR, 32), swatch(0x111215, 0.4), 0, y1 - 0.0012, 0, -Math.PI / 2);
  b.label(`stock-${d.id}`, 96, 40, line(d.brand.toUpperCase(), '#111215', intel ? '#5ab0ff' : '#e8eaee', 0.66), hubR * 1.4, hubR * 0.58, 0, y1 - 0.001, 0, -Math.PI / 2);
  g.add(b.build(true));
  fanRotor(g, R - 0.0036, 0, y1 - 0.0062, 0, 'y', 0x202329, 7);
  return g;
}

/** Flat top-blow cooler: C-shaped heatpipes, a low fin stack and a slim fan lying on it. */
function lowProfile(d: CoolerDef): THREE.Group {
  const g = new THREE.Group();
  const b = new Builder();
  const [w, h, dd] = d.size;
  const y0 = -h / 2;
  const y1 = h / 2;
  const ft = 0.0145;
  const fin = swatch(0xcfd4db, 0.32, 0.85);
  mount(b, y0, swatch(0xb4bac3, 0.35, 0.85));
  const [f0, f1] = [y0 + 0.026, y1 - ft - 0.0006];
  const n = 46;
  for (let i = 0; i <= n; i++) b.box(0.0005, f1 - f0, dd - 0.002, fin, (i / n - 0.5) * (w - 0.002), (f0 + f1) / 2, 0, 0);
  for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * 0.011;
    const wide = (i - 1.5) * 0.021;
    b.tube([[-0.018, y0 + 0.0085, z], [0.012, y0 + 0.0085, z], [w / 2 - 0.006, y0 + 0.013, (z + wide) / 2], [w / 2 + 0.002, y0 + 0.024, wide], [w / 2 - 0.008, f0 + 0.009, wide], [-w / 2 + 0.002, f0 + 0.009, wide]], 0.003, fin, 48, 10);
  }
  b.merge(fanFrame(w, ft, swatch(0xcdb791, 0.55), d.brand), 0, y1 - ft / 2, 0, -Math.PI / 2);
  g.add(b.build(true));
  fanRotor(g, w * 0.45, 0, y1 - ft / 2 + 0.001, 0, 'y', 0x6e3f2b, 9);
  return g;
}

/** All-in-one water cooler: pump block with hoses to a finned radiator that carries its fans. */
function aio(d: CoolerDef): THREE.Group {
  const g = new THREE.Group();
  const b = new Builder();
  const [w, h, dd] = d.size;
  const y0 = -h / 2;
  const px = -0.12;
  const black = swatch(0x15161a, 0.5, 0.2);
  const steel = swatch(0xa6acb4, 0.35, 0.9);
  const count = d.radiatorMm === 360 ? 3 : 2;
  const x0 = px + 0.036;
  const L = count === 3 ? Math.min(0.36, w / 2 - x0) : 0.24;
  const cx = x0 + L / 2;
  const ry = 0.0135;
  // radiator: end tanks, side rails, flat water tubes with folded fins between them
  for (const s of [-1, 1]) {
    b.box(0.014, 0.026, dd - 0.004, black, cx + s * (L / 2 - 0.007), y0 + ry, 0, 0.003);
    b.box(L - 0.02, 0.026, 0.003, black, cx, y0 + ry, s * (dd / 2 - 0.0015), 0.0008);
  }
  const rows = 12;
  for (let i = 0; i < rows; i++) b.box(L - 0.026, 0.0225, 0.0018, swatch(0x1d1f23, 0.5, 0.5), cx, y0 + ry, ((i + 0.5) / rows - 0.5) * (dd - 0.008), 0);
  const fins = Math.round(L / 0.0034);
  for (let i = 0; i < fins; i++) b.box(0.0004, 0.021, dd - 0.008, swatch(0x34373d, 0.45, 0.7), cx + (i / (fins - 1) - 0.5) * (L - 0.028), y0 + ry, 0, 0);
  // fans on top
  const S = Math.min(0.12, L / count);
  const fy = y0 + 0.027 + 0.0126;
  for (let i = 0; i < count; i++) {
    const x = cx + (i - (count - 1) / 2) * S;
    b.merge(fanFrame(S, 0.025, swatch(0x17181c, 0.55), d.brand), x, fy, 0, -Math.PI / 2);
    fanRotor(g, S * 0.45, x, fy + 0.001, 0, 'y', d.brand === 'NZXT' ? 0xdfe3ea : 0x23262c, 9);
  }
  // pump: cold plate, housing, top with the maker's mark, mounting ring
  b.cyl(0.026, 0.026, 0.003, swatch(0xc47a45, 0.25, 0.95), px, y0 + 0.0015, 0, 'y', 36);
  const housing: [number, number][] = [[0.0305, 0.003], [0.0315, 0.006], [0.0315, 0.03], [0.0295, 0.036], [0.0275, 0.0375], [0.0001, 0.0375]];
  b.add(new THREE.LatheGeometry(housing.map(([r, y]) => new THREE.Vector2(r, y)), 48), black, px, y0, 0);
  b.add(new THREE.TorusGeometry(0.0268, 0.0012, 8, 48).rotateX(Math.PI / 2), swatch(d.brand === 'Arctic' ? 0x9aa0a8 : 0xd7e4ff, 0.25), px, y0 + 0.0374, 0);
  b.label(`pump-${d.id}`, 128, 48, line(d.brand.toUpperCase(), '#15161a', '#eef1f6', 0.6), 0.036, 0.0135, px, y0 + 0.0378, 0, -Math.PI / 2);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    b.box(0.018, 0.0024, 0.009, steel, px + sx * 0.03, y0 + 0.0095, sz * 0.03, 0.0008, 0, sx * sz > 0 ? -0.78 : 0.78);
    b.cyl(0.0042, 0.0042, 0.011, steel, px + sx * 0.0375, y0 + 0.0125, sz * 0.0375, 'y', 18);
  }
  // sleeved hoses with fittings, looping around the pump
  const hose = swatch(0x202226, 0.9);
  for (const s of [-1, 1]) {
    b.tube([[x0 + 0.001, y0 + 0.016, s * 0.045], [x0 - 0.014, y0 + 0.018, s * 0.05], [px + 0.002, y0 + 0.026, s * 0.058], [px - 0.002, y0 + 0.022, s * 0.045], [px, y0 + 0.02, s * 0.031]], 0.0062, hose, 32, 12);
    b.cyl(0.0075, 0.0075, 0.007, steel, x0 - 0.002, y0 + 0.016, s * 0.045, 'x', 20);
    b.cyl(0.0075, 0.0075, 0.007, steel, px, y0 + 0.02, s * 0.034, 'z', 20);
  }
  g.add(b.build(true));
  return g;
}
