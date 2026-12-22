import * as THREE from 'three';
import { softBox } from './geo';
import { Builder, swatch } from './models/atlas';
import { buildKeyboard } from './models/keyboard';
import { buildMonitor, SCREEN_Y, SCREEN_Z } from './models/monitor';
import { buildDeskPad, buildMouse } from './models/mouse';
import { buildTower } from './models/towerItem';
import { fill, tag } from './shopBins';
import type { ShopKit } from './shopKit';
import { ROOM } from './shopRoom';
import { extrude, font, geoOf, lathe, rng, type Pt, type ShopPens } from './shopShapes';
import { cableCoil, fanFrameParts, heatsink, steelDrawer } from './shopSmallParts';
import { wood } from './surfaces';

/** Left wall and loose furniture. Models are built facing +z and then turned towards the room (+x). */
const TURN = Math.PI / 2;
const chrome = () => swatch(0xd5d9de, 0.18, 0.95);
const rubber = () => swatch(0x15161a, 0.9);

function castor(b: Builder, x: number, y: number, z: number, r = 0.022): void {
  b.cyl(r, r, 0.016, rubber(), x, y + r, z, 'x', 20);
  b.cyl(r * 0.55, r * 0.55, 0.018, swatch(0x9aa0a8, 0.4, 0.5), x, y + r, z, 'x', 14);
  for (const s of [-1, 1]) b.box(0.002, r * 1.5, 0.018, chrome(), x + s * 0.011, y + r * 1.4, z, 0);
  b.box(0.036, 0.004, 0.036, chrome(), x, y + r * 2.15, z, 0);
}

/** White plastic drawer tower on wheels, 0.9 x 1.3 x 0.5 m; clear fronts, contents visible. */
function drawerTower(p: ShopPens, kit: ShopKit, clear: THREE.Material, wx: number, wz: number): void {
  const b = new Builder();
  const shell = swatch(0xe4e6e6, 0.5);
  const inside = swatch(0xaeb4b8, 0.7);
  const W = 0.9;
  const D = 0.5;
  const y0 = 0.055;
  const H = 1.245;
  for (const x of [-0.4, 0.4]) for (const z of [-0.2, 0.2]) castor(b, x, 0, z);
  b.box(W, 0.03, D, shell, 0, y0 + 0.015, 0, 0.005);
  b.box(W, 0.03, D, shell, 0, y0 + H - 0.015, 0, 0.008);
  for (const x of [-1, 1]) b.box(0.018, H - 0.04, D - 0.006, shell, x * (W / 2 - 0.009), y0 + H / 2, 0, 0.004);
  b.box(0.018, H - 0.04, D - 0.02, shell, 0, y0 + H / 2, -0.004, 0.003);
  b.box(W - 0.02, H - 0.04, 0.008, inside, 0, y0 + H / 2, -D / 2 + 0.008, 0);
  const rows = 6;
  const rh = (H - 0.06) / rows;
  const cw = (W - 0.054) / 2;
  const names = ['POWER CORDS', 'HDMI', 'LAN', '120 MM FANS', '80 MM FANS', 'HEAT SINKS', 'CASE FEET', 'SCREWS MIX', 'CABLE TIES', 'SATA', 'THERMAL PADS', 'BRACKETS'];
  names.forEach((name, i) => {
    const r = rows - 1 - Math.floor(i / 2);
    const cx = (i % 2 ? 1 : -1) * (cw / 2 + 0.009);
    const cy = y0 + 0.03 + r * rh;
    if (r) b.box(cw, 0.006, D - 0.03, shell, cx, cy, -0.004, 0);
    const zf = D / 2 - 0.006;
    const c = new Builder();
    if (i < 3) for (let k = 0; k < 6; k++) c.merge(cableCoil(0.075, 0.0036, [0x1b1b1f, 0x32353e, 0x2f6fb5][i]!), (k % 2 ? 0.1 : -0.1) + (k % 3) * 0.006, 0.02 + Math.floor(k / 2) * 0.034, 0.07 - (k % 2) * 0.03, 0, k * 1.3);
    else if (i < 5) for (let k = 0; k < 3; k++) c.merge(fanFrameParts(i === 3 ? 0.12 : 0.08, k % 2 ? 0x2c2f36 : 0x1b1c20), -0.13 + k * 0.13, i === 3 ? 0.06 : 0.04, 0.09, -0.12);
    else if (i === 5) for (let k = 0; k < 5; k++) c.merge(heatsink(0.05 + (k % 2) * 0.015, 0.04 + (k % 3) * 0.012, [0x2b2e35, 0xb4b9c1, 0xb06a35][k % 3]!), -0.15 + k * 0.075, 0, 0.1, 0, k * 0.4);
    else c.raw(geoOf(fill((['spacers', 'screws', 'ties', 'sata', 'pads', 'brackets'] as const)[i - 6]!, 0.17, 0.12, 0.055, 300 + i).build()).scale(2.1, 2, 1.5), 0, 0, 0.09);
    p.loose.merge(new Builder().merge(c, cx, cy + 0.008, 0), wx, 0, wz, 0, TURN);
    // drawer front: clear pane in a white frame with a grip lip
    const pane = softBox(cw - 0.012, rh - 0.014, 0.004, { r: 0.0015 }).rotateY(TURN).translate(wx + zf, cy + rh / 2, wz - cx);
    kit.add(pane, clear, false);
    for (const s of [-1, 1]) b.box(0.01, rh - 0.01, 0.008, shell, cx + s * (cw / 2 - 0.009), cy + rh / 2, zf + 0.003, 0.0015);
    for (const s of [-1, 1]) b.box(cw - 0.01, 0.01, 0.008, shell, cx, cy + rh / 2 + s * (rh / 2 - 0.01), zf + 0.003, 0.0015);
    b.add(extrude([[0, 0], [0.018, 0.006], [0.02, 0.012], [0.016, 0.012], [0, 0.007]], 0.12, { bevel: 0.0008 }), shell, cx, cy + rh - 0.03, zf + 0.006, 0, -Math.PI / 2);
    p.prints.face(`tower-${name}`, 144, 30, tag(name, '#2f6bb0'), 0.13, 0.027, wx + zf + 0.0032, cy + 0.036, wz - cx, { ry: TURN });
  });
  p.b.merge(b, wx, 0, wz, 0, TURN);
}

/** Red steel tool chest on castors, 0.7 x 0.89 x 0.6 m. */
function toolChest(): Builder {
  const b = new Builder();
  const red = swatch(0xa81e17, 0.28, 0.15);
  const deep = swatch(0x6e130e, 0.4, 0.15);
  const alu = swatch(0xc3c8ce, 0.3, 0.9);
  const W = 0.7;
  const D = 0.6;
  for (const x of [-0.29, 0.29]) for (const z of [-0.24, 0.24]) castor(b, x, 0, z, 0.034);
  b.box(W, 0.74, D - 0.02, red, 0, 0.46, -0.01, 0.008);
  b.box(W - 0.05, 0.71, 0.004, deep, 0, 0.46, D / 2 - 0.019, 0);
  const hs = [0.072, 0.072, 0.105, 0.145, 0.27];
  let y = 0.46 + 0.35;
  hs.forEach((h) => {
    y -= h;
    b.box(W - 0.062, h - 0.007, 0.02, red, 0, y + h / 2, D / 2 - 0.012, 0.003);
    // full-width rolled aluminium pull
    b.add(extrude([[0, 0], [0.004, 0.0005], [0.016, 0.004], [0.018, 0.012], [0.015, 0.013], [0.0135, 0.0075], [0, 0.0045]], W - 0.066, { bevel: 0 }), alu, 0, y + h - 0.0195, D / 2 - 0.0035, 0, -Math.PI / 2);
    b.box(0.052, 0.016, 0.0012, alu, 0.24, y + h * 0.36, D / 2 - 0.0016, 0);
    b.box(0.047, 0.012, 0.0016, swatch(0xf4f2ea, 0.7), 0.24, y + h * 0.36, D / 2 - 0.0014, 0);
    y -= 0.0075;
  });
  b.cyl(0.0085, 0.0085, 0.006, chrome(), 0.327, 0.8, D / 2 - 0.018, 'z', 20);
  b.box(0.0016, 0.009, 0.002, rubber(), 0.327, 0.8, D / 2 - 0.0145, 0);
  // top tray with ribbed rubber mat, push handle on the right side
  b.box(W + 0.03, 0.03, D + 0.03, red, 0, 0.848, 0, 0.008);
  for (const s of [-1, 1]) {
    b.box(W + 0.03, 0.022, 0.008, red, 0, 0.872, s * (D / 2 + 0.011), 0.003);
    b.box(0.008, 0.022, D + 0.03, red, s * (W / 2 + 0.011), 0.872, 0, 0.003);
    b.cyl(0.006, 0.006, 0.05, chrome(), W / 2 + 0.024, 0.78, s * 0.2, 'x', 14);
  }
  b.cyl(0.0105, 0.0105, 0.46, chrome(), W / 2 + 0.046, 0.78, 0, 'z', 20);
  b.box(W + 0.006, 0.004, D + 0.006, rubber(), 0, 0.865, 0, 0);
  for (let i = 0; i < 34; i++) b.box(W, 0.0018, 0.004, rubber(), 0, 0.8678, -D / 2 + 0.018 + i * 0.0171, 0);
  // open bit case and a cordless screwdriver
  const t = new Builder();
  t.box(0.2, 0.022, 0.12, swatch(0x24272d, 0.55), 0, 0.011, 0, 0.004);
  t.box(0.2, 0.012, 0.12, swatch(0x24272d, 0.55), 0, 0.068, -0.082, 0.004, 1.25);
  for (let r = 0; r < 4; r++) for (let c = 0; c < 12; c++) {
    t.cyl(0.0032, 0.0032, 0.012, swatch([0xd9822b, 0x2f6bb0, 0x2e7d4f, 0xb3261e][r]!, 0.4), -0.082 + c * 0.0149, 0.026, -0.04 + r * 0.026, 'y', 6);
    t.cyl(0.0021, 0.0014, 0.01, chrome(), -0.082 + c * 0.0149, 0.036, -0.04 + r * 0.026, 'y', 6);
  }
  b.merge(t, -0.16, 0.8688, -0.04, 0, 0.12);
  const d = new Builder(); // axis = x
  d.add(lathe([[0, -0.075], [0.017, -0.074], [0.0195, -0.066], [0.018, -0.02], [0.0205, 0.03], [0.018, 0.062], [0.011, 0.072], [0.0105, 0.086], [0, 0.086]], 24), swatch(0x2a6f86, 0.42), 0, 0, 0, 0, 0, -Math.PI / 2);
  d.add(lathe([[0.0186, -0.05], [0.0192, -0.046], [0.0186, -0.02], [0.0203, 0.02], [0.02, 0.024]], 24), rubber(), 0, 0, 0, 0, 0, -Math.PI / 2);
  d.cyl(0.0033, 0.0033, 0.036, chrome(), 0.102, 0, 0, 'x', 6);
  d.box(0.018, 0.003, 0.012, swatch(0xf2c230, 0.4), 0.038, 0.0195, 0, 0.001);
  b.merge(d, 0.19, 0.8895, 0.12, 0, 0.5);
  return b;
}

/** Desk of the shop computer. The group is the 'shop-computer' interactable; monitor and prints stand on it. */
export function buildDesk(kit: ShopKit, p: ShopPens): THREE.Group {
  const g = new THREE.Group();
  kit.group.add(g);
  const cx = ROOM.minX + 0.45;
  const TOP = 0.83;
  kit.ghost(0.8, 0.06, 1.2, cx, 0.8, 0, { collide: true, surface: 'desk', parent: g });
  kit.ghost(0.7, 0.76, 1.1, cx, 0.38, 0, { collide: true, parent: g });
  kit.ghost(0.04, 0.38, 0.62, ROOM.minX + 0.2, 1.1, 0, { block: true, parent: g });
  const top = new THREE.Mesh(softBox(0.796, 0.034, 1.196, { r: 0.004, tile: 0.7 }).translate(cx, TOP - 0.0174, 0), wood(0xb98a5a, 0.5).clone());
  const b = new Builder();
  const frame = swatch(0x2b3037, 0.5, 0.35);
  // steel frame: pedestal on the right, leg on the left, PC between them
  b.box(1.1, 0.04, 0.03, frame, 0, 0.772, 0.32, 0.003);
  b.box(1.1, 0.4, 0.012, frame, 0, 0.58, -0.3, 0.002);
  b.box(0.42, 0.72, 0.62, frame, 0.33, 0.43, 0, 0.004);
  b.box(0.38, 0.07, 0.56, rubber(), 0.33, 0.035, -0.01, 0.002);
  ([['INVOICES', 'paid / open'], ['WARRANTY', 'cards, receipts'], ['PAPER', 'printer, labels']] as const).forEach(([t, s], i) => steelDrawer(b, p.prints, 0.4, 0.228, 0.33, 0.674 - i * 0.236, 0.331, t, s, { x: cx, z: 0, ry: TURN }));
  for (const z of [-0.3, 0.3]) b.box(0.04, 0.75, 0.04, frame, -0.53, 0.395, z, 0.004);
  b.box(0.05, 0.02, 0.64, frame, -0.53, 0.01, 0, 0.004);
  const w = new Builder().merge(b, cx, 0, 0, 0, TURN);
  for (const m of [top, w.build(true)]) {
    m.castShadow = m.receiveShadow = true;
    m.raycast = () => undefined;
    g.add(m);
  }
  // on and under the desk (static)
  const s = new Builder();
  s.raw(geoOf(buildTower([0.2, 0.42, 0.42])), -0.3, 0.2105, 0.04);
  s.raw(geoOf(buildMonitor()), 0, TOP, -0.27);
  s.raw(geoOf(buildDeskPad(0.7, 0.24)), 0.06, TOP, 0.1);
  s.raw(geoOf(buildMouse()), 0.3, TOP + 0.002, 0.1);
  s.add(lathe([[0, 0.002], [0.036, 0], [0.039, 0.003], [0.041, 0.092], [0.038, 0.092], [0.0365, 0.006], [0, 0.006]], 32), swatch(0xe8e4da, 0.3), -0.47, TOP, -0.12);
  s.add(new THREE.TorusGeometry(0.026, 0.0058, 10, 24, Math.PI).scale(1, 1.1, 1), swatch(0xe8e4da, 0.3), -0.51, TOP + 0.047, -0.12, 0, 0, Math.PI / 2);
  s.cyl(0.0372, 0.0372, 0.002, swatch(0x2a1710, 0.15), -0.47, TOP + 0.078, -0.12, 'y', 28);
  p.b.merge(s, cx, 0, 0, 0, TURN);
  kit.ghost(0.24, 0.05, 0.7, cx + 0.1, TOP + 0.025, -0.06, { block: true });
  kit.ghost(0.1, 0.1, 0.12, cx - 0.12, TOP + 0.05, 0.48, { block: true });
  const kb = buildKeyboard();
  kit.add(kb.geometry.clone().rotateY(TURN).translate(cx + 0.09, TOP + 0.0018, 0.04), kb.material as THREE.Material);
  p.prints.face('desk-screen', 256, 144, (c, pw, ph) => {
    c.fillStyle = '#f3f5f7'; c.fillRect(0, 0, pw, ph); c.fillStyle = '#16202c'; c.fillRect(0, 0, pw, 22);
    c.fillStyle = '#ffb347'; font(c, 14, '900'); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('PartPort', 8, 12);
    c.fillStyle = '#2b3a4c'; c.beginPath(); c.roundRect(82, 5, 120, 13, 6); c.fill(); c.fillStyle = '#7f90a3'; font(c, 8, 'normal'); c.fillText('search parts ...', 90, 12);
    for (let i = 0; i < 6; i++) {
      const [x, y] = [10 + (i % 3) * 81, 30 + Math.floor(i / 3) * 56];
      c.fillStyle = '#fff'; c.fillRect(x, y, 74, 50); c.fillStyle = ['#23262d', '#2f6bb0', '#1c5a34', '#b3261e', '#3a3e46', '#6d4fc4'][i]!;
      if (i === 0) { c.fillRect(x + 8, y + 9, 46, 16); c.fillStyle = '#9aa0a8'; for (const k of [20, 42]) { c.beginPath(); c.arc(x + k, y + 17, 6, 0, 7); c.fill(); } } else if (i % 2) c.fillRect(x + 10, y + 11, 44, 10); else c.fillRect(x + 20, y + 5, 24, 22);
      c.fillStyle = '#555'; c.fillRect(x + 6, y + 31, 40, 3); c.fillStyle = '#2e7d4f'; font(c, 9); c.fillText(`$${[289, 24, 139, 79, 95, 49][i]}`, x + 6, y + 42); c.fillStyle = '#ff9f2e'; c.fillRect(x + 48, y + 37, 20, 8);
    }
  }, 0.5, 0.281, cx - 0.27 + SCREEN_Z + 0.0022, TOP + SCREEN_Y, 0, { ry: TURN, lit: true });
  return g;
}

function stool(b: Builder, x: number, z: number): void {
  const vinyl = swatch(0x1f4a38, 0.55);
  b.add(lathe([[0, 0.468], [0.15, 0.468], [0.166, 0.474], [0.172, 0.49], [0.17, 0.508], [0.155, 0.521], [0.1, 0.5235], [0, 0.522]], 48), vinyl, x, 0, z);
  b.add(new THREE.TorusGeometry(0.1685, 0.0045, 8, 56), chrome(), x, 0.474, z, Math.PI / 2);
  b.add(new THREE.TorusGeometry(0.1, 0.0012, 5, 48), swatch(0x16382a, 0.6), x, 0.5235, z, Math.PI / 2);
  b.box(0.14, 0.012, 0.14, rubber(), x, 0.462, z, 0.003);
  b.cyl(0.017, 0.017, 0.2, chrome(), x, 0.36, z, 'y', 24);
  b.cyl(0.026, 0.028, 0.2, swatch(0x22252b, 0.4, 0.3), x, 0.19, z, 'y', 26);
  b.tube([[x + 0.02, 0.452, z], [x + 0.1, 0.45, z + 0.02], [x + 0.155, 0.444, z + 0.03]], 0.004, chrome(), 14, 8);
  b.add(new THREE.TorusGeometry(0.135, 0.0085, 10, 56), chrome(), x, 0.225, z, Math.PI / 2);
  b.cyl(0.036, 0.036, 0.03, chrome(), x, 0.225, z, 'y', 26);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    b.tube([[x, 0.225, z], [x + Math.cos(a) * 0.07, 0.225, z + Math.sin(a) * 0.07], [x + Math.cos(a) * 0.134, 0.225, z + Math.sin(a) * 0.134]], 0.0055, chrome(), 2, 8);
  }
}

/** Star base separately: every leg is a tapered beam with a castor. */
function starBase(b: Builder, x: number, z: number): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    const leg = new Builder();
    leg.add(extrude([[0.015, 0.085], [0.185, 0.066], [0.193, 0.054], [0.185, 0.048], [0.015, 0.058]], 0.03, { bevel: 0.004 }), chrome());
    leg.cyl(0.02, 0.02, 0.014, rubber(), 0.178, 0.0205, -0.0095, 'z', 20);
    leg.cyl(0.02, 0.02, 0.014, rubber(), 0.178, 0.0205, 0.0095, 'z', 20);
    leg.box(0.03, 0.022, 0.006, swatch(0x2a2d33, 0.5), 0.178, 0.036, 0, 0.002);
    b.merge(leg, x, 0, z, 0, a);
  }
}

/** Steel bin with a bag folded over the rim, half full of packaging. */
function wasteBin(b: Builder, x: number, z: number): void {
  const body: Pt[] = [[0, 0.002], [0.164, 0.002], [0.17, 0.008], [0.192, 0.425]];
  b.add(lathe(body, 44), swatch(0x59616b, 0.38, 0.6), x, 0, z);
  for (const [r, y] of [[0.1725, 0.05], [0.188, 0.35]] as const) b.add(new THREE.TorusGeometry(r, 0.003, 6, 48), swatch(0x59616b, 0.38, 0.6), x, y, z, Math.PI / 2);
  // bag: wavy skirt outside, rolled rim, inner wall and floor
  const bag = lathe([[0.1905, 0.3], [0.1935, 0.33], [0.1965, 0.4], [0.199, 0.438], [0.1955, 0.449], [0.189, 0.446], [0.183, 0.4], [0.165, 0.24], [0, 0.23]], 72);
  const pos = bag.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const a = Math.atan2(pos.getZ(i), pos.getX(i));
    if (pos.getY(i) < 0.32 && Math.hypot(pos.getX(i), pos.getZ(i)) > 0.18) pos.setY(i, pos.getY(i) + Math.sin(a * 9) * 0.012 + Math.sin(a * 23) * 0.005);
  }
  bag.computeVertexNormals();
  b.add(bag, swatch(0x1a1c20, 0.32), x, 0, z);
  const r = rng(5);
  for (let i = 0; i < 9; i++) {
    const ball = new THREE.IcosahedronGeometry(0.045 + r() * 0.02, 1);
    const q = ball.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < q.count; k++) {
      const n = 0.8 + 0.3 * Math.abs(Math.sin(q.getX(k) * 190 + q.getY(k) * 310 + q.getZ(k) * 150 + i));
      q.setXYZ(k, q.getX(k) * n, q.getY(k) * n, q.getZ(k) * n);
    }
    ball.computeVertexNormals();
    ball.setIndex(Array.from({ length: q.count }, (_, k) => k));
    const a = i * 2.4;
    b.add(ball, swatch([0xf2f0e8, 0xc79c68, 0xe9ecef][i % 3]!, 0.9), x + Math.cos(a) * 0.09 * (i ? 1 : 0), 0.3 + (i ? 0 : 0.03), z + Math.sin(a) * 0.09 * (i ? 1 : 0));
  }
}

export function buildLeftWall(kit: ShopKit, p: ShopPens, clear: THREE.Material): void {
  const { minX } = ROOM;
  kit.ghost(0.5, 1.3, 0.9, minX + 0.3, 0.65, -2.0, { collide: true });
  drawerTower(p, kit, clear, minX + 0.3, -2.0);
  kit.ghost(0.6, 0.85, 0.7, minX + 0.35, 0.425, -1.0, { collide: true });
  kit.ghost(0.64, 0.04, 0.74, minX + 0.35, 0.87, -1.0);
  p.b.merge(toolChest(), minX + 0.35, 0, -1.0, 0, TURN);

  kit.ghost(0.4, 0.45, 0.4, 0.2, 0.225, -3.1);
  kit.solid(0, 0.4, -3.3, -2.9, 0.45);
  wasteBin(p.b, 0.2, -3.1);
  kit.ghost(0.35, 0.05, 0.35, 0.1, 0.5, -2.3, { block: true });
  for (const [dx, dz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]] as const) kit.ghost(0.04, 0.5, 0.04, 0.1 + dx, 0.25, -2.3 + dz, { block: true });
  stool(p.b, 0.1, -2.3);
  starBase(p.b, 0.1, -2.3);
}
