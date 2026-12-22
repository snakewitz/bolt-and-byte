import * as THREE from 'three';
import type { StorageDef } from '../../sim/parts/types';
import { Builder, swatch } from './atlas';
import { canvasMat } from './kit';
import { indexed, sheet } from './sheet';

/**
 * Drives, native pose lying flat: x = length, z = width. The SATA sockets sit on the -z edge near +x, where the plugs dock
 * (see portsFor); M.2 sticks have their contacts at -x and the screw notch at +x.
 */
interface Brand {
  bg: string;
  fg: string;
  accent: string;
}
const BRAND: Record<string, Brand> = {
  WD: { bg: '#1f5fae', fg: '#ffffff', accent: '#f2f4f8' },
  Seagate: { bg: '#2f7d3b', fg: '#ffffff', accent: '#b9e07a' },
  Toshiba: { bg: '#c3202b', fg: '#ffffff', accent: '#f4d0d2' },
  Crucial: { bg: '#1c4f86', fg: '#ffffff', accent: '#7fc4f0' },
  Samsung: { bg: '#17181b', fg: '#ffffff', accent: '#e8632b' },
  Kingston: { bg: '#b01e28', fg: '#ffffff', accent: '#ffffff' },
};
const look = (d: StorageDef): Brand => (d.model.includes('Black') || d.model.includes('FireCuda') ? { bg: '#141518', fg: '#ffffff', accent: '#e08a2c' } : (BRAND[d.brand] ?? { bg: '#23262b', fg: '#ffffff', accent: '#c9ced6' }));
const cap = (gb: number): string => (gb >= 1000 ? `${gb / 1000} TB` : `${gb} GB`);

/** Printed sticker facing up. */
function sticker(g: THREE.Group, w: number, d: number, x: number, y: number, z: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void): void {
  const pw = 768;
  const ph = Math.round((pw * d) / w);
  const m = canvasMat(pw, ph, (c) => {
    c.textBaseline = 'middle';
    draw(c, pw, ph);
  }, 0.42, 0.05);
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m);
  p.position.set(x, y, z);
  p.receiveShadow = true;
  g.add(p);
}
const barcode = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, seed: number): void => {
  c.fillStyle = '#111';
  let s = seed * 7919 + 13;
  for (let i = x; i < x + w; ) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const b = 2 + (s % 4);
    if (s & 64) c.fillRect(i, y, b, h);
    i += b;
  }
};

/** SATA data + power blades in an L-keyed housing that ends flush with the plug's contact plane (6 mm outside the shell). */
function sata(b: Builder, y: number, zEdge: number, w: number): void {
  const black = swatch(0x101114, 0.6);
  const gold = swatch(0xe0b04a, 0.3, 0.9);
  for (const [x, len, pins] of [[w / 2 - 0.04, 0.0208, 15], [w / 2 - 0.012, 0.0112, 7]] as const) {
    b.box(len + 0.004, 0.0064, 0.0045, black, x, y, zEdge - 0.0018, 0.0006);
    b.box(len, 0.0014, 0.0052, black, x, y - 0.0006, zEdge - 0.0032, 0);
    b.box(0.0012, 0.0036, 0.0052, black, x + len / 2, y + 0.0008, zEdge - 0.0032, 0);
    for (let i = 0; i < pins; i++) b.box(0.0007, 0.0002, 0.0042, gold, x + ((i + 0.5) / pins - 0.5) * (len - 0.002), y + 0.0002, zEdge - 0.0036, 0);
  }
}

export function buildStorage(d: StorageDef): THREE.Group {
  return d.kind === 'hdd35' ? hdd(d) : d.kind === 'ssd25' ? ssd(d) : stick(d);
}

function hdd(d: StorageDef): THREE.Group {
  const g = new THREE.Group();
  const [w, h, dd] = d.size;
  const b = new Builder();
  const cast = swatch(0x2b2e33, 0.55, 0.5);
  const lid = swatch(0xc2c7ce, 0.3, 0.9);
  const y1 = h / 2;
  const y0 = -h / 2;
  // cast aluminium tub with a milled step, steel cover with the platter bulge and the pivot cap
  b.box(w, h - 0.0065, dd, cast, 0, 0.0006, 0, 0.002);
  b.box(w - 0.004, 0.003, dd - 0.004, cast, 0, y1 - 0.0042, 0, 0.001);
  sheet(b, lid, 'y+', y1 - 0.0014, [-w / 2 + 0.0024, -dd / 2 + 0.0024, w / 2 - 0.0024, dd / 2 - 0.0024], [], 0.0014, 0.006);
  b.cyl(0.0468, 0.0482, 0.0012, lid, -0.022, y1 - 0.0009, 0, 'y', 56);
  b.cyl(0.0125, 0.0135, 0.0011, lid, 0.05, y1 - 0.0009, 0.028, 'y', 32);
  b.cyl(0.0035, 0.0035, 0.0004, swatch(0x8b9199, 0.4, 0.8), 0.05, y1 - 0.0002, 0.028, 'y', 18);
  // cover rivets around the rim, breather hole
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0.12, -1], [0.12, 1]] as const) {
    b.cyl(0.0031, 0.0034, 0.001, swatch(0x9aa0a8, 0.35, 0.9), x * (w / 2 - 0.0075), y1 - 0.001, z * (dd / 2 - 0.0072), 'y', 20);
    b.add(new THREE.CircleGeometry(0.0015, 6), swatch(0x1a1c20, 0.7), x * (w / 2 - 0.0075), y1 - 0.00046, z * (dd / 2 - 0.0072), -Math.PI / 2);
  }
  b.cyl(0.0012, 0.0012, 0.0003, swatch(0x111215, 0.9), 0.058, y1 - 0.0013, -0.012, 'y', 10);
  // mounting holes in the sides
  for (const s of [-1, 1]) for (const x of [-0.045, 0, 0.055]) b.cyl(0.0017, 0.0017, 0.0003, swatch(0x060708, 0.9), x, y0 + 0.0066, s * (dd / 2 + 0.0001), 'z', 12);
  // circuit board under the drive with controller, cache and motor contacts
  b.box(w * 0.66, 0.0012, dd - 0.014, swatch(0x1c5c3a, 0.5), 0.02, y0 + 0.0028, 0, 0.0002);
  for (const [x, z, a, c] of [[0.03, 0.01, 0.014, 0.014], [0.005, -0.015, 0.01, 0.006], [0.048, 0.028, 0.008, 0.008], [-0.008, 0.02, 0.006, 0.009]] as const) b.box(a, 0.0014, c, swatch(0x121316, 0.45), x, y0 + 0.0016, z, 0.0002);
  b.cyl(0.015, 0.015, 0.0012, lid, -0.022, y0 + 0.0028, 0, 'y', 36);
  sata(b, y0 + 0.0085, -dd / 2, w);
  g.add(b.build(true));
  const l = look(d);
  sticker(g, 0.074, 0.062, -0.022, y1 + 0.0002, 0, (c, W, H) => {
    c.fillStyle = '#eef0f3';
    c.fillRect(0, 0, W, H);
    c.fillStyle = l.bg;
    c.fillRect(0, 0, W, H * 0.34);
    c.fillStyle = l.fg;
    c.font = 'bold 118px system-ui, sans-serif';
    c.fillText(d.brand, 32, H * 0.175, W * 0.56);
    c.textAlign = 'right';
    c.font = 'bold 84px system-ui, sans-serif';
    c.fillText(cap(d.gb), W - 30, H * 0.175);
    c.textAlign = 'left';
    c.fillStyle = '#16181c';
    c.font = 'bold 52px system-ui, sans-serif';
    c.fillText(d.model, 32, H * 0.43, W - 64);
    c.font = '30px system-ui, sans-serif';
    ['3.5" SATA HARD DISK DRIVE  6 Gb/s', `${d.rpm ?? 5400} RPM   +5V 0.55A   +12V 0.65A`, 'Do not cover the breather hole.'].forEach((t, i) => c.fillText(t, 32, H * (0.53 + i * 0.07), W - 64));
    barcode(c, 32, H * 0.75, W * 0.5, H * 0.13, d.gb);
    barcode(c, W * 0.62, H * 0.75, W * 0.3, H * 0.13, d.gb + 5);
    c.fillStyle = '#16181c';
    c.font = '26px monospace';
    c.fillText(`S/N ${d.brand.slice(0, 2).toUpperCase()}8K41C7R`, 32, H * 0.93);
  });
  return g;
}

function ssd(d: StorageDef): THREE.Group {
  const g = new THREE.Group();
  const [w, h, dd] = d.size;
  const b = new Builder();
  const metal = d.brand === 'Samsung' || d.brand === 'Kingston';
  const shell = swatch(metal ? 0x24262b : 0x9ea4ac, 0.42, 0.6);
  b.box(w, h * 0.62, dd, shell, 0, h * 0.19, 0, 0.0014).box(w, h * 0.34, dd, shell, 0, -h * 0.33, 0, 0.0011); // two shells with a seam
  b.box(w - 0.002, h * 0.5, dd - 0.002, swatch(0x0c0d10, 0.8), 0, -h * 0.1, 0, 0);
  for (const s of [-1, 1]) for (const x of [-0.0345, 0.0385]) {
    b.cyl(0.0016, 0.0016, 0.0003, swatch(0x060708, 0.9), x, -h * 0.33, s * (dd / 2 + 0.0001), 'z', 12);
    b.cyl(0.0018, 0.0018, 0.0003, swatch(0x060708, 0.9), x, -h / 2 - 0.0001, s * (dd / 2 - 0.004), 'y', 12);
  }
  sata(b, -h * 0.02, -dd / 2, w);
  g.add(b.build(true));
  const l = look(d);
  sticker(g, w - 0.012, dd - 0.01, 0, h / 2 + 0.0002, 0, (c, W, H) => {
    c.fillStyle = l.bg;
    c.fillRect(0, 0, W, H);
    c.fillStyle = l.accent;
    if (d.brand === 'Samsung') c.fillRect(W * 0.8, H * 0.62, W * 0.13, W * 0.13);
    else {
      c.beginPath();
      c.moveTo(W, H * 0.35);
      c.lineTo(W, H);
      c.lineTo(W * 0.55, H);
      c.fill();
    }
    c.fillStyle = l.fg;
    c.font = 'bold 104px system-ui, sans-serif';
    c.fillText(d.brand, 44, H * 0.2, W * 0.8);
    c.font = '56px system-ui, sans-serif';
    c.fillText(d.model.replace(/\s*\d+ ?[GT]B.*$/, ''), 44, H * 0.4, W * 0.7);
    c.font = 'bold 76px system-ui, sans-serif';
    c.fillText(cap(d.gb), 44, H * 0.66);
    c.font = '32px system-ui, sans-serif';
    c.fillText('2.5" SOLID STATE DRIVE  SATA 6 Gb/s', 44, H * 0.87, W * 0.55);
  });
  return g;
}

function stick(d: StorageDef): THREE.Group {
  const g = new THREE.Group();
  const [w, h, dd] = d.size;
  const b = new Builder();
  const y0 = -h / 2;
  const sataKey = d.kind === 'm2-sata';
  const pcb = swatch(d.brand === 'WD' && !d.model.includes('Black') ? 0x14478a : d.brand === 'Crucial' ? 0x17324f : 0x14161a, 0.45, 0.1);
  // board outline with key notches at the contacts and the half-round screw notch
  const s = new THREE.Shape();
  const [x0, x1, z1] = [-w / 2, w / 2, dd / 2];
  const notch = (z: number): void => {
    s.lineTo(x0, z - 0.0008);
    s.lineTo(x0 + 0.0036, z - 0.0008);
    s.lineTo(x0 + 0.0036, z + 0.0008);
    s.lineTo(x0, z + 0.0008);
  };
  s.moveTo(x1, z1);
  s.lineTo(x1, 0.0028);
  s.absarc(x1, 0, 0.0028, Math.PI / 2, Math.PI * 1.5, false);
  s.lineTo(x1, -z1);
  s.lineTo(x0 + 0.004, -z1);
  s.lineTo(x0 + 0.004, -z1 + 0.001);
  s.lineTo(x0, -z1 + 0.001);
  if (sataKey) notch(-0.0062);
  notch(0.0062);
  s.lineTo(x0, z1 - 0.001);
  s.lineTo(x0 + 0.004, z1 - 0.001);
  s.lineTo(x0 + 0.004, z1);
  b.add(indexed(new THREE.ExtrudeGeometry(s, { depth: 0.0008, bevelEnabled: false, curveSegments: 10 })), pcb, 0, y0 + 0.0008, 0, Math.PI / 2);
  const top = y0 + 0.0008;
  const gold = swatch(0xe0b04a, 0.3, 0.9);
  for (let i = 0; i < 33; i++) {
    const z = (i - 16) * 0.0006;
    if (Math.abs(z - 0.0062) < 0.0011 || (sataKey && Math.abs(z + 0.0062) < 0.0011)) continue;
    b.box(0.0028, 0.00012, 0.00038, gold, x0 + 0.0016, top, z, 0);
  }
  b.add(new THREE.RingGeometry(0.0029, 0.004, 20, 1, Math.PI / 2, Math.PI), gold, x1 - 0.00005, top + 0.0001, 0, -Math.PI / 2);
  // controller, DRAM and two NAND packages, small passives
  const chip = swatch(0x1b1d21, 0.4);
  b.box(0.0115, 0.0011, 0.0115, swatch(0xa9afb8, 0.35, 0.85), x0 + 0.0135, top + 0.00055, 0, 0.0002);
  b.box(0.0075, 0.001, 0.0105, chip, x0 + 0.0255, top + 0.0005, 0.003, 0.0002);
  for (const x of [0.0085, 0.0245]) b.box(0.0135, 0.0013, 0.018, chip, x - 0.001, top + 0.00065, 0, 0.0002);
  for (let i = 0; i < 14; i++) b.box(0.0013, 0.0006, 0.0007, swatch(i % 3 ? 0xb99a6a : 0x3a3d43, 0.5), x0 + 0.0072 + (i % 7) * 0.0032, top + 0.0003, i < 7 ? -0.0088 : 0.0095, 0);
  g.add(b.build(true));
  const l = look(d);
  sticker(g, 0.0405, 0.0195, 0.0152, top + 0.00142, 0, (c, W, H) => {
    c.fillStyle = l.bg;
    c.fillRect(0, 0, W, H);
    c.fillStyle = l.accent;
    c.fillRect(0, H * 0.9, W, H * 0.1);
    c.fillStyle = l.fg;
    c.font = 'bold 100px system-ui, sans-serif';
    c.fillText(d.brand, 28, H * 0.2, W * 0.62);
    c.font = '54px system-ui, sans-serif';
    c.fillText(d.model.replace(/\s*\d+ ?[GT]B.*$/, ''), 28, H * 0.47, W * 0.66);
    c.font = 'bold 46px system-ui, sans-serif';
    c.fillText(sataKey ? 'M.2 SATA SSD' : 'NVMe M.2 SSD', 28, H * 0.72);
    c.textAlign = 'right';
    c.font = 'bold 74px system-ui, sans-serif';
    c.fillText(cap(d.gb), W - 24, H * 0.3);
    c.textAlign = 'left';
    c.fillStyle = '#ffffff';
    c.fillRect(W * 0.7, H * 0.55, W * 0.27, H * 0.27);
    barcode(c, W * 0.715, H * 0.58, W * 0.24, H * 0.21, d.gb);
  });
  return g;
}
