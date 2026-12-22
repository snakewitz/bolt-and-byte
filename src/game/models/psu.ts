import * as THREE from 'three';
import { psuStubOffset, psuStubTypes } from '../../sim/machine/ports';
import { psuScrewAt } from '../../sim/machine/layout';
import type { PsuDef } from '../../sim/parts/types';
import { Builder, swatch } from './atlas';
import { canvasMat, fanRotor } from './kit';
import { socketParts } from './ports';
import { honeycomb, round, sheet } from './sheet';

const BODY = 0x1a1c20;

/** Rear face of a power supply, facing +z: honeycomb exhaust, switch frame, rating plate. The four screw corners stay free. */
export function psuRear(b: Builder, w: number, h: number, sockets: boolean): void {
  const body = swatch(BODY, 0.55, 0.4);
  const dark = swatch(0x050607, 0.9);
  const X = -1; // seen from behind, the case's +x is on the left
  const inlet = X * -0.035;
  const sw = X * 0.27 * (w > 0.13 ? 0.15 : 0.125); // same spots as the inlet and rocker in rigWorld
  const top = 0.012;
  const [dx, dy] = psuScrewAt(w, h);
  const mx = w / 2 - 0.024;
  sheet(b, body, 'z+', 0, [-w / 2, -h / 2, w / 2, h / 2], [
    ...honeycomb(-mx, -h / 2 + 0.005, mx, top - 0.0125, 0.0078),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => round(sx * dx, sy * dy, 0.002))),
  ], 0.0026, 0.002);
  b.box(w - 0.012, h - 0.006, 0.0006, dark, 0, 0, -0.0045, 0);
  // switch bezel with I / O marks
  b.box(0.0225, 0.018, 0.0016, swatch(0x0d0e11, 0.5), sw, top, 0.0006, 0.0006);
  const lw = 0.0055;
  b.label('psu-io', 16, 48, (g, pw, ph) => {
    g.fillStyle = '#1a1c20';
    g.fillRect(0, 0, pw, ph);
    g.strokeStyle = '#e8eaee';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(8, 6);
    g.lineTo(8, 18);
    g.stroke();
    g.beginPath();
    g.arc(8, 36, 6, 0, 7);
    g.stroke();
  }, lw, lw * 3, sw + (sw > inlet ? -1 : 1) * 0.0142, top, 0.0002);
  b.label('psu-volt', 96, 20, (g, pw, ph) => {
    g.fillStyle = '#d9b62e';
    g.fillRect(0, 0, pw, ph);
    g.fillStyle = '#15171a';
    g.font = 'bold 13px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('100-240 V~', pw / 2, ph / 2 + 1);
  }, 0.026, 0.0054, inlet, top + 0.0142, 0.0002);
  if (!sockets) return;
  b.merge(socketParts('c14'), inlet, top, 0.0002);
  b.box(0.0175, 0.0135, 0.006, swatch(0xc4231a, 0.4), sw, top, 0.0022, 0.001, 0.25);
}

/** PSU native pose: +z = front (cable outputs), -z = rear (AC socket + switch), +y = fan side. */
export function buildPsu(d: PsuDef): THREE.Group {
  const g = new THREE.Group();
  const [w, h, dd] = d.size;
  const b = new Builder();
  const body = swatch(BODY, 0.55, 0.4);
  const dark = swatch(0x050607, 0.9);
  const wire = swatch(0x3c4048, 0.35, 0.85);
  const y1 = h / 2;
  const fr = Math.min(w, dd) / 2 - 0.009;
  const t = 0.0014;
  // folded steel box: four walls, fan side with a round opening, inner darkness
  sheet(b, body, 'y+', y1, [-w / 2, -dd / 2, w / 2, dd / 2], [round(0, 0, fr, 48)], t, 0.0015);
  sheet(b, body, 'y-', -y1, [-w / 2, -dd / 2, w / 2, dd / 2], [], t, 0.0015);
  for (const s of [-1, 1]) b.box(t, h - 0.0008, dd - 0.0008, body, s * (w / 2 - t / 2), 0, 0, 0.0006);
  b.box(w - 0.004, h * 0.45, dd - 0.006, dark, 0, -h * 0.24, 0, 0);
  // seam between the two shell halves
  for (const s of [-1, 1]) b.box(0.0002, 0.0007, dd - 0.004, dark, s * (w / 2 + 0.00005), y1 - 0.012, 0, 0);
  const rear = new Builder();
  psuRear(rear, w - 0.001, h - 0.001, true);
  b.merge(rear, 0, 0, -dd / 2 - 0.0002, 0, Math.PI);
  // wire fan guard: concentric rings on four curved struts, screwed at the corners by eyelets
  for (let r = fr; r > 0.016; r -= 0.0088) b.add(new THREE.TorusGeometry(r, 0.0008, 6, 48).rotateX(Math.PI / 2), wire, 0, y1 + 0.0008, 0);
  b.cyl(0.0135, 0.0135, 0.0012, body, 0, y1 + 0.0009, 0, 'y', 28);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    b.box((fr + 0.004) * 2 * 0.5, 0.0014, 0.0016, wire, Math.cos(a) * fr * 0.52, y1 + 0.0002, Math.sin(a) * fr * 0.52, 0.0003, 0, -a);
    b.add(new THREE.TorusGeometry(0.0031, 0.0009, 6, 16).rotateX(Math.PI / 2), wire, Math.cos(a) * (fr + 0.0045), y1 + 0.0008, Math.sin(a) * (fr + 0.0045));
  }
  // output side: modular sockets exactly where the plugs sit, or a cable grommet per lead
  const zf = dd / 2;
  sheet(b, swatch(d.modular ? 0x101215 : BODY, 0.6, 0.2), 'z+', zf + 0.0002, [-w / 2 + 0.0005, -h / 2 + 0.0005, w / 2 - 0.0005, h / 2 - 0.0005], [], 0.0014, 0.0015);
  const gold = swatch(0xe0b04a, 0.3, 0.9);
  const housing = swatch(0x24272d, 0.5);
  const SOCK: Record<string, [number, number, number, number, number]> = { atx24: [0.012, 0.05, 2, 12, 0xdcdfe6], eps8: [0.024, 0.012, 4, 2, 0xf2c230], pcie8: [0.021, 0.012, 4, 2, 0x3d7bff], pcie6: [0.016, 0.012, 3, 2, 0x2ec4b6], hpwr: [0.02, 0.009, 6, 2, 0xb05cff], 'sata-pwr': [0.02, 0.006, 5, 1, 0xff8a2b] };
  psuStubTypes(d).forEach((type, i) => {
    const [pw, ph, nx, ny, col] = SOCK[type]!;
    const [ox, oy] = psuStubOffset(i);
    b.box(pw + 0.0034, ph + 0.0034, 0.003, d.modular ? housing : swatch(0x0b0c0e, 0.9), ox, oy, zf + 0.0014, d.modular ? 0.0006 : 0.0014);
    b.box(pw * 0.5, 0.0009, 0.0034, swatch(col, 0.5), ox, oy + ph / 2 + 0.0012, zf + 0.0015, 0); // colour code of the cable
    if (!d.modular) return;
    for (let cx = 0; cx < nx; cx++) for (let cy = 0; cy < ny; cy++) {
      const x = ox + (cx - (nx - 1) / 2) * (pw / nx);
      const y = oy + (cy - (ny - 1) / 2) * (ph / ny);
      const q = Math.min(pw / nx, ph / ny) * 0.74;
      b.box(q, q, 0.0003, dark, x, y, zf + 0.003, 0);
      b.box(q * 0.32, q * 0.32, 0.0004, gold, x, y, zf + 0.0032, 0);
    }
  });
  g.add(b.build(true));
  g.add(printed(d, w, h, dd));
  fanRotor(g, fr * 0.93, 0, y1 - 0.011, 0, 'y', 0x25282e, 9);
  return g;
}

/** Side label with the brand and the rating table on the other side, on one texture. */
function printed(d: PsuDef, w: number, h: number, dd: number): THREE.Mesh {
  const amps = Math.round((d.watts / 12) * 10) / 10;
  const m = canvasMat(1024, 512, (c) => {
    c.fillStyle = '#131518';
    c.fillRect(0, 0, 1024, 512);
    // top half: brand side
    c.fillStyle = '#d9a43a';
    if (!d.efficiency.includes('Gold')) c.fillStyle = d.efficiency.includes('Bronze') ? '#a8703a' : '#c9ced6';
    c.fillRect(0, 0, 18, 252);
    c.textBaseline = 'middle';
    c.fillStyle = '#ffffff';
    c.font = 'bold 64px system-ui, sans-serif';
    c.fillText(d.brand, 54, 78, 560);
    c.font = '46px system-ui, sans-serif';
    c.fillStyle = '#c9ced6';
    c.fillText(d.model, 54, 160, 560);
    c.textAlign = 'right';
    c.font = 'bold 104px system-ui, sans-serif';
    c.fillStyle = '#ffffff';
    c.fillText(`${d.watts}W`, 990, 96);
    c.font = 'bold 36px system-ui, sans-serif';
    c.fillStyle = '#d9b45a';
    c.fillText(d.efficiency, 990, 190);
    // bottom half: rating table
    c.textAlign = 'left';
    c.fillStyle = '#e4e6ea';
    c.fillRect(8, 264, 1008, 240);
    c.strokeStyle = '#30343b';
    c.lineWidth = 3;
    c.fillStyle = '#1a1c20';
    c.font = 'bold 30px system-ui, sans-serif';
    c.fillText('AC INPUT  100-240 V~  10 A  50-60 Hz', 26, 292);
    const rows = [['DC OUTPUT', '+3.3V', '+5V', '+12V', '-12V', '+5VSB'], ['MAX LOAD', '20A', '20A', `${amps}A`, '0.3A', '3A'], ['MAX POWER', '110W', '', `${d.watts}W`, '3.6W', '15W']];
    rows.forEach((r, j) => r.forEach((t, i) => {
      const x = i ? 250 + (i - 1) * 150 : 20;
      const cw = i ? 150 : 230;
      if (!j) {
        c.fillStyle = '#c3c8d0';
        c.fillRect(x, 316, cw, 44);
      }
      c.strokeRect(x, 316 + j * 44, cw, 44);
      c.fillStyle = '#1a1c20';
      c.font = `${j ? '' : 'bold '}26px system-ui, sans-serif`;
      c.fillText(t, x + 12, 339 + j * 44, cw - 18);
    }));
    c.font = '22px system-ui, sans-serif';
    c.fillText(`TOTAL ${d.watts} W   \u26a0 HAZARDOUS AREA: do not open. No serviceable parts inside.`, 26, 476, 960);
  }, 0.45, 0.05);
  const lw = dd - 0.02;
  const lh = Math.min(h - 0.03, lw / 4) * 1.0;
  const part = (v0: number, v1: number, x: number, ry: number): THREE.BufferGeometry => {
    const p = new THREE.PlaneGeometry(lw, lh).rotateY(ry).translate(x, -0.004, 0);
    const uv = p.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) ? v1 : v0);
    return p;
  };
  const parts = [part(0.507, 1, -w / 2 - 0.0002, -Math.PI / 2), part(0, 0.493, w / 2 + 0.0002, Math.PI / 2)];
  const merged = new THREE.Mesh(mergeTwo(parts), m);
  merged.receiveShadow = true;
  return merged;
}

function mergeTwo(gs: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const b = new Builder();
  for (const g of gs) b.raw(g);
  return b.build().geometry;
}
