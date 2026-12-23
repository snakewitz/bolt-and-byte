import * as THREE from 'three';
import type { GpuDef } from '../../sim/parts/types';
import { Builder, swatch } from './atlas';
import { C, chip, powerSocket, smd, solidCap } from './boardParts';
import { addBlades } from './fanBlades';
import { gpuStyle, paintBackplate, shroudPlates } from './gpuStyle';
import { fanBlurMat } from './kit';
import { css, fit, MM, Plan, Print, rectPts, ring, seeded } from './partKit';

/** Distance from the shroud end to the slot bracket, so the bracket reaches the rear wall of the case. */
const REAR = 12;

/**
 * GPU native pose (mm around the centre): x = length (bracket at -x), y = thickness (fans on -y, backplate on +y),
 * +z = top edge with the power sockets, -z = PCIe edge. The card's PCB lies in the plane of the PCIe slot.
 */
export function buildGpu(d: GpuDef): THREE.Group {
  const g = new THREE.Group();
  const [len, th, hh] = [d.size[0] * 1000, d.size[1] * 1000, d.size[2] * 1000];
  const st = gpuStyle(d);
  const p = new Plan();
  const X0 = -len / 2, X1 = len / 2, T = th / 2, Z = hh / 2;
  const x0 = X0 + 3, x1 = X1 - 1;
  const pcbY = T - 4.8; // underside of the PCB
  const through = d.tier >= 3 && len > 225; // short PCB, the last fan blows through the backplate
  const pcbEnd = through ? X0 + len * 0.7 : X1 - 8;
  const fins = swatch(0xa9afb7, 0.38, 0.9);
  const dark = swatch(0x0b0c0e, 0.7);

  // ---------- PCB with its gold edge ----------
  const pcb = swatch(0x14171a, 0.5);
  const e0 = X0 + 7; // contacts line up with the slot on the motherboard
  p.slab([[X0 - REAR + 4, -Z + 6], [e0 - 3, -Z + 6], [e0, -Z + 3], [e0, -Z - 7], [e0 + 13.4, -Z - 7], [e0 + 13.4, -Z + 1], [e0 + 15.4, -Z + 1], [e0 + 15.4, -Z - 7], [e0 + 88, -Z - 7], [e0 + 89, -Z - 6], [e0 + 89, -Z + 3], [e0 + 92, -Z + 6],
    [e0 + 95, -Z - 1], [e0 + 100, -Z - 1], [e0 + 100, -Z + 6], [pcbEnd, -Z + 6], [pcbEnd, Z - 8], [X0 - REAR + 4, Z - 8]], 1.6, pcb, pcbY);
  for (let i = 0; i < 48; i++) {
    const x = e0 + 1.6 + i * 1.82;
    if (Math.abs(x - e0 - 14.4) < 1.6) continue;
    p.bit(1.15, 1.72, 7.4, C.gold(), x, -Z - 3, pcbY - 0.06);
  }

  // ---------- cooler: fin stack, base plate, heatpipes ----------
  const fy = -T + 12.5; // fans live below this
  const fh = pcbY - 4 - fy;
  const f0 = X0 + 9, f1 = X1 - 13;
  const nf = Math.round((f1 - f0) / 2.7);
  for (let i = 0; i <= nf; i++) p.bit(0.55, fh, hh - 17, fins, f0 + (i * (f1 - f0)) / nf, 0.5, fy);
  p.put(46, 4.4, 46, swatch(0xb8703a, 0.34, 0.9), X0 + len * 0.36, 0, pcbY - 5.2);
  const pipes = d.tier <= 1 ? 1 : d.tier === 2 ? 2 : 3;
  const mid = fy + fh * 0.5;
  for (let i = 0; i < pipes; i++) {
    const a = -34 + i * (68 / pipes) + 6, b = a + 62 / pipes - 6;
    const out = X1 - 5;
    p.wire([[f1 - 14, mid, a], [f1 + 1, mid, a], [out - 1, mid, a + (b - a) * 0.2], [out, mid, (a + b) / 2], [out - 1, mid, b - (b - a) * 0.2], [f1 + 1, mid, b], [f1 - 14, mid, b]], 2.9, st.pipe, 36);
  }

  // ---------- shroud ----------
  const pitch = (x1 - x0 - 4) / d.fans;
  const fr = Math.min(46, pitch / 2 - 2.4); // opening radius
  const fx = Array.from({ length: d.fans }, (_, i) => x0 + 2 + pitch * (i + 0.5));
  const c = st.corner;
  const zf = 55;
  const face: [number, number][] = [[x0, -zf + c], [x0 + c, -zf], [x1 - c, -zf], [x1, -zf + c], [x1, zf - c], [x1 - c, zf], [x0 + c, zf], [x0, zf - c]];
  p.slab(face, 7, st.body, -T, 1.8, fx.map((x) => ring(x, 0, fr, 40)));
  for (const q of shroudPlates(st, x0, x1, fx.slice(1).map((x) => x - pitch / 2), fr)) p.slab(q.pts, 1.6, q.tone === 'trim' ? st.trim : st.accent, -T - 0.9, 0.6);
  // angled flanks: one long facet to the top edge, open strip above it shows the fins
  const yb = pcbY - (th > 50 ? 16 : 9);
  const split = X0 + len * 0.6;
  const flank = (a: number, b: number, k: 1 | -1, drop: number): void =>
    void p.bar([[k * (zf - 3), -T + 0.4], [k * (zf + 0.5), -T + 0.8], [k * Z, -T + 9], [k * Z, yb - drop], [k * (Z - 2), yb - drop + 1.6], [k * (Z - 3), yb - drop], [k * (Z - 3), -T + 10], [k * (zf - 3), -T + 3]], b - a, st.body, (a + b) / 2, 0, 'u', 0, 0.4);
  flank(x0 + c, split - 5, 1, 0);
  flank(split + 5, x1 - c, 1, 0);
  flank(x0 + c, x1 - c, -1, th > 50 ? 16 : 8);
  p.bar([[Z - 5, -T + 9], [Z - 1.4, -T + 9], [Z - 1.4, yb - 3], [Z - 5, yb - 3]], 10, st.accent, split, 0, 'u', 0, 0.4);
  p.put(3, yb + T - 6, hh - 14, st.body, x0 + 2, 0, -T + 5, 0.8); // rear cheek
  // fan struts and motor mounts
  for (const x of fx) {
    p.can(fr * 0.27, 2, dark, x, 0, -T + 10.4, 20);
    for (let i = 0; i < 4; i++) {
      const a = 0.5 + (i * Math.PI) / 2;
      p.b.box((fr + 1) * MM, 0.0016, 0.0032, dark, (x + (Math.cos(a) * fr) / 2) * MM, (-T + 11.4) * MM, ((Math.sin(a) * fr) / 2) * MM, 0.0003, 0, -a);
    }
  }

  // ---------- backplate ----------
  const metal = d.tier >= 2;
  const bx1 = X1 - 3, plateEnd = through ? pcbEnd - 2 : bx1 - 2;
  if (metal) {
    const vents: [number, number][][] = [];
    if (through) for (let i = 0; i < 6; i++) {
      const a = pcbEnd + 5, b = bx1 - 7, z = -36 + i * 14.4;
      vents.push([[a + 6, z - 4.4], [b, z - 4.4], [b - 6, z + 4.4], [a, z + 4.4]]);
    }
    p.slab([[X0 + 2, -Z + 9], [X0 + 4, -Z + 7], [bx1 - c, -Z + 7], [bx1, -Z + 7 + c], [bx1, Z - 4 - c], [bx1 - c, Z - 4], [X0 + 4, Z - 4], [X0 + 2, Z - 6]], 1.6, st.body, T - 1.6, 0.4, vents);
  }
  const pr = new Print(1024, 640);
  const bw = plateEnd - X0 - 8, bh = hh - 22;
  const s = Math.min(1000 / bw, 540 / bh);
  if (metal) {
    const back = pr.cell(0, 0, Math.floor(bw * s), Math.floor(bh * s), (q, w, h) => paintBackplate(q, w, h, s, d, st));
    pr.up(back, bw * MM, bh * MM, ((X0 + 5 + plateEnd - 3) / 2) * MM, (T + 0.12) * MM, 1.5 * MM);
  } else bareBack(p, d, X0, pcbEnd, pcbY + 1.6, Z);
  // lettering on the edge that faces you when the card is installed
  const tl = Math.min(110, len * 0.42), thh = Math.min(13, yb + T - 13);
  const title = pr.cell(0, 550, 700, Math.floor((700 * thh) / tl), (q, w, h) => {
    q.fillStyle = css(st.bodyHex);
    q.fillRect(0, 0, w, h);
    q.fillStyle = css(d.accent);
    q.fillRect(6, h * 0.18, 9, h * 0.64);
    q.fillStyle = '#f0f1f4';
    fit(q, `${d.vendor === 'NVIDIA' ? 'GEFORCE' : 'RADEON'} ${d.chip.toUpperCase()}`, 30, h / 2 + 2, h * 0.86, w - 40, 'left');
  });
  pr.quad(title, tl * MM, thh * MM, (x0 + c + 8 + tl / 2) * MM, (-T + 10.6 + thh / 2) * MM, (Z + 0.12) * MM);

  // ---------- power sockets on the top edge, exactly under the plugs ----------
  const pw = new Plan();
  d.power.forEach((t, i) => {
    const x = X1 - 30 - i * 23;
    if (t === '12vhpwr') powerSocket(pw, 6, 2, x, 0, 12.5, 0, null, 3);
    else powerSocket(pw, t === '6pin' ? 3 : 4, 2, x, 0, 12.5, 0, null);
  });
  if (d.power.length) {
    const n = d.power.length, x = X1 - 30 - (n - 1) * 11.5, w = n * 23 + 3;
    p.b.merge(pw.b, 0, 0, (Z - 1.5) * MM, Math.PI / 2);
    p.b.box(w * MM, 0.0165, 0.005, st.body, x * MM, 0, (Z - 0.8) * MM, 0.0012);
    p.b.box(14 * MM, 0.0015, 0.02, pcb, x * MM, (pcbY - 2) * MM, (Z - 10) * MM);
  }

  bracket(p, d, X0 - REAR, T, Z, pcbY);
  g.add(p.b.build(true), pr.build(0.46, 0.25));
  for (const x of fx) g.add(gpuFan(st, fr, x, -T));
  return g;
}

/** Entry-level cards have no backplate: solder side of the PCB with the cooler's spring clip. */
function bareBack(p: Plan, d: GpuDef, X0: number, end: number, y: number, Z: number): void {
  const r = seeded(d.id);
  const q = new Plan(0, y * MM, 0);
  const cx = X0 + d.lengthMm * 0.36;
  for (let i = 0; i < 90; i++) smd(q, X0 + 14 + r() * (end - X0 - 22), -Z + 14 + r() * (2 * Z - 30), r() > 0.5, r() > 0.5 ? 'c' : 'r');
  for (let i = 0; i < 6; i++) chip(q, 5, 6, end - 12 - (i % 2) * 12, -30 + Math.floor(i / 2) * 26, 2);
  q.slab([[cx - 34, -34], [cx - 28, -36], [cx + 34, 30], [cx + 34, 36], [cx + 28, 36], [cx - 34, -28]], 1.2, C.steel(), 0.8, 0.3);
  q.slab([[cx + 34, -34], [cx + 28, -36], [cx - 34, 30], [cx - 34, 36], [cx - 28, 36], [cx + 34, -28]], 1.2, C.steel(), 1.1, 0.3);
  solidCap(q, 2.5, 3, end - 40, 30, C.black());
  p.b.merge(q.b);
}

/** Display outputs along the card's width (mm from its center), the last one is HDMI. */
export const gpuOutputs = (d: GpuDef): number[] => (d.tier <= 1 ? [-30, -4] : [-40, -18, 4, 26]);

/** Slot bracket: steel plate with display outputs, vent slots and the bent screw tab. */
function bracket(p: Plan, d: GpuDef, x: number, T: number, Z: number, pcbY: number): void {
  const plate = swatch(d.tier >= 4 ? 0x3a3d43 : 0x9ba1a9, 0.34, 0.92);
  const top = T + 2, bot = top - d.slotWidth * 20.3 + 2;
  const portZ = gpuOutputs(d);
  const py = pcbY - 5.4;
  // plate drawn as an outline in y/z with real openings, then stood up across x
  const sheet = new Plan();
  const holes = portZ.map((z) => rectPts(z, -py, 17.4, 6.6, 1.2));
  for (let k = 1; k < d.slotWidth; k++) for (let i = 0; i < 9; i++) holes.push(rectPts(-42 + i * 10, -(py - 16 - (k - 1) * 19), 5.4, 9.4, 1.5));
  sheet.slab([[-Z - 4, -top + 5], [-Z + 3, -top], [Z + 3, -top], [Z + 3, -bot], [-Z + 3, -bot], [-Z - 4, -bot - 5]], 1, plate, 0, 0.2, holes);
  p.b.merge(rotated(sheet.b), x * MM, 0, 0);
  p.b.box(0.0075, (top - bot) * MM, 0.001, plate, (x - 3.4) * MM, ((top + bot) / 2) * MM, (Z + 2.6) * MM, 0.0002);
  portZ.forEach((z, i) => {
    const hdmi = i === portZ.length - 1;
    // connector can on the PCB, dark mouth and contact tongue
    p.put(REAR + 6, 7.4, 18.2, C.steel(), x + 1.6 + (REAR + 6) / 2, z, py - 3.7, 0.4);
    p.bit(0.6, 5.4, 16, C.well(), x + 1.3, z, py - 2.7);
    p.bit(2.4, 1.1, hdmi ? 10.4 : 12, hdmi ? C.soft() : C.grey(), x + 0.6, z, py - 0.4);
  });
}

/** Turns a flat x/z sheet so that it stands across the card: u -> z, v -> -y, thickness -> x. */
function rotated(b: Builder): Builder {
  const step = new Builder().merge(b, 0, 0, 0, 0, -Math.PI / 2); // u -> z, v -> -x
  return new Builder().merge(step, 0, 0, 0, 0, 0, Math.PI / 2); // -x -> -y, y -> -x
}

/** Spinning part of a fan facing -y, plus the motion-blur disc in front of it. */
function gpuFan(st: ReturnType<typeof gpuStyle>, r: number, x: number, y: number): THREE.Group {
  const holder = new THREE.Group();
  holder.position.set(x * MM, (y + 6) * MM, 0);
  const rotor = new THREE.Group();
  rotor.name = 'rotor';
  rotor.userData['spinAxis'] = 'y';
  const b = new Builder();
  const blade = swatch(0x24262b, 0.42);
  const tip = r - 1.4;
  addBlades(b, { r0: r * 0.27 * MM, r1: (st.ringFan ? tip - 1 : tip) * MM, count: st.blades, depth: 0.0088, sweep: st.sweep }, blade);
  b.cyl(r * 0.31 * MM, r * 0.27 * MM, 0.0085, blade, 0, 0.0004, 0, 'y', 28);
  b.cyl(r * 0.22 * MM, r * 0.215 * MM, 0.0005, st.trim, 0, -0.0041, 0, 'y', 28);
  b.cyl(r * 0.15 * MM, r * 0.15 * MM, 0.0005, st.body, 0, -0.0044, 0, 'y', 24);
  for (let i = 0; i < 3; i++) b.box(r * 0.17 * MM, 0.0004, r * 0.035 * MM, st.accent, Math.cos(i * 2.094) * r * 0.06 * MM, -0.0048, Math.sin(i * 2.094) * r * 0.06 * MM, 0.0001, 0, -i * 2.094);
  if (st.ringFan) b.add(new THREE.TorusGeometry((tip - 0.6) * MM, 0.0011, 6, 44).rotateX(Math.PI / 2).scale(1, 2.4, 1), blade);
  rotor.add(b.build(true));
  const disc = new THREE.Mesh(new THREE.CircleGeometry(tip * MM, 32).rotateX(Math.PI / 2), fanBlurMat);
  disc.position.y = -0.0055;
  disc.renderOrder = 5;
  holder.add(rotor, disc);
  return holder;
}
