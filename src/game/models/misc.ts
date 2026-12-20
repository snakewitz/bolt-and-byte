import * as THREE from 'three';
import type { CoolerDef, FanDef, PasteDef, PsuDef, StorageDef } from '../../sim/parts/types';
import { box, cyl, label, mat } from './kit';

const METAL = (): THREE.MeshStandardMaterial => mat(0xaeb4bd, 0.35, 0.8);

/** PSU native pose: +z = front (cable outputs), -z = rear (AC socket + switch), +y = fan side (top label). */
export function buildPsu(d: PsuDef): THREE.Group {
  const g = new THREE.Group();
  const [w, h, dd] = d.size;
  box(g, w, h, dd, mat(0x16181c, 0.55, 0.35));
  cyl(g, Math.min(w, dd) * 0.36, 0.002, mat(0x0b0c0e), 0, h / 2 + 0.0004, -dd * 0.1);
  for (let i = 1; i <= 3; i++) cyl(g, Math.min(w, dd) * 0.12 * i, 0.0012, mat(0x2a2d33, 0.5, 0.6), 0, h / 2 + 0.0012, -dd * 0.1, 'y', 24);
  label(g, [d.brand, `${d.model} ${d.watts}W`], '#e2e4e8', '#16181c', w * 0.9, dd * 0.28, 0, h / 2 + 0.0006, dd * 0.33);
  box(g, w * 0.7, h * 0.55, 0.003, mat(0x07080a), 0, 0, dd / 2 + 0.0008); // cable output panel
  for (let i = 0; i < 5; i++) box(g, w * 0.1, h * 0.2, 0.004, mat(0x2b2f36), -w * 0.26 + i * w * 0.13, 0, dd / 2 + 0.002);
  box(g, 0.05, 0.02, 0.003, mat(0x050506), -w * 0.18, 0.0, -dd / 2 - 0.0008);
  box(g, 0.02, 0.012, 0.01, mat(0xd8d8d8, 0.4), w * 0.28, 0.0, -dd / 2 - 0.003); // rocker switch
  return g;
}

/** Cooler native pose: base plate bottom at -y, height along +y. AIO: pump head near -x, radiator towards +x. */
export function buildCooler(d: CoolerDef): THREE.Group {
  const g = new THREE.Group();
  const [w, h, dd] = d.size;
  const fin = mat(0xb9bfc8, 0.4, 0.75);
  const dark = mat(0x1a1c20, 0.5);
  const fan = (x: number, y: number, z: number, r: number, color = 0x22252a): void => {
    cyl(g, r, 0.025, mat(color, 0.55), x, y, z, 'x', 24);
    cyl(g, r * 0.3, 0.027, mat(0x3a3d44), x, y, z, 'x', 12);
  };
  if (d.kind === 'stock') {
    cyl(g, 0.04, 0.012, METAL(), 0, -h / 2 + 0.006, 0);
    cyl(g, 0.04, h - 0.014, fin, 0, -h / 2 + 0.012 + (h - 0.014) / 2, 0, 'y', 28);
    cyl(g, 0.026, h - 0.012, dark, 0, -h / 2 + 0.014 + (h - 0.014) / 2, 0, 'y', 20);
    for (let i = 0; i < 7; i++) {
      const b = box(g, 0.012, 0.002, 0.03, mat(0x2a2d33, 0.5), Math.cos((i / 7) * 6.283) * 0.016, h / 2 - 0.001, Math.sin((i / 7) * 6.283) * 0.016);
      b.rotation.y = -(i / 7) * 6.283;
    }
    return g;
  }
  if (d.kind === 'aio') {
    const px = -0.12;
    cyl(g, 0.03, 0.04, mat(0x15171b, 0.4, 0.4), px, -h / 2 + 0.02, 0, 'y', 28);
    cyl(g, 0.02, 0.003, mat(0x3a5fff, 0.3, 0.2, 0x2040c0), px, -h / 2 + 0.041, 0, 'y', 20);
    box(g, 0.24, 0.027, dd, mat(0x1c1e22, 0.5, 0.4), 0.03, -h / 2 + 0.0135, 0);
    box(g, 0.24, 0.002, dd - 0.01, fin, 0.03, -h / 2 + 0.0285, 0);
    for (const z of [-0.035, 0.035]) cyl(g, 0.007, 0.1, mat(0x101113, 0.5), px + 0.065, -h / 2 + 0.02, z, 'x', 10);
    return g;
  }
  box(g, w * 0.8, 0.006, dd * 0.8, METAL(), 0, -h / 2 + 0.003, 0);
  const lp = d.kind === 'lowprofile';
  const finH = lp ? h - 0.03 : h - 0.012;
  const n = lp ? 1 : 16;
  if (lp) {
    box(g, w, finH, dd, fin, 0, -h / 2 + 0.006 + finH / 2, 0);
    fan(0, h / 2 - 0.014, 0, 0.044, 0x8a6a45);
    g.children[g.children.length - 2]!.rotation.z = Math.PI / 2;
    g.children[g.children.length - 1]!.rotation.z = Math.PI / 2;
    return g;
  }
  for (let i = 0; i < n; i++) box(g, w, finH, 0.0012, fin, 0, -h / 2 + 0.006 + finH / 2, -0.032 + (i * 0.064) / (n - 1));
  for (const x of [-0.02, 0, 0.02]) cyl(g, 0.003, finH, METAL(), x, -h / 2 + 0.006 + finH / 2, 0, 'y', 8);
  box(g, 0.1, 0.1, 0.025, dark, 0, -h / 2 + 0.006 + finH * 0.55, dd / 2 - 0.004);
  label(g, [d.brand], '#16181c', '#e8e8ee', 0.05, 0.02, 0, h / 2 + 0.0004, 0);
  return g;
}

export function buildStorage(d: StorageDef): THREE.Group {
  const g = new THREE.Group();
  const [w, h, dd] = d.size;
  if (d.kind === 'hdd35') {
    box(g, w, h, dd, mat(0xc4c8cf, 0.4, 0.8));
    label(g, [d.brand, d.model], '#2a3d6b', '#f0f0f0', w * 0.7, dd * 0.7, 0, h / 2 + 0.0004, 0);
    box(g, w, 0.002, dd, mat(0x1e5a3a), 0, -h / 2 - 0.001, 0);
    box(g, 0.03, 0.003, 0.02, GOLD(), w / 2 - 0.016, -h / 2 - 0.003, 0);
  } else if (d.kind === 'ssd25') {
    box(g, w, h, dd, mat(0x2c2f36, 0.45, 0.5));
    label(g, [d.brand, d.model.split(' ')[0] ?? ''], '#c8102e', '#ffffff', w * 0.7, dd * 0.5, 0, h / 2 + 0.0004, 0);
  } else {
    box(g, w, h, dd, mat(0x1d5f3a, 0.55));
    box(g, 0.018, h * 1.8, 0.016, mat(0x16181c), -w * 0.12, 0, 0);
    box(g, 0.012, h * 1.8, 0.012, mat(0x16181c), w * 0.1, 0, 0);
    label(g, [d.brand], '#c9ced6', '#16181c', 0.026, 0.016, w * 0.28, h / 2 + 0.0004, 0);
    box(g, 0.004, h, dd, GOLD(), -w / 2 + 0.002, 0, 0);
  }
  return g;
}

/** Fan native pose: 120 mm square frame, axis along z. */
export function buildFan(d: FanDef): THREE.Group {
  const g = new THREE.Group();
  const [w, h, dd] = d.size;
  const frame = mat(d.color, 0.55);
  const t = 0.008;
  box(g, w, t, dd, frame, 0, h / 2 - t / 2, 0);
  box(g, w, t, dd, frame, 0, -h / 2 + t / 2, 0);
  box(g, t, h - 2 * t, dd, frame, -w / 2 + t / 2, 0, 0);
  box(g, t, h - 2 * t, dd, frame, w / 2 - t / 2, 0, 0);
  const rotor = new THREE.Group();
  rotor.name = 'rotor';
  cyl(rotor, 0.017, dd, mat(0x15161a, 0.5), 0, 0, 0, 'z', 20);
  for (let i = 0; i < 9; i++) {
    const b = box(rotor, 0.035, 0.014, 0.004, mat(0x20232a, 0.5), 0, 0, 0);
    const a = (i / 9) * Math.PI * 2;
    b.position.set(Math.cos(a) * 0.033, Math.sin(a) * 0.033, 0);
    b.rotation.z = a + 0.5;
  }
  g.add(rotor);
  if (d.rgb) cyl(g, 0.05, 0.002, mat(0xff4fd8, 0.3, 0, 0xff4fd8), 0, 0, dd / 2 - 0.001, 'z', 24);
  return g;
}

/** Thermal paste syringe, lying along x. */
export function buildPaste(d: PasteDef): THREE.Group {
  const g = new THREE.Group();
  const [w] = d.size;
  cyl(g, 0.009, w * 0.7, mat(0xf2f3f5, 0.3), 0, 0, 0, 'x', 14);
  cyl(g, 0.0035, w * 0.18, mat(0x9aa0a8, 0.4, 0.7), w * 0.44, 0, 0, 'x', 10);
  cyl(g, 0.0045, w * 0.12, mat(0xc9ccd2, 0.4), -w * 0.41, 0, 0, 'x', 10);
  cyl(g, 0.011, 0.004, mat(0x2a2d33), -w * 0.47, 0, 0, 'x', 14);
  label(g, [d.brand, d.model], '#d6333a', '#ffffff', 0.04, 0.017, -0.005, 0.0092, 0);
  return g;
}

const GOLD = (): THREE.MeshStandardMaterial => mat(0xd4af37, 0.35, 0.9);
