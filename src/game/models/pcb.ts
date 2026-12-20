import * as THREE from 'three';
import { BOARD_LAYOUTS } from '../../data/boardLayouts';
import type { CpuDef, GpuDef, MotherboardDef, RamDef } from '../../sim/parts/types';
import { box, cyl, label, mat } from './kit';

const GOLD = (): THREE.MeshStandardMaterial => mat(0xd4af37, 0.35, 0.9);
const METAL = (): THREE.MeshStandardMaterial => mat(0xaeb4bd, 0.35, 0.8);

/** Board native pose: x = u (rear edge -> front), z = v (top -> bottom), +y = component side. */
export function buildBoard(d: MotherboardDef): THREE.Group {
  const g = new THREE.Group();
  const L = BOARD_LAYOUTS[d.formFactor];
  const [w, h, dd] = d.size;
  const X = (u: number): number => u / 1000 - w / 2;
  const Z = (v: number): number => v / 1000 - dd / 2;
  const base = -h / 2;
  box(g, w, 0.0016, dd, mat(d.pcbColor, 0.55, 0.05), 0, base + 0.0008, 0);
  const top = base + 0.0016;
  const put = (bw: number, bh: number, bd: number, m: THREE.Material, u: number, v: number): THREE.Mesh => box(g, bw, bh, bd, m, X(u), top + bh / 2, Z(v));
  const dark = mat(0x16181c, 0.6, 0.2);
  const sink = mat(d.accent, 0.4, 0.6);
  // rear I/O block + CPU socket + VRM / chipset heatsinks
  put(0.02, 0.034, 0.13, METAL(), 8, L.cpu.v + 14);
  put(0.012, 0.0045, 0.012, METAL(), 0, 0);
  put(0.05, 0.004, 0.05, dark, L.cpu.u, L.cpu.v);
  put(0.036, 0.0015, 0.036, GOLD(), L.cpu.u, L.cpu.v);
  put(0.014, 0.026, 0.072, sink, L.cpu.u - 48, L.cpu.v);
  put(0.072, 0.026, 0.014, sink, L.cpu.u, L.cpu.v - 40);
  put(0.04, 0.012, 0.04, sink, L.u - 70, L.v - 66);
  // DIMM slots (run along v), PCIe x16 + short slot, M.2 pads
  L.dimms.slice(0, d.dimmSlots).forEach((p) => {
    put(0.0075, 0.0085, L.dimmLen / 1000, dark, p.u, p.v);
    put(0.003, 0.0095, 0.006, mat(0x808890), p.u, p.v + L.dimmLen / 2000); // latch
  });
  put(L.pcieLen / 1000, 0.011, 0.0075, mat(0x20242a, 0.5), L.pcie.u + 44, L.pcie.v);
  put(0.05, 0.011, 0.0075, dark, L.pcie.u + 25, L.pcie.v - 28);
  L.m2.slice(0, d.m2Slots).forEach((p) => {
    put(0.07, 0.0015, 0.022, mat(0x7a8088, 0.4, 0.7), p.u, p.v);
    cyl(g, 0.0025, 0.004, GOLD(), X(p.u + L.m2Len / 2 + 3), top + 0.002, Z(p.v));
  });
  // power connectors + SATA ports + battery
  put(0.008, 0.012, 0.05, mat(0xe7e3d2, 0.6), L.u - 6, 100);
  put(0.03, 0.008, 0.012, mat(0xe7e3d2, 0.6), L.cpu.u + 15, 8);
  for (let i = 0; i < Math.min(d.sataPorts, 6); i++) put(0.014, 0.009, 0.007, mat(0x2b2f36), L.u - 20, L.v - 55 + i * 8);
  cyl(g, 0.01, 0.003, METAL(), X(L.u - 80), top + 0.0015, Z(L.v - 50));
  // debug LEDs (named so BuildView can light them), standby LED, Q-code display, headers
  const ledPos: [string, number, number][] = [['cpu', 0, 0], ['dram', 0, 7], ['vga', 0, 14], ['boot', 0, 21], ['standby', 0, -9]];
  for (const [n, , dv] of ledPos) {
    const led = put(0.004, 0.0015, 0.004, mat(0x2a2a2a, 0.4), L.u - 32, 24 + dv);
    led.name = `led-${n}`;
  }
  const q = put(0.02, 0.0012, 0.01, mat(0x101010, 0.4), L.u - 32, 62);
  q.name = 'qcode';
  put(0.012, 0.006, 0.02, mat(0x2b2f36), L.u - 100, L.v - 8);
  for (const [uu, vv] of [[L.cpu.u + 55, L.cpu.v - 30], [L.u - 120, 10], [L.u - 40, L.v - 10]] as const) put(0.012, 0.007, 0.012, mat(0xe8e8e8, 0.6), uu, vv);
  label(g, [d.chipset], '#101216', '#cfd3da', 0.034, 0.034, X(L.u - 70), top + 0.0125, Z(L.v - 66));
  return g;
}

/** CPU native pose: substrate + heat spreader on top (+y), pins / pads below. */
export function buildCpu(d: CpuDef): THREE.Group {
  const g = new THREE.Group();
  const [w, h, dd] = d.size;
  const sub = d.pins === 'pga' ? mat(0xb5703a, 0.6, 0.1) : mat(0x1f6a3b, 0.6, 0.1);
  box(g, w, 0.0012, dd, sub, 0, -h / 2 + 0.0006, 0);
  box(g, w * 0.78, h - 0.0012, dd * 0.78, METAL(), 0, h / 2 - (h - 0.0012) / 2 + 0, 0);
  label(g, [d.brand, d.model.replace(/^Ryzen /, '')], '#c9ced6', '#30343b', w * 0.6, dd * 0.4, 0, h / 2 + 0.0004, 0);
  box(g, 0.004, 0.0004, 0.004, GOLD(), -w / 2 + 0.003, -h / 2 + 0.0014, -dd / 2 + 0.003); // pin-1 marker
  if (d.pins === 'pga') box(g, w * 0.85, 0.002, dd * 0.85, GOLD(), 0, -h / 2 - 0.001, 0);
  else box(g, w * 0.85, 0.0004, dd * 0.85, GOLD(), 0, -h / 2 - 0.0002, 0);
  return g;
}

/** RAM native pose: x = length, y = thickness, z = height; contacts at -z. */
export function buildRam(d: RamDef): THREE.Group {
  const g = new THREE.Group();
  const [w, , dd] = d.size;
  box(g, w, 0.0016, dd, mat(0x16543a, 0.5), 0, 0, 0);
  box(g, w - 0.002, 0.0065, dd - 0.0105, mat(d.color, 0.35, 0.6), 0, 0, 0.004);
  box(g, w, 0.0016, 0.0042, GOLD(), 0, 0, -dd / 2 + 0.0021);
  box(g, 0.003, 0.0016, 0.0042, mat(0x16543a), -w / 2 + 0.054, 0, -dd / 2 + 0.0021); // key notch gap
  label(g, [d.brand, `${d.gb}GB ${d.type}`], '#17191d', '#e8e8ee', w * 0.5, dd * 0.4, 0, 0.0034, 0.004);
  if (d.rgb) box(g, w - 0.01, 0.007, 0.004, mat(0xff4fd8, 0.3, 0, 0xff4fd8), 0, 0, dd / 2 - 0.002);
  return g;
}

/** GPU native pose: x = length (rear bracket at -x), y = thickness (fans on -y, backplate on +y), +z = top edge, -z = PCIe fingers. */
export function buildGpu(d: GpuDef): THREE.Group {
  const g = new THREE.Group();
  const [len, th, hh] = d.size;
  const shroud = mat(d.color, 0.45, 0.35);
  box(g, len - 0.004, th - 0.004, hh - 0.012, shroud, 0.002, 0, 0.006);
  box(g, len - 0.004, 0.002, hh - 0.014, mat(0x2d3036, 0.4, 0.6), 0.002, th / 2 - 0.001, 0.006); // backplate
  box(g, 0.002, th + 0.01, hh + 0.004, METAL(), -len / 2 + 0.001, 0, 0); // I/O bracket
  box(g, 0.089, 0.0016, 0.0095, GOLD(), -len / 2 + 0.0515, 0, -hh / 2 + 0.0047); // PCIe fingers
  box(g, len * 0.82, th * 0.45, 0.004, mat(d.accent, 0.35, 0.2, d.accent), 0.01, 0, hh / 2 - 0.002); // accent strip on the top edge
  label(g, [d.brand], '#0d0f12', '#e8e8ee', 0.05, th * 0.7, len * 0.12, 0, hh / 2 + 0.0004, 'up');
  const fanM = mat(0x0f1013, 0.5);
  const hub = mat(0x3a3d44, 0.4, 0.4);
  for (let i = 0; i < d.fans; i++) {
    const fx = -len / 2 + 0.03 + ((len - 0.06) * (i + 0.5)) / d.fans;
    cyl(g, Math.min(0.044, ((len - 0.06) / d.fans) * 0.46), 0.003, fanM, fx, -th / 2 + 0.0005, 0.006);
    cyl(g, 0.009, 0.004, hub, fx, -th / 2 - 0.0008, 0.006);
  }
  d.power.forEach((_, i) => box(g, 0.016, th * 0.5, 0.02, mat(0x14161a, 0.6), len / 2 - 0.03 - i * 0.018, 0, hh / 2 + 0.006));
  return g;
}
