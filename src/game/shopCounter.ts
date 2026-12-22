import * as THREE from 'three';
import { softBox } from './geo';
import { Builder, swatch } from './models/atlas';
import type { ShopKit } from './shopKit';
import { glow } from './shopKit';
import { carton } from './shopProducts';
import { ROOM } from './shopRoom';
import { font, lathe, type ShopPens } from './shopShapes';
import { plastic } from './surfaces';

/** Service counter: oak slat front with the shop sign, stone-look top, open shelves on the staff side, checkout. */
const Z = ROOM.counterZ;
const LEN = 5.2;
const X0 = ROOM.minX;
const X1 = X0 + LEN;
const CX = X0 + LEN / 2;
const TOP = 1.01;

function checkout(kit: ShopKit, p: ShopPens): void {
  const { b, prints } = p;
  const dark = swatch(0x24272d, 0.42, 0.25);
  const black = swatch(0x0c0d10, 0.3);
  const steel = swatch(0xb4b9c1, 0.32, 0.9);
  const rubber = swatch(0x15161a, 0.9);
  // volumes that items must not be placed into
  kit.ghost(0.4, 0.03, 0.26, -3.3, 1.025, Z + 0.05, { block: true });
  kit.ghost(0.04, 0.14, 0.04, -3.3, 1.1, Z + 0.05, { block: true });
  kit.ghost(0.42, 0.27, 0.025, -3.3, 1.26, Z + 0.03, { block: true });
  kit.ghost(0.12, 0.03, 0.18, -2.75, 1.025, Z - 0.1, { block: true });
  kit.ghost(0.08, 0.1, 0.08, -3.85, 1.06, Z - 0.15, { block: true });
  kit.ghost(0.16, 0.15, 0.2, -2.97, 1.085, Z + 0.1, { block: true });
  // terminal: wide foot, folded neck, touch screen towards the staff (-z), small display towards the customer
  const x = -3.3;
  b.box(0.26, 0.016, 0.2, dark, x, TOP + 0.009, Z + 0.06, 0.005);
  b.box(0.1, 0.15, 0.03, dark, x, TOP + 0.085, Z + 0.075, 0.006, -0.16);
  b.box(0.42, 0.268, 0.026, dark, x, 1.258, Z + 0.032, 0.008);
  b.box(0.404, 0.252, 0.002, black, x, 1.258, Z + 0.0185, 0);
  b.cyl(0.0035, 0.0035, 0.002, swatch(0x2a4a5a, 0.1), x, 1.377, Z + 0.0178, 'z', 12);
  for (let i = 0; i < 12; i++) b.box(0.012, 0.003, 0.001, rubber, x - 0.09 + i * 0.0164, 1.33, Z + 0.0452, 0);
  b.box(0.15, 0.055, 0.02, dark, x, 1.21, Z + 0.054, 0.004);
  prints.face('pos', 256, 160, (g, w, h) => {
    g.fillStyle = '#eef1f4'; g.fillRect(0, 0, w, h); g.fillStyle = '#16202c'; g.fillRect(0, 0, w, 20);
    g.fillStyle = '#ffb347'; font(g, 12, '900'); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('BOLT & BYTE  CHECKOUT', 8, 11);
    const names = ['Diagnosis', 'Cleaning', 'Paste', 'Install', 'Data', 'Parts'];
    names.forEach((n, i) => { const [cx, cy] = [8 + (i % 3) * 50, 28 + Math.floor(i / 3) * 44]; g.fillStyle = ['#2f6bb0', '#2e7d4f', '#d9822b', '#6d4fc4', '#b3261e', '#4a5560'][i]!; g.beginPath(); g.roundRect(cx, cy, 46, 40, 4); g.fill(); g.fillStyle = '#fff'; font(g, 9); g.textAlign = 'center'; g.fillText(n, cx + 23, cy + 21); });
    g.fillStyle = '#fff'; g.fillRect(162, 26, 88, 92); g.fillStyle = '#333'; font(g, 9, 'normal'); g.textAlign = 'left'; ['Diagnosis   25', 'SSD 1 TB    79', 'Install     15'].forEach((t, i) => g.fillText(t, 168, 38 + i * 14)); g.fillStyle = '#16181c'; font(g, 14, '900'); g.fillText('$ 119', 200, 106);
    g.fillStyle = '#2e7d4f'; g.fillRect(162, 124, 88, 28); g.fillStyle = '#fff'; font(g, 14); g.textAlign = 'center'; g.fillText('PAY', 206, 139); g.fillStyle = '#c9d0d7'; for (let i = 0; i < 3; i++) g.fillRect(8 + i * 50, 124, 46, 28);
  }, 0.388, 0.2425, x, 1.255, Z + 0.0172, { ry: Math.PI, lit: true });
  prints.face('pos-back', 128, 44, (g, w, h) => { g.fillStyle = '#06141b'; g.fillRect(0, 0, w, h); g.fillStyle = '#7fe3ff'; font(g, 15); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('WELCOME!', w / 2, h / 2 + 1); }, 0.128, 0.042, x, 1.21, Z + 0.0646, { lit: true });
  // receipt printer with paper sticking out
  const rx = -2.97;
  const rz = Z + 0.1;
  b.box(0.145, 0.105, 0.185, dark, rx, TOP + 0.056, rz, 0.012);
  b.box(0.135, 0.03, 0.1, swatch(0x34373e, 0.4), rx, TOP + 0.113, rz + 0.035, 0.01);
  b.box(0.09, 0.003, 0.006, steel, rx, TOP + 0.1105, rz - 0.022, 0);
  b.box(0.08, 0.075, 0.0006, swatch(0xfbfaf6, 0.8), rx, TOP + 0.143, rz - 0.028, 0, -0.18);
  for (const [i, c] of [0x35c04a, 0xd9822b].entries()) b.cyl(0.003, 0.003, 0.002, swatch(c, 0.2), rx + 0.045 + i * 0.011, TOP + 0.06, rz - 0.0925, 'z', 10);
  prints.face('receipt', 64, 60, (g, w, h) => { g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h); g.fillStyle = '#333'; font(g, 9); g.textAlign = 'center'; g.fillText('BOLT & BYTE', w / 2, 11); for (let i = 0; i < 5; i++) { g.fillRect(6, 19 + i * 8, 30 - (i % 2) * 8, 2.4); g.fillRect(48, 19 + i * 8, 10, 2.4); } }, 0.078, 0.073, rx, TOP + 0.1432, rz - 0.0288, { rx: 0.18, ry: Math.PI });
  // card reader with keypad on its rubber foot
  const kx = -2.75;
  const kz = Z - 0.1;
  b.box(0.08, 0.02, 0.165, dark, kx, TOP + 0.015, kz, 0.008, -0.05);
  b.box(0.082, 0.006, 0.12, rubber, kx, TOP + 0.003, kz, 0.002);
  prints.face('card-lcd', 72, 40, (g, w, h) => { g.fillStyle = '#0b2a1a'; g.fillRect(0, 0, w, h); g.fillStyle = '#8dffb5'; font(g, 13); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TAP CARD', w / 2, h / 2 + 1); }, 0.06, 0.034, kx, TOP + 0.0288, kz + 0.047, { rx: -Math.PI / 2 - 0.05, ry: Math.PI, lit: true });
  for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) b.box(0.0145, 0.004, 0.0105, r === 3 ? swatch([0xc4231a, 0xe0a81c, 0x2e9d4f][c]!, 0.45) : swatch(0xdfe2e5, 0.5), kx + (1 - c) * 0.0195, TOP + 0.0245 - r * 0.0008, kz + 0.014 - r * 0.0165, 0.0015);
  b.box(0.05, 0.0025, 0.008, black, kx, TOP + 0.014, kz - 0.0805, 0);
  b.tube([[kx, TOP + 0.012, kz + 0.082], [kx + 0.01, TOP + 0.005, kz + 0.12], [kx - 0.04, TOP + 0.004, kz + 0.2], [-2.9, TOP + 0.004, kz + 0.33], [-3.05, TOP + 0.004, kz + 0.33], [-3.2, TOP + 0.008, kz + 0.24]], 0.0022, rubber, 40, 6);
  // reception bell
  const bx = -0.4;
  const bz = Z + 0.2;
  const brass = swatch(0xd0a62c, 0.2, 0.95);
  b.add(lathe([[0, 0], [0.043, 0], [0.045, 0.004], [0.04, 0.009], [0.012, 0.01], [0, 0.01]], 36), swatch(0x2a1a12, 0.4), bx, TOP, bz);
  b.add(lathe([[0.037, 0.012], [0.038, 0.014], [0.036, 0.024], [0.029, 0.036], [0.016, 0.043], [0, 0.045]], 40), brass, bx, TOP, bz);
  b.cyl(0.0025, 0.0025, 0.016, steel, bx, TOP + 0.05, bz, 'y', 12);
  b.cyl(0.0065, 0.0065, 0.004, brass, bx, TOP + 0.059, bz, 'y', 20);
  // pen cup
  const [cx, cz] = [-3.85, Z - 0.15];
  b.add(lathe([[0, 0.004], [0.032, 0.004], [0.034, 0.095], [0.0365, 0.095], [0.0345, 0], [0, 0]].reverse() as [number, number][], 30), swatch(0x3b4a8c, 0.4), cx, TOP, cz);
  ([[0x1f5fc4, 0.12, 0], [0xb3261e, 0.18, 2.1], [0x17181b, 0.15, 4.0], [0xf2c230, 0.2, 5.2]] as const).forEach(([c, tilt, a]) => {
    const pen = new Builder().cyl(0.0042, 0.0042, 0.125, swatch(c, 0.4), 0, 0.068, 0, 'y', 10).cyl(0.0044, 0.0044, 0.02, steel, 0, 0.1, 0, 'y', 10).cyl(0.0042, 0.002, 0.006, swatch(c, 0.4), 0, 0.1335, 0, 'y', 10);
    b.merge(pen, cx, TOP + 0.006, cz, tilt, a);
  });
}

export function buildCounter(kit: ShopKit, p: ShopPens): THREE.Group {
  const g = new THREE.Group();
  kit.group.add(g);
  kit.ghost(LEN, 0.95, 0.7, CX, 0.475, Z, { collide: true, parent: g });
  kit.ghost(LEN + 0.1, 0.06, 0.8, CX, 0.98, Z, { collide: true, surface: 'counter', parent: g });
  const hit = (m: THREE.Mesh): void => {
    m.castShadow = m.receiveShadow = true;
    m.raycast = () => undefined;
    g.add(m);
  };
  // top: two bonded slabs with a shadow gap
  const stone = plastic(0xe6e2d9, 0.32).clone();
  hit(new THREE.Mesh(softBox(LEN + 0.046, 0.04, 0.796, { r: 0.007, tile: 0.05 }).translate(CX + 0.023, TOP - 0.02, Z), stone));
  // oak: vertical slats on the customer side and the free end, end panel
  const b = new Builder();
  const oak = [swatch(0xa06c3c, 0.5), swatch(0x966435, 0.5), swatch(0xab7644, 0.5)];
  const deep = swatch(0x201a16, 0.8);
  const frame = swatch(0x2b3037, 0.5, 0.35);
  const metal = swatch(0xb4b9c1, 0.35, 0.9);
  b.box(LEN, 0.84, 0.02, deep, CX, 0.535, Z + 0.322, 0);
  b.box(0.02, 0.84, 0.66, deep, X1 - 0.028, 0.535, Z, 0);
  const n = Math.round(LEN / 0.052);
  for (let i = 0; i < n; i++) {
    const x = X0 + 0.026 + i * (LEN / n);
    // slats stop above and below the sign board
    for (const [y0, y1] of Math.abs(x + 1.5) < 1.19 ? [[0.145, 0.33], [0.79, 0.945]] as const : [[0.145, 0.945]] as const) b.box(0.036, y1 - y0, 0.022, oak[(i * 7) % 3]!, x, (y0 + y1) / 2, Z + 0.34, 0.003);
  }
  for (let i = 0; i < 12; i++) b.box(0.022, 0.8, 0.036, oak[(i * 5) % 3]!, X1 - 0.012, 0.545, Z - 0.29 + i * 0.0527, 0.003);
  b.box(LEN, 0.018, 0.03, metal, CX, 0.14, Z + 0.338, 0.002);
  b.box(LEN, 0.018, 0.03, metal, CX, 0.953, Z + 0.338, 0.002);
  b.box(LEN - 0.02, 0.13, 0.6, deep, CX, 0.065, Z - 0.02, 0); // recessed plinth
  // staff side: open steel-framed shelves in five bays
  b.box(LEN - 0.03, 0.02, 0.62, frame, CX, 0.14, Z - 0.02, 0.002);
  b.box(LEN - 0.03, 0.02, 0.55, frame, CX, 0.54, Z + 0.01, 0.002);
  b.box(LEN - 0.03, 0.03, 0.02, frame, CX, 0.945, Z - 0.33, 0.002);
  for (let i = 0; i <= 5; i++) b.box(0.022, 0.82, 0.64, frame, X0 + 0.02 + i * ((LEN - 0.06) / 5), 0.55, Z - 0.02, 0.002);
  hit(b.build(true));
  // sign board on the slats
  const s = p.b;
  s.box(2.44, 0.5, 0.04, swatch(0x1d1713, 0.5), -1.5, 0.56, Z + 0.353, 0.005);
  p.prints.face('service', 512, 100, (c, w, h) => {
    c.fillStyle = '#1d1713'; c.fillRect(0, 0, w, h); c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillStyle = '#ffb347'; font(c, 48, '900'); c.fillText('SERVICE & REPAIR', w / 2, 40); c.fillStyle = '#d5dde2'; font(c, 20); c.fillText('drop off your PC here', w / 2, 78);
  }, 2.36, 0.46, -1.5, 0.56, Z + 0.3748);
  // light line under the overhanging top
  kit.box(LEN, 0.008, 0.012, CX, 0.9662, Z + 0.372, glow(0xffc27a, 1.5), { cast: false, occlude: false });

  // what lies in the staff shelves: binders, parcels, bags
  const bay = (i: number): number => X0 + 0.02 + (i + 0.5) * ((LEN - 0.06) / 5);
  const binder = (x: number, y: number, c: number, key: string): void => {
    s.box(0.07, 0.32, 0.28, swatch(c, 0.5), x, y + 0.16, Z - 0.14, 0.003);
    s.cyl(0.011, 0.011, 0.002, metal, x, y + 0.055, Z - 0.2808, 'z', 18);
    s.cyl(0.0075, 0.0075, 0.003, swatch(0x0a0b0d, 0.8), x, y + 0.055, Z - 0.2808, 'z', 16);
    p.prints.face(`binder-${key}`, 36, 88, (c2, w, h) => { c2.fillStyle = '#f7f5ee'; c2.fillRect(0, 0, w, h); c2.save(); c2.translate(w / 2, h / 2); c2.rotate(-Math.PI / 2); c2.fillStyle = '#16181c'; font(c2, 17); c2.textAlign = 'center'; c2.textBaseline = 'middle'; c2.fillText(key, 0, 1); c2.restore(); }, 0.05, 0.125, x, y + 0.2, Z - 0.2812, { ry: Math.PI });
  };
  ['ORDERS', 'BILLS', 'TAX', 'STOCK', 'TICKETS'].forEach((t, i) => binder(bay(0) - 0.32 + i * 0.076, 0.55, [0x2f6bb0, 0xb3261e, 0x2e7d4f, 0x2f6bb0, 0xd9822b][i]!, t));
  ['MANUALS', 'RMA', 'LEASE'].forEach((t, i) => binder(bay(3) + 0.12 + i * 0.076, 0.55, [0x24272d, 0xd9822b, 0x24272d][i]!, t));
  carton(s, p.prints, 'ssd', 0.24, 0.16, 0.2, bay(1) - 0.2, 0.55, Z - 0.16, Math.PI);
  carton(s, p.prints, 'ram', 0.26, 0.2, 0.2, bay(1) + 0.16, 0.55, Z - 0.16, Math.PI);
  carton(s, p.prints, 'board', 0.46, 0.17, 0.22, bay(2), 0.55, Z - 0.16, Math.PI);
  carton(s, p.prints, 'board', 0.46, 0.17, 0.22, bay(2), 0.721, Z - 0.16, Math.PI);
  carton(s, p.prints, 'gpu', 0.38, 0.24, 0.26, bay(4), 0.55, Z - 0.16, Math.PI);
  const kraft = swatch(0xb98f5e, 0.9);
  const tape = swatch(0xd8c08c, 0.4);
  ([[0, 0.42, 0.26], [1, 0.36, 0.3], [2, 0.5, 0.22], [4, 0.4, 0.28]] as const).forEach(([i, w, h]) => {
    s.box(w, h, 0.34, kraft, bay(i), 0.151 + h / 2, Z - 0.12, 0.003);
    s.box(0.05, h + 0.0012, 0.3412, tape, bay(i), 0.151 + h / 2, Z - 0.12, 0);
    p.prints.face('ship', 96, 64, (c, pw, ph) => { c.fillStyle = '#fff'; c.fillRect(0, 0, pw, ph); c.fillStyle = '#16181c'; font(c, 11, '900'); c.textAlign = 'left'; c.fillText('PARTPORT', 5, 14); c.fillRect(5, 19, 50, 3); c.fillRect(5, 26, 38, 3); c.fillRect(5, 33, 44, 3); for (let k = 0; k < 28; k++) c.fillRect(5 + k * 3.1, 42, (k * 7) % 3 ? 1.6 : 0.9, 17); }, 0.12, 0.08, bay(i) + w / 2 - 0.075, 0.151 + h * 0.6, Z - 0.2908, { ry: Math.PI });
  });
  // roll of bubble wrap standing on end
  s.add(lathe([[0.02, 0], [0.12, 0], [0.12, 0.36], [0.02, 0.36], [0.02, 0]], 36), swatch(0xdbe7ec, 0.25), bay(3), 0.151, Z - 0.15);
  for (let i = 0; i < 9; i++) s.add(new THREE.TorusGeometry(0.1195, 0.0035, 5, 40), swatch(0xeaf3f6, 0.2), bay(3), 0.171 + i * 0.04, Z - 0.15, Math.PI / 2);
  checkout(kit, p);
  return g;
}
