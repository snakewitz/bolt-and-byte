import * as THREE from 'three';
import { BOARD_LAYOUTS } from '../../data/boardLayouts';
import type { CpuDef, GpuDef, MotherboardDef, RamDef } from '../../sim/parts/types';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { box, canvasMat, cyl, fanRotor, label, mat } from './kit';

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
  const pcbHex = `#${d.pcbColor.toString(16).padStart(6, '0')}`;
  const pcb = canvasMat(256, 256, (c) => {
    c.fillStyle = pcbHex;
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(255,255,255,0.08)';
    c.lineWidth = 12;
    for (let i = -256; i < 512; i += 48) { c.beginPath(); c.moveTo(i, 256); c.lineTo(i + 256, 0); c.stroke(); } // diagonal printed stripes
    c.strokeStyle = 'rgba(255,255,255,0.07)';
    c.lineWidth = 1.5;
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * 256, y = Math.random() * 256, l = 20 + Math.random() * 50;
      c.beginPath(); c.moveTo(x, y); c.lineTo(x + (i % 2 ? l : 0), y + (i % 2 ? 0 : l)); c.stroke(); // traces
    }
    c.fillStyle = 'rgba(212,175,55,0.35)';
    for (let i = 0; i < 90; i++) c.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); // solder pads
  }, 0.55, 0.05);
  box(g, w, 0.0016, dd, pcb, 0, base + 0.0008, 0);
  const top = base + 0.0016;
  const put = (bw: number, bh: number, bd: number, m: THREE.Material, u: number, v: number): THREE.Mesh => box(g, bw, bh, bd, m, X(u), top + bh / 2, Z(v));
  const dark = mat(0x16181c, 0.6, 0.2);
  const sink = mat(d.accent, 0.4, 0.6);
  // rear I/O block + CPU socket + VRM / chipset heatsinks
  put(0.02, 0.034, 0.13, METAL(), 8, L.cpu.v + 14);
  put(0.012, 0.0045, 0.012, METAL(), 0, 0);
  const ports = [0x2f6bb0, 0x2f6bb0, 0x1a1a1a, 0x1a1a1a, 0xc0392b, 0x7ee081, 0xff8fb1, 0x4fc3f7];
  ports.forEach((c, i) => {
    const row = i % 2;
    box(g, 0.004, 0.011, 0.013, mat(c, 0.5), X(8) - 0.011, top + 0.009 + row * 0.015, Z(L.cpu.v + 14) - 0.055 + Math.floor(i / 2) * 0.03);
  });
  for (let k = 0; k < 6; k++) put(0.012, 0.03, 0.0012, sink, L.cpu.u - 48, L.cpu.v - 30 + k * 11); // VRM fins
  put(0.05, 0.004, 0.05, dark, L.cpu.u, L.cpu.v);
  put(0.036, 0.0015, 0.036, GOLD(), L.cpu.u, L.cpu.v);
  put(0.014, 0.026, 0.072, sink, L.cpu.u - 48, L.cpu.v);
  put(0.072, 0.026, 0.014, sink, L.cpu.u, L.cpu.v - 40);
  put(0.04, 0.012, 0.04, sink, L.u - 70, L.v - 66);
  // DIMM slots (run along v), PCIe x16 + short slot, M.2 pads
  L.dimms.slice(0, d.dimmSlots).forEach((p) => {
    put(0.0075, 0.0085, L.dimmLen / 1000, dark, p.u, p.v);
    put(0.0078, 0.0087, 0.002, mat(0xd9822b, 0.5), p.u, p.v - L.dimmLen / 2000 + 0.001);
    put(0.003, 0.0095, 0.006, mat(0x808890), p.u, p.v + L.dimmLen / 2000); // latch
  });
  put(L.pcieLen / 1000, 0.011, 0.0075, mat(0x20242a, 0.5), L.pcie.u + 44, L.pcie.v);
  put(0.05, 0.011, 0.0075, dark, L.pcie.u + 25, L.pcie.v - 28);
  put(L.pcieLen / 1000 + 0.004, 0.0008, 0.0105, METAL(), L.pcie.u + 44, L.pcie.v); // metal reinforcement
  L.m2.slice(0, d.m2Slots).forEach((p) => {
    put(0.07, 0.0015, 0.022, mat(0x7a8088, 0.4, 0.7), p.u, p.v);
    put(0.074, 0.004, 0.024, sink, p.u, p.v); // M.2 heatsink cover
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
  // small parts merged per material: capacitor ring around the socket, VRM chokes, chipset heatsink fins
  const capG: THREE.BufferGeometry[] = [];
  const chokeG: THREE.BufferGeometry[] = [];
  const finG: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    capG.push(new THREE.CylinderGeometry(0.0034, 0.0034, 0.009, 10).translate(X(L.cpu.u + Math.cos(a) * 40), top + 0.0045, Z(L.cpu.v + Math.sin(a) * 40)));
  }
  for (let k = 0; k < 8; k++) capG.push(new THREE.CylinderGeometry(0.0045, 0.0045, 0.011, 10).translate(X(L.u - 30 - (k % 4) * 10), top + 0.0055, Z(L.v - 30 - Math.floor(k / 4) * 10)));
  for (let k = 0; k < 6; k++) chokeG.push(new THREE.BoxGeometry(0.01, 0.0075, 0.01).translate(X(L.cpu.u - 30), top + 0.00375, Z(L.cpu.v - 28 + k * 11)));
  for (let k = 0; k < 7; k++) finG.push(new THREE.BoxGeometry(0.04, 0.007, 0.0012).translate(X(L.u - 70), top + 0.016, Z(L.v - 66 - 0.017 * 1000 + k * 5.6)));
  for (const [list, m2] of [[capG, mat(0xaeb2b8, 0.35, 0.8)], [chokeG, mat(0x3b3f46, 0.45, 0.6)], [finG, sink]] as const) {
    const merged = mergeGeometries(list, false);
    for (const gg of list) gg.dispose();
    if (!merged) continue;
    const mesh = new THREE.Mesh(merged, m2);
    mesh.castShadow = true;
    g.add(mesh);
  }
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
  const pcb = mat(0x16543a, 0.5);
  box(g, w, 0.0016, dd, pcb, 0, 0, 0);
  // gold fingers: striped texture, with the key notch gap
  const fingers = canvasMat(256, 8, (c) => {
    c.fillStyle = '#d4af37'; c.fillRect(0, 0, 256, 8);
    c.fillStyle = '#7a5f12';
    for (let x = 0; x < 256; x += 4) c.fillRect(x, 0, 1, 8);
    c.fillStyle = '#16543a'; c.fillRect(112, 0, 6, 8);
  }, 0.35, 0.8);
  box(g, w, 0.0017, 0.0045, fingers, 0, 0, -dd / 2 + 0.00225);
  // aluminium heat spreader on both sides + ridged top
  const sp = mat(d.color, 0.35, 0.6);
  box(g, w - 0.002, 0.0065, dd - 0.0115, sp, 0, 0, 0.0035);
  const ridge = mat(0x15171b, 0.4, 0.5);
  for (let k = 0; k < 3; k++) box(g, w - 0.012, 0.0072, 0.0016, ridge, 0, 0, dd / 2 - 0.0085 - k * 0.0045);
  box(g, 0.0035, 0.0066, dd - 0.016, ridge, -w / 2 + 0.002, 0, 0.0025); // end caps
  box(g, 0.0035, 0.0066, dd - 0.016, ridge, w / 2 - 0.002, 0, 0.0025);
  label(g, [d.brand, `${d.gb}GB ${d.type}`], '#17191d', '#e8e8ee', w * 0.5, dd * 0.3, 0, 0.0034, 0.0005);
  if (d.rgb) {
    const strip = mat(0xff4fd8, 0.3, 0, 0xff4fd8);
    box(g, w - 0.012, 0.0072, 0.0045, strip, 0, 0, dd / 2 - 0.0035);
  } else box(g, w - 0.012, 0.0072, 0.003, mat(0xc9ced6, 0.3, 0.8), 0, 0, dd / 2 - 0.0025);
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
    const fr = Math.min(0.044, ((len - 0.06) / d.fans) * 0.46);
    cyl(g, fr, 0.003, fanM, fx, -th / 2 + 0.0005, 0.006);
    fanRotor(g, fr * 0.92, fx, -th / 2 - 0.0008, 0.006, 'y', 0x23262c, 9);
    cyl(g, 0.009, 0.004, hub, fx, -th / 2 - 0.0028, 0.006);
  }
  // heatpipes peeking out of the top edge + vent slots + backplate cut-out
  const copper = mat(0xb87333, 0.35, 0.85);
  for (let k = 0; k < 4; k++) cyl(g, 0.0032, len * 0.7, copper, len * 0.04, th * 0.15 - k * 0.0, hh / 2 - 0.0005 - k * 0.0, 'x', 8).position.set(len * 0.04, -th * 0.28 + k * th * 0.19, hh / 2 + 0.0008);
  for (let k = 0; k < 8; k++) box(g, 0.0035, th * 0.6, 0.0016, mat(0x07080a), len * 0.22 + k * 0.007, 0, hh / 2 - 0.0003);
  box(g, len * 0.2, 0.0008, hh * 0.35, mat(0x07080a), len * 0.28, th / 2 + 0.0004, 0.01);
  label(g, [d.model.replace(/^.*?(RTX|RX|GTX|Arc)/, '$1')], '#0d0f12', d.accent ? '#ffffff' : '#e8e8ee', len * 0.18, hh * 0.22, -len * 0.18, th / 2 + 0.0014, 0.012, 'up');
  d.power.forEach((_, i) => {
    box(g, 0.016, th * 0.5, 0.02, mat(0x14161a, 0.6), len / 2 - 0.03 - i * 0.018, 0, hh / 2 + 0.006);
    for (let p = 0; p < 4; p++) box(g, 0.0022, th * 0.2, 0.0016, mat(0xd4af37, 0.3, 0.9), len / 2 - 0.036 - i * 0.018 + p * 0.004, 0, hh / 2 + 0.0165);
  });
  return g;
}
