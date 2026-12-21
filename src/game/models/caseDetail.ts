import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BOARD_LAYOUTS } from '../../data/boardLayouts';
import { boardPlaneX, boardToCase } from '../../sim/machine/layout';
import type { CaseDef } from '../../sim/parts/types';
import { socketModel } from './ports';

/** Exterior detail of the PC case: rear shield, slot covers, PSU plate, vents, screws, front I/O. Static meshes are merged per material. */
const M = {
  shield: new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.35, metalness: 0.85 }),
  cover: new THREE.MeshStandardMaterial({ color: 0x2d3036, roughness: 0.5, metalness: 0.6 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.9, metalness: 0 }),
  trim: new THREE.MeshStandardMaterial({ color: 0x121317, roughness: 0.5, metalness: 0.3 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xc4c8cf, roughness: 0.3, metalness: 0.9 }),
  psu: new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.55, metalness: 0.5 }),
  sticker: new THREE.MeshStandardMaterial({ color: 0xd8d8cf, roughness: 0.8, metalness: 0 }),
  led: new THREE.MeshStandardMaterial({ color: 0x0a3a1a, emissive: 0x32ff5a, emissiveIntensity: 0.9 }),
  rubber: new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: 0.95, metalness: 0 }),
  lining: new THREE.MeshStandardMaterial({ color: 0x23262c, roughness: 0.75, metalness: 0.45 }),
  cage: new THREE.MeshStandardMaterial({ color: 0x8e949c, roughness: 0.45, metalness: 0.8 }),
  tray: new THREE.MeshStandardMaterial({ color: 0x2f3338, roughness: 0.6, metalness: 0.5 }),
  latch: new THREE.MeshStandardMaterial({ color: 0x35c46a, roughness: 0.5, metalness: 0.1 }),
};
type MatKey = keyof typeof M;

class Merger {
  private parts = new Map<MatKey, THREE.BufferGeometry[]>();
  private push(k: MatKey, g: THREE.BufferGeometry): void {
    const l = this.parts.get(k) ?? [];
    l.push(g);
    this.parts.set(k, l);
  }
  box(k: MatKey, w: number, h: number, d: number, x: number, y: number, z: number): void {
    this.push(k, new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  }
  cyl(k: MatKey, r: number, len: number, axis: 'x' | 'y' | 'z', x: number, y: number, z: number, seg = 14): void {
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    this.push(k, g.translate(x, y, z));
  }
  geo(k: MatKey, g: THREE.BufferGeometry): void {
    this.push(k, g);
  }
  /** A 120 mm case fan: frame, hub, blades and an RGB ring. Axis along z, `dir` = which way it faces. */
  fan(cx: number, cy: number, cz: number, glow: boolean): void {
    const r = 0.06;
    this.box('trim', 0.12, 0.006, 0.025, cx, cy + r - 0.003, cz);
    this.box('trim', 0.12, 0.006, 0.025, cx, cy - r + 0.003, cz);
    this.box('trim', 0.006, 0.108, 0.025, cx - r + 0.003, cy, cz);
    this.box('trim', 0.006, 0.108, 0.025, cx + r - 0.003, cy, cz);
    this.ring(glow ? 'led' : 'dark', 0.054, 0.0012, cx, cy, cz + 0.0125);
    this.rotors.push({ x: cx, y: cy, z: cz });
  }
  rotors: { x: number; y: number; z: number }[] = [];
  ring(k: MatKey, r: number, tube: number, x: number, y: number, z: number): void {
    this.push(k, new THREE.TorusGeometry(r, tube, 6, 28).translate(x, y, z));
  }
  /** Fan blades are separate meshes (one per fan) so they can spin. */
  buildRotors(parent: THREE.Object3D): void {
    const blades: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) blades.push(new THREE.BoxGeometry(0.036, 0.02, 0.0016).rotateX(0.6).translate(0.034, 0, 0).rotateZ((i / 9) * Math.PI * 2));
    blades.push(new THREE.CylinderGeometry(0.016, 0.016, 0.014, 16).rotateX(Math.PI / 2));
    const geo = mergeGeometries(blades, false)!;
    for (const b of blades) b.dispose();
    const list: THREE.Object3D[] = [];
    for (const r of this.rotors) {
      const mesh = new THREE.Mesh(geo, M.cover);
      mesh.position.set(r.x, r.y, r.z);
      mesh.userData['merged'] = true;
      mesh.userData['rotor'] = true;
      mesh.castShadow = true;
      parent.add(mesh);
      list.push(mesh);
    }
    parent.userData['rotors'] = list;
  }
  build(parent: THREE.Object3D): void {
    for (const [k, list] of this.parts) {
      const geo = mergeGeometries(list, false);
      for (const g of list) g.dispose();
      if (!geo) continue;
      const mesh = new THREE.Mesh(geo, M[k]);
      mesh.castShadow = true;
      mesh.userData['merged'] = true;
      parent.add(mesh);
    }
  }
}

function put(parent: THREE.Object3D, o: THREE.Object3D, x: number, y: number, z: number, face: 'rear' | 'front'): void {
  o.position.set(x, y, z);
  if (face === 'rear') o.rotation.y = Math.PI;
  parent.add(o);
}

const WALL_IN = 0.012;

export interface DetailInput {
  c: CaseDef;
  mobo: boolean;
  gpu: boolean;
  psu: { pos: [number, number, number]; size: [number, number, number] } | null;
}

export function buildCaseDetail(inp: DetailInput): THREE.Group {
  const { c } = inp;
  const [w, h, dd] = c.size;
  const g = new THREE.Group();
  const m = new Merger();
  const zr = -dd / 2 - 0.001; // rear plates sit on the rear wall
  const zf = dd / 2 + 0.0008;
  const plane = boardPlaneX(c);
  const yAt = (v: number): number => h / 2 - c.topGapMm / 1000 - v / 1000;

  // ---------- rear: motherboard I/O shield, slot covers, fan ----------
  if (inp.mobo) {
    const top = yAt(-6);
    const bot = yAt(126);
    m.box('shield', 0.046, top - bot, 0.002, plane - 0.022, (top + bot) / 2, zr);
    for (const v of [6, 25, 44]) put(g, socketModel('usb'), plane - 0.02, yAt(v), zr - 0.0008, 'rear');
    for (const [i, x] of [-0.012, 0, 0.012].entries()) {
      const jack = socketModel('audio');
      put(g, jack, plane - 0.022 + x, yAt(118), zr - 0.0008, 'rear');
      void i;
    }
  }
  const psuTop = inp.psu ? inp.psu.pos[1] + inp.psu.size[1] / 2 : -h / 2 + 0.02;
  for (let k = 1; k <= 6; k++) {
    const y = yAt(175 + 20.32 * k);
    if (y - 0.009 < psuTop + 0.004) break;
    m.box('cover', 0.11, 0.0178, 0.002, plane - 0.065, y, zr);
    for (const sx of [-0.04, -0.03, -0.02, -0.01, 0, 0.01, 0.02, 0.03]) for (const sy of [-0.004, 0.004]) m.box('dark', 0.006, 0.0022, 0.0006, plane - 0.065 + sx, y + sy, zr - 0.0012);
    m.cyl('steel', 0.0038, 0.003, 'z', plane - 0.065, y, zr - 0.0022, 10); // tool-less thumbscrew
  }
  if (inp.gpu) {
    const y = yAt(175) + 0.0135;
    m.box('shield', 0.06, 0.0406, 0.002, plane - 0.05, y, zr);
    for (const sy of [-0.012, 0.012]) m.cyl('steel', 0.0035, 0.003, 'z', plane - 0.005, y + sy * 1.4, zr - 0.0022, 10);
    for (let i = 0; i < 6; i++) m.box('dark', 0.012, 0.0022, 0.0006, plane - 0.095 + i * 0.0, y + (i - 2.5) * 0.0055, zr - 0.0012);
  }
  if (inp.mobo) {
    const fy = yAt(-6) + 0.07;
    if (fy + 0.05 < h / 2) {
      const fx = plane - 0.022;
      for (const r of [0.012, 0.024, 0.036]) m.ring('dark', r, 0.0012, fx, fy, zr - 0.001);
      m.cyl('dark', 0.011, 0.002, 'z', fx, fy, zr - 0.001, 16);
      m.box('dark', 0.074, 0.0016, 0.0016, fx, fy, zr - 0.001);
      m.box('dark', 0.0016, 0.074, 0.0016, fx, fy, zr - 0.001);
    }
  }

  // ---------- rear: power supply ----------
  if (inp.psu) {
    const [px, py] = inp.psu.pos;
    const [pw, ph] = inp.psu.size;
    m.box('psu', pw, ph, 0.003, px, py, zr - 0.0005);
    for (let i = 0; i < 6; i++) m.box('dark', pw * 0.7, 0.0028, 0.0008, px - 0.005, py - 0.005 - ph * 0.12 - i * 0.0052 + 0.026, zr - 0.0022);
    m.box('trim', 0.034, 0.026, 0.004, px + pw * 0.27, py + 0.012, zr - 0.001); // switch bezel
    m.box('sticker', 0.03, 0.014, 0.0006, px + pw * 0.27, py - ph * 0.3, zr - 0.0022);
    for (const sx of [-0.0675, 0.0675]) for (const sy of [-0.03, 0.03]) m.cyl('steel', 0.0032, 0.003, 'z', px + sx * (pw / 0.15), py + sy * (ph / 0.086), zr - 0.0022, 8);
  }

  // ---------- rear: side panel thumbscrews ----------
  for (const sy of [-1, 1]) {
    m.cyl('steel', 0.0045, 0.006, 'z', -w / 2 + 0.014, sy * (h / 2 - 0.016), zr - 0.003, 12);
    m.box('dark', 0.006, 0.0012, 0.001, -w / 2 + 0.014, sy * (h / 2 - 0.016), zr - 0.0063);
  }

  // ---------- front: trim, intake slats, logo, power button, I/O ----------
  const rowY = h / 2 - 0.035;
  m.box('trim', Math.min(w - 0.03, 0.2), 0.03, 0.0012, 0.0, rowY, zf);
  if (c.style !== 'mesh') for (let i = 0; i < 12; i++) m.box('rubber', w - 0.05, 0.0042, 0.0016, 0, -h / 2 + 0.05 + i * 0.0125, zf);
  m.box('steel', 0.05, 0.011, 0.0012, 0, -h / 2 + 0.028, zf);
  m.cyl('steel', 0.0105, 0.006, 'z', 0.035, rowY, dd / 2 + 0.003, 20); // power button cap
  m.ring('led', 0.0132, 0.0011, 0.035, rowY, dd / 2 + 0.0012);
  m.cyl('dark', 0.0045, 0.004, 'z', 0.07, rowY, dd / 2 + 0.002, 10); // reset
  const lim = w / 2 - 0.016;
  for (const [type, x] of [['usb', -0.058], ['usbc', -0.083], ['audio', -0.1], ['audio', -0.113]] as const) {
    if (Math.abs(x) > lim) continue;
    put(g, socketModel(type), x, rowY, dd / 2 + 0.0005, 'front');
  }

  // ---------- top vents, tray grommets ----------
  if (c.style !== 'cube') for (let i = 0; i < 14; i++) m.box('dark', 0.0035, 0.0008, Math.min(0.14, dd * 0.4), -w / 2 + 0.03 + i * ((w - 0.06) / 13), h / 2 + 0.0003, -dd * 0.1);
  const zg = -dd / 2 + 0.3;
  if (zg < dd / 2 - 0.03) for (const v of [60, 150, 240]) {
    m.box('rubber', 0.0008, 0.06, 0.014, w / 2 - 0.0125, yAt(v), zg);
  }

  // ---------- interior: case fans ----------
  if (inp.mobo) {
    const fy = yAt(-6) + 0.07;
    if (fy + 0.06 < h / 2 - WALL_IN) m.fan(plane - 0.022, fy, -dd / 2 + WALL_IN + 0.0125, false);
  }
  if (dd >= 0.43) for (const fy of [h / 2 - 0.09, h / 2 - 0.215]) if (fy - 0.06 > -h / 2 + 0.1) m.fan(0.0, fy, dd / 2 - 0.018 - 0.0125, true);
  // ---------- interior: painted lining, tray cut-outs, 3.5" drive cage ----------
  const ix1 = w / 2 - WALL_IN;
  const iy0 = -h / 2 + WALL_IN;
  const iy1 = h / 2 - WALL_IN;
  const iz0 = -dd / 2 + WALL_IN;
  const iz1 = dd / 2 - 0.018;
  const lw = w - WALL_IN;
  const lx = (-w / 2 + ix1) / 2;
  const lz = (iz0 + iz1) / 2;
  m.box('lining', lw, 0.0008, iz1 - iz0, lx, iy0 + 0.0004, lz);
  m.box('lining', lw, 0.0008, iz1 - iz0, lx, iy1 - 0.0004, lz);
  m.box('lining', lw, iy1 - iy0, 0.0008, lx, (iy0 + iy1) / 2, iz0 + 0.0004);
  m.box('lining', lw, iy1 - iy0, 0.0008, lx, (iy0 + iy1) / 2, iz1 - 0.0004);
  m.box('lining', 0.0008, iy1 - iy0, iz1 - iz0, ix1 - 0.0004, (iy0 + iy1) / 2, lz);
  const ffBig = c.formFactors.includes('atx') ? 'atx' : c.formFactors.includes('matx') ? 'matx' : 'itx';
  const cpu = boardToCase(c, ffBig, BOARD_LAYOUTS[ffBig].cpu, 0);
  m.box('dark', 0.0004, 0.085, 0.085, ix1 - 0.0010, cpu[1], cpu[2]); // CPU back-plate cut-out
  for (const v of [60, 150, 240]) m.box('dark', 0.0004, 0.07, 0.022, ix1 - 0.0010, yAt(v), iz1 - 0.03); // cable routing cut-outs
  m.box('dark', 0.0004, 0.022, 0.07, ix1 - 0.0010, iy1 - 0.03, iz0 + 0.14); // EPS cable cut-out
  if (c.bays35 > 0) {
    const n = c.bays35;
    const y0 = -h / 2 + 0.05 - 0.025;
    const zc = dd / 2 - 0.14;
    const cageH = n * 0.04 + 0.005;
    for (const sx of [-0.0605, 0.0605]) m.box('cage', 0.002, cageH, 0.15, -0.02 + sx, y0 + cageH / 2, zc);
    for (let i = 0; i <= n; i++) m.box('cage', 0.121, 0.0015, 0.15, -0.02, y0 + i * 0.04, zc);
    for (let i = 0; i < n; i++) {
      const y = -h / 2 + 0.05 + i * 0.04;
      m.box('tray', 0.116, 0.024, 0.0025, -0.02, y, zc + 0.0755);
      m.box('latch', 0.022, 0.009, 0.004, -0.02, y, zc + 0.0785);
      for (const sx of [-0.055, 0.055]) m.box('tray', 0.003, 0.022, 0.15, -0.02 + sx, y, zc);
    }
  }
  m.build(g);
  m.buildRotors(g);
  return g;
}

export function disposeDetail(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o.userData['merged']) (o as THREE.Mesh).geometry.dispose();
  });
}
