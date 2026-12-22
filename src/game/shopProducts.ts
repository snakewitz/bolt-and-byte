import type { Builder } from './models/atlas';
import { swatch } from './models/atlas';
import { font, type Draw, type PrintSheet } from './shopShapes';

/** Retail packaging of the fictional shop-floor brands (real brands live in src/data only). */
export type Product = 'gpu' | 'pc' | 'net' | 'ram' | 'ssd' | 'board' | 'head';

const ART: Record<Product, { name: string; sub: string; spec: string; dark: number; hot: number }> = {
  gpu: { name: 'NOVA GX', sub: 'GRAPHICS CARD', spec: '12 GB  \u00b7  2x HDMI', dark: 0x0f1f16, hot: 0x3ddc84 },
  pc: { name: 'ARCLIGHT', sub: 'MIDI TOWER', spec: 'ATX  \u00b7  3 FANS', dark: 0x15152a, hot: 0x8f74ff },
  net: { name: 'VOLT-LINK', sub: 'WIFI ROUTER', spec: 'AX3000  \u00b7  4x LAN', dark: 0x23190f, hot: 0xff8a1f },
  ram: { name: 'FLUX', sub: 'DDR5 MEMORY', spec: '32 GB  \u00b7  2x16', dark: 0x260f18, hot: 0xff4d6d },
  ssd: { name: 'ZIPDRIVE', sub: 'NVME SSD', spec: '1 TB  \u00b7  PCIe 4.0', dark: 0x0d1c2b, hot: 0x2ec4ff },
  board: { name: 'VOLT-LINK', sub: 'MECHANICAL KEYBOARD', spec: 'RGB  \u00b7  US LAYOUT', dark: 0x1d1d21, hot: 0xffc93c },
  head: { name: 'FLUX', sub: 'GAMING HEADSET', spec: '7.1  \u00b7  USB', dark: 0x102226, hot: 0x35d0c0 },
};
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

function picture(g: CanvasRenderingContext2D, kind: Product, x: number, y: number, s: number): void {
  const hot = hex(ART[kind].hot);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  const rr = (x0: number, y0: number, w: number, h: number, r: number, fill: string): void => { g.fillStyle = fill; g.beginPath(); g.roundRect(x0, y0, w, h, r); g.fill(); };
  const fan = (cx: number, cy: number, r: number): void => {
    g.fillStyle = '#0a0b0d'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.fillStyle = '#4a4f59';
    for (let i = 0; i < 9; i++) { g.save(); g.translate(cx, cy); g.rotate((i / 9) * 6.283); g.beginPath(); g.moveTo(r * 0.25, 0); g.quadraticCurveTo(r * 0.6, -r * 0.34, r * 0.93, -r * 0.1); g.quadraticCurveTo(r * 0.6, 0, r * 0.25, r * 0.16); g.fill(); g.restore(); }
    g.strokeStyle = hot; g.lineWidth = 1.6; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke();
    g.fillStyle = '#1b1d22'; g.beginPath(); g.arc(cx, cy, r * 0.28, 0, 7); g.fill();
  };
  if (kind === 'gpu') {
    rr(-76, -30, 152, 58, 6, '#2b2e36'); rr(-76, -30, 152, 6, 3, '#5b606b'); fan(-42, 0, 24); fan(24, 0, 24); rr(58, -18, 14, 36, 2, '#14161a');
    rr(-60, 28, 80, 7, 1, '#caa24a'); rr(-84, -34, 8, 74, 1, '#b9bec6');
  } else if (kind === 'pc') {
    rr(-34, -52, 68, 104, 4, '#2b2e36'); rr(-29, -47, 58, 94, 2, '#0a0b0d'); for (const y of [-31, 0, 31]) fan(0, y, 14); rr(-28, 52, 12, 4, 1, '#111'); rr(16, 52, 12, 4, 1, '#111');
  } else if (kind === 'net') {
    rr(-62, 4, 124, 26, 8, '#e8eaee'); for (const x of [-52, -18, 18, 52]) rr(x - 3, -44, 6, 50, 3, '#d3d7dd'); for (let i = 0; i < 5; i++) rr(-28 + i * 13, 15, 6, 4, 2, hot);
  } else if (kind === 'ram') {
    for (const y of [-24, 14]) { rr(-74, y - 10, 148, 30, 3, '#2b2e36'); g.fillStyle = hot; g.beginPath(); g.moveTo(-74, y - 10); g.lineTo(10, y - 10); g.lineTo(-20, y + 4); g.lineTo(-74, y + 4); g.fill(); rr(-70, y + 20, 140, 5, 0, '#caa24a'); }
  } else if (kind === 'ssd') {
    rr(-72, -16, 144, 32, 2, '#12341f'); rr(-60, -11, 34, 22, 1, '#16181c'); rr(-18, -11, 34, 22, 1, '#16181c'); rr(26, -8, 18, 16, 1, '#8f959e'); rr(66, -14, 10, 28, 0, '#caa24a'); g.fillStyle = hot; g.fillRect(-58, 6, 30, 3); g.fillRect(-16, 6, 30, 3);
  } else if (kind === 'board') {
    rr(-82, -26, 164, 54, 4, '#24262b'); for (let r = 0; r < 5; r++) for (let c = 0; c < 15; c++) if (r < 4 || c < 4 || c > 9) rr(-78 + c * 10.5, -22 + r * 9.6, 8.6, 7.6, 1.5, (r + c) % 5 === 0 ? hot : '#565b66'); rr(-36, 16.4, 60, 7.6, 1.5, '#565b66');
  } else {
    g.strokeStyle = '#5b606b'; g.lineWidth = 9; g.beginPath(); g.arc(0, -2, 38, Math.PI, 0); g.stroke(); for (const k of [-1, 1]) { rr(k * 38 - 12, -6, 24, 40, 9, '#24262b'); rr(k * 46 - 3, 4, 6, 20, 3, hot); } g.strokeStyle = '#3a3e46'; g.lineWidth = 3; g.beginPath(); g.moveTo(-40, 32); g.quadraticCurveTo(-34, 50, -10, 48); g.stroke();
  }
  g.restore();
}

const front = (kind: Product): Draw => (g, w, h) => {
  const a = ART[kind];
  const grd = g.createLinearGradient(0, 0, w, h);
  grd.addColorStop(0, hex(a.dark)); grd.addColorStop(0.55, '#07080a'); grd.addColorStop(1, hex(a.dark));
  g.fillStyle = grd; g.fillRect(-1, -1, w + 2, h + 2);
  g.globalAlpha = 0.28; g.fillStyle = hex(a.hot);
  g.beginPath(); g.moveTo(w * 0.62, 0); g.lineTo(w * 0.86, 0); g.lineTo(w * 0.42, h); g.lineTo(w * 0.18, h); g.fill();
  g.globalAlpha = 1;
  picture(g, kind, w / 2, h * 0.56, w / 205);
  g.fillStyle = '#fff'; font(g, h * 0.15, '900'); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(a.name, 10, h * 0.17, w * 0.66);
  g.fillStyle = hex(a.hot); font(g, h * 0.07); g.fillText(a.sub, 10, h * 0.255);
  g.fillRect(0, h * 0.89, w, h * 0.12);
  g.fillStyle = '#0a0b0d'; font(g, h * 0.075); g.fillText(a.spec, 10, h * 0.97);
};
const spine = (kind: Product): Draw => (g, w, h) => {
  const a = ART[kind];
  g.fillStyle = hex(a.dark); g.fillRect(-1, -1, w + 2, h + 2);
  g.fillStyle = hex(a.hot); g.fillRect(0, h * 0.89, w, h * 0.12);
  g.save(); g.translate(w * 0.56, h * 0.84); g.rotate(-Math.PI / 2); g.fillStyle = '#fff'; font(g, w * 0.36, '900'); g.textAlign = 'left'; g.fillText(a.name, 0, 0, h * 0.72); g.fillStyle = hex(a.hot); font(g, w * 0.15); g.fillText(a.sub, 0, w * 0.24, h * 0.7); g.restore();
};

/** Retail box: printed front and spines, closed lid with tuck flap and seal. (x, y, z) = bottom center, front = +z before `ry`. */
export function carton(b: Builder, p: PrintSheet, kind: Product, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): void {
  const a = ART[kind];
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  const at = (lx: number, lz: number): [number, number] => [x + lx * c + lz * s, z - lx * s + lz * c];
  b.box(w, h - 0.002, d, swatch(a.dark, 0.5), x, y + h / 2, z, 0.0018, 0, ry);
  // lid: overlapping flap with a finger notch and a clear seal
  const [fx, fz] = at(0, 0.002);
  b.box(w - 0.004, 0.0012, d - 0.006, swatch(a.dark, 0.42), fx, y + h - 0.0002, fz, 0, 0, ry);
  const [nx, nz] = at(0, d / 2 - 0.012);
  b.box(0.026, 0.0016, 0.016, swatch(a.hot, 0.4), nx, y + h, nz, 0, 0, ry);
  const e = 0.0007;
  p.face(`art-${kind}`, 200, 160, front(kind), w - 0.003, h - 0.004, ...lift(at(0, d / 2 + e), y + h / 2), { ry });
  p.face(`spine-${kind}`, 64, 160, spine(kind), d - 0.003, h - 0.004, ...lift(at(w / 2 + e, 0), y + h / 2), { ry: ry + Math.PI / 2 });
  p.face(`spine-${kind}`, 64, 160, spine(kind), d - 0.003, h - 0.004, ...lift(at(-w / 2 - e, 0), y + h / 2), { ry: ry - Math.PI / 2 });
}
const lift = ([x, z]: [number, number], y: number): [number, number, number] => [x, y, z];
