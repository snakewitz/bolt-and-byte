import * as THREE from 'three';
import { BOARD_LAYOUTS } from '../../data/boardLayouts';
import type { MotherboardDef } from '../../sim/parts/types';
import { swatch } from './atlas';
import { battery, C, chip, choke, dimmSlot, pcieSlot, pinHeader, powerSocket, sataPort, smd, solidCap } from './boardParts';
import { rearPorts } from './boardRear';
import { paintBoard, type SilkMark } from './boardSilk';
import { cpuSocket } from './boardSockets';
import { boardStyle, chipsetSink, printLabels, vrmSink } from './boardStyle';
import { box, mat } from './kit';
import { Plan, Print, rectPts, seeded } from './partKit';

/**
 * Board native pose: x = u (rear edge -> front), z = v (top -> bottom), +y = component side.
 * Sockets, headers and slots sit on the positions of sim/machine/ports.ts and data/boardLayouts.ts.
 */
export function buildBoard(d: MotherboardDef): THREE.Group {
  const g = new THREE.Group();
  const L = BOARD_LAYOUTS[d.formFactor];
  const [w, h, dd] = d.size;
  const top = -h / 2 + 0.0016;
  const p = new Plan(-w / 2, top, -dd / 2);
  const st = boardStyle(d);
  const itx = d.formFactor === 'itx';
  const atx = d.formFactor === 'atx';
  const r = seeded(`${d.id}smd`);
  const k = 816 / L.u;
  const pr = new Print(1024, atx ? 1024 : 820);
  const cu = L.cpu.u, cv = L.cpu.v;
  const marks: SilkMark[] = [];
  const outlines: [number, number, number, number][] = [];
  const mark = (text: string, u: number, v: number, size = 2.6, turn = false, left = false): void => void marks.push({ text, u, v, size, turn, left });
  const lab = printLabels(pr, st, d, 822, 204);

  p.b.box(w, 0.00155, dd, swatch(0x0f1512, 0.6), 0, top - 0.000825, 0, 0.0002); // laminate, its edge stays visible

  // ---------- CPU socket + power stages ----------
  cpuSocket(p, pr, d.socket, cu, cv, { x: 822, y: 0, size: 200 });
  mark(`SOCKET ${d.socket}`, cu, cv + 33.5, 2.4);
  const phases = d.tier <= 1 ? 4 : itx ? 5 : d.tier <= 2 ? 6 : 7;
  const span = itx ? 50 : 58;
  for (let i = 0; i < phases; i++) {
    const v = cv - span / 2 + (i * span) / (phases - 1);
    choke(p, Math.min(8.2, span / phases - 0.6), 41.5, v);
  }
  for (let i = 0; i < phases + 1; i++) solidCap(p, 3, 7.6, 51, cv - 28 + (i * 56) / phases, st.caps);
  vrmSink(p, st, 'v', itx ? 62 : d.tier <= 1 ? 58 : 78, d.tier <= 1 ? 11 : 14, st.cover ? 27.5 : 26.5, cv, d.tier <= 1 ? 17 : 23);
  if (!itx) {
    const n = d.tier <= 1 ? 3 : 6;
    for (let i = 0; i < n; i++) choke(p, 8.2, cu - 24 + i * 9.6, 34);
    for (let i = 0; i < n; i++) solidCap(p, 2.6, 7, cu - 26 + i * 9.6, 42, st.caps);
    if (st.topSink) vrmSink(p, st, 'u', 62, 11.5, cu - 4, 22.5, 21);
    else for (let i = 0; i < 6; i++) chip(p, 5, 6, cu - 26 + i * 9.6, 24, 2, 1); // bare MOSFETs
    mark('VRM', cu + 33, 34, 2);
  }
  for (let i = 0; i < (itx ? 3 : 5); i++) solidCap(p, 3, 7.6, itx ? 120 : 126, cv - 6 + i * 8, st.caps);
  // decoupling capacitors in tidy rows around the socket
  for (let i = 0; i < 16; i++) smd(p, cu - 24 + i * 3.1, cv + 30.6, true, 'c');
  for (let i = 0; i < 12; i++) smd(p, cu + 33.5, cv - 16 + i * 3, false, 'c');

  // ---------- memory ----------
  const key = d.ramType === 'DDR5' ? -1.5 : -5.2;
  L.dimms.slice(0, d.dimmSlots).forEach((q, i) => {
    dimmSlot(p, L.dimmLen, q.u, q.v, key, { body: i % 2 ? st.slotB : C.black(), latch: d.tier >= 3 ? C.grey() : C.white(), armor: d.tier >= 4 });
    mark(`DIMM_${'AB'[Math.floor(i / (d.dimmSlots / 2))]}${(i % (d.dimmSlots / 2)) + 1}`, q.u, q.v + 76, 1.9, true);
  });
  if (!itx) mark(d.ramType, L.dimms[0]!.u - 6.4, L.dimms[0]!.v + 50, 3.4, true);

  // ---------- expansion slots, M.2, chipset ----------
  const v0 = L.pcie.v;
  pcieSlot(p, L.pcieLen, L.pcie.u - 0.5, v0, d.tier >= 2);
  mark('PCIEX16_1', L.pcie.u + 46, v0 + 6.4, 2.3);
  const extra: [number, number][] = itx ? [] : atx ? [[40.6, d.tier >= 2 ? 89 : 25], [61, 25], [101.6, d.tier >= 3 ? 89 : 25]] : [[20.3, 25], [61, d.tier >= 2 ? 89 : 25]];
  extra.forEach(([dv, len], i) => {
    pcieSlot(p, len, L.pcie.u - 0.5, v0 + dv, false);
    mark(len > 40 ? `PCIEX16_${i + 2}` : `PCIEX1_${i + 1}`, L.pcie.u + 13, v0 + dv + 5.8, 2);
  });
  L.m2.slice(0, d.m2Slots).forEach((q, i) => {
    const e = q.u - L.m2Len / 2;
    p.put(6.5, 1.8, 22.5, C.black(), e - 1.6, q.v, 0, 0.3).put(3.4, 5.6, 22.5, C.black(), e - 3.2, q.v, 0, 0.5);
    p.bit(3.2, 0.9, 21, C.well(), e + 0.2, q.v, 1.4).put(5, 1.2, 22.5, C.black(), e - 1.4, q.v, 5.2, 0.3);
    for (let t = 0; t < 26; t++) if (t < 5 || t > 7) p.bit(1.6, 0.3, 0.4, C.gold(), e - 5.2, q.v - 9.4 + t * 0.75);
    if (d.tier >= 3) p.put(58, 2.5, 17, swatch(0x565d68, 0.95), q.u + 2, q.v, 0, 0.4); // thermal pad
    for (const [a, n] of [[43, 1], [23, 0], [5, 0]] as const) {
      if (n || d.tier < 3) p.can(2.6, n ? 2.6 : 0.4, C.gold(), q.u + a, q.v, 0, 6);
      if (n) p.can(1.7, 0.4, C.gold(), q.u + a, q.v, 2.6, 14);
    }
    mark(`M2_${i + 1}  ${i ? 'PCIE' : 'PCIE/SATA'}`, q.u - 14, q.v + 14, 2.2);
    mark('2280', q.u + 43, q.v + 6.4, 1.8);
    outlines.push([q.u + 1, q.v, 88, 23.6]);
  });
  const cs = itx ? { u: 104, v: 161, w: 26, d: 13 } : { u: L.u - 70, v: L.v - 66, w: 38, d: d.tier >= 4 ? 46 : 38 };
  chipsetSink(p, pr, st, d, cs.u, cs.v, cs.w, cs.d, lab.chipset);
  if (d.tier >= 4 && atx) {
    // third M.2 drive bay under its own cooling plate
    p.slab([[50, 187], [138, 187], [142, 191], [142, 208], [54, 208], [50, 204]], 7.4, st.sink, 1.2, 1);
    for (let i = 0; i < 5; i++) p.put(26, 0.8, 1.1, C.well(), 66, 191.5 + i * 3, 8.2, 0.2);
    pr.up(lab.m2, 0.05, 0.011, p.x(110), p.y(8.7), p.z(197.5));
  } else if (!itx) {
    mark(d.brand.toUpperCase(), atx ? 94 : 91, atx ? 192 : 187, 6.5);
    mark(d.model, atx ? 94 : 91, atx ? 200 : 193, 3.6);
  } else mark(d.model, 60, 156.5, 2.4);
  mark(d.model, cu + 5, atx || !itx ? 152 : 141, itx ? 2.2 : 4.2);

  // ---------- power, SATA, headers ----------
  powerSocket(p, 2, 12, L.u - 6, 100, 11.5, 0, 'u');
  mark('ATX_PWR', L.u - 16, 100, 2.4, true);
  powerSocket(p, 4, 2, cu + 15, 8, 11.5, 0, 'v');
  if (d.tier >= 4 && !itx) powerSocket(p, 2, 2, cu - 6, 8, 11.5, 0, 'v');
  mark('CPU_PWR', cu + 36, 5, 2.2);
  for (let i = 0; i < d.sataPorts; i++) {
    // the first four are the pluggable ones, the rest form a second column
    sataPort(p, L.u - 20 - (i > 3 ? 17 : 0), L.v - 55 + (i % 4) * 9, i % 2 ? C.soft() : C.black());
  }
  mark('SATA6G', L.u - 9.5, L.v - 41, 2.4, true);
  const color = d.tier <= 2;
  pinHeader(p, 5, 2, L.u - 100, L.v - 8, color ? C.white() : C.black(), { skip: 9 });
  mark('F_PANEL', L.u - 100, L.v - 13, 2);
  const fan = color ? C.white() : C.black();
  pinHeader(p, 4, 1, cu + 55, cv - 30, fan, { back: true });
  pinHeader(p, 4, 1, L.u - 120, 10, fan, { back: true });
  pinHeader(p, 4, 1, L.u - 40, L.v - 10, fan, { back: true });
  mark('CPU_FAN', cu + 55 - (itx ? 14 : 0), cv - 25.6, 1.9);
  mark('SYS_FAN1', L.u - 120 + (itx ? 0 : 12), itx ? 14.6 : 14.6, 1.9);
  mark('SYS_FAN2', L.u - 40, L.v - 5, 1.9);
  if (!itx) {
    for (const [i, u] of [60, 82, 104].entries()) {
      pinHeader(p, 5, 2, u, L.v - 7.5, i === 2 ? C.white() : C.black(), { skip: i ? 4 : 1 });
      mark(['COM1', 'F_USB1', 'F_USB2'][i]!, u, L.v - 12.4, 1.9);
    }
    pinHeader(p, 2, 9, L.u - 7, 143, swatch(d.tier >= 3 ? 0x17181c : 0x2a62b8, 0.5), { shroud: true });
    mark('F_USB3', L.u - 15.4, 143, 1.9, true);
    pinHeader(p, 5, 2, 24, L.v - 7.5, swatch(0x4f9e54, 0.5), { skip: 7 });
    mark('F_AUDIO', 24, L.v - 12.4, 1.9);
  }
  const bat = itx ? { u: 34, v: 122 } : atx ? { u: 128, v: 270 } : { u: 158, v: 217 };
  battery(p, bat.u, bat.v);

  // ---------- audio section: isolated by a bare copper-free line ----------
  const a0 = itx ? 158 : v0 + 14;
  if (!itx) {
    chip(p, 7, 7, 11, a0 + 8, 4);
    if (d.tier >= 3) p.put(12, 3.4, 12, swatch(0x2b2d33, 0.4, 0.7), 11, a0 + 8, 0, 0.5);
    for (let i = 0; i < (atx ? 8 : 4); i++) solidCap(p, 2.6, 8.4, 6.5 + (i % 2) * 7.4, a0 + 22 + Math.floor(i / 2) * 7, C.black(), swatch(0xcda14a, 0.38, 0.8));
    mark('AUDIO', 5, a0 - 5, 2, false, true);
  }
  // ---------- support chips + small parts ----------
  const chips: [number, number, number, number, 2 | 4][] = itx ? [[7, 7, 27, 112, 4], [5, 6, 20, 146, 2], [6, 6, 119, 16, 4]]
    : [[9, 9, 30, 148, 4], [7, 7, 130, 60, 4], [6, 5, 128, 107, 2], [12, 12, L.u - 24, L.v - 78, 4], [5, 6, L.u - 98, L.v - 26, 2], [5, 4, 24, 28 + 100, 2]];
  for (const [cw, cd, u, v, s] of chips) { chip(p, cw, cd, u, v, s); outlines.push([u, v, cw + 4, cd + 4]); }
  p.put(11, 3.4, 4.6, C.steel(), itx ? 40 : L.u - 104, itx ? 143 : L.v - 40, 0, 1.4); // crystal
  const zones: [number, number, number, number][] = itx ? [[20, 100, 30, 12], [118, 40, 12, 60], [158, 60, 8, 14], [22, 140, 26, 6]]
    : [[116, 50, 28, 56], [40, 140, 100, 22], [L.u - 40, 40, 14, 100], [L.u - 34, L.v - 92, 26, 26], [L.u - 120, L.v - 60, 22, 34], [22, v0 + 28, 100, 6]];
  for (const [u, v, zw, zd] of zones) {
    const n = Math.min(26, Math.round((zw * zd) / 26));
    for (let i = 0; i < n; i++) smd(p, u + Math.floor((r() * zw) / 3.4) * 3.4, v + Math.floor((r() * zd) / 2.6) * 2.6, r() > 0.5, r() > 0.45 ? 'c' : 'r');
  }
  for (let i = 0; i < 7; i++) if (!itx) solidCap(p, 3, 7.6, L.u - 33 - i * 7.6, L.v - 21, st.caps);

  rearPorts(p, pr, st, d, lab.cover);

  // ---------- diagnosis LEDs and code display (BuildView lights them by name) ----------
  const ledU = itx ? 161 : L.u - 32, ledV = itx ? 32 : 24;
  for (const [n, dv, text] of [['cpu', 0, 'CPU'], ['dram', 7, 'DRAM'], ['vga', 14, 'VGA'], ['boot', 21, 'BOOT'], ['standby', -9, 'STBY']] as const) {
    p.put(5, 0.5, 4.6, C.black(), ledU, ledV + dv, 0, 0.1);
    const led = box(g, 0.0034, 0.0012, 0.003, mat(0x2a2a2a, 0.4), p.x(ledU), p.y(1), p.z(ledV + dv));
    led.name = `led-${n}`;
    led.castShadow = false;
    mark(text, ledU + 3.6, ledV + dv, itx ? 1.2 : 2, false, true);
  }
  const qu = itx ? 162 : L.u - 32, qv = itx ? 66 : 62, qk = itx ? 0.62 : 1;
  p.slab(rectPts(qu, qv, 24 * qk, 14 * qk, 1), 1.8, C.black(), 0, 0.3);
  const q = box(g, 0.02 * qk, 0.0012, 0.01 * qk, mat(0x101010, 0.4), p.x(qu), p.y(1.9), p.z(qv));
  q.name = 'qcode';

  const face = pr.cell(0, 0, 816, Math.round(L.v * k), (c) => paintBoard(c, k, L, d, st, marks, outlines, v0));
  pr.up(face, w - 0.0002, dd - 0.0002, 0, top, 0);
  g.add(p.b.build(true), pr.build(0.5, 0.15));
  return g;
}
