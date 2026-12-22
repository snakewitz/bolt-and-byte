import * as THREE from 'three';
import { Builder, swatch } from './models/atlas';
import { buildKeyboard } from './models/keyboard';
import { buildMouse } from './models/mouse';
import { plant, showCard, showHeadset, wallScreen } from './shopGoods';
import { canvasTexture, type ShopKit } from './shopKit';
import { carton, type Product } from './shopProducts';
import { ROOM } from './shopRoom';
import { extrude, font, geoOf, lathe, ring, type ShopPens } from './shopShapes';
import { tower } from './shopShelves';

/** The public part of the shop: slatwalls with goods, glass counters, a waiting table, signs. Decoration only. */
type Shelf = Product | 'white' | 'glass' | 'card2' | 'card3' | 'headA' | 'headB';

function goods(p: ShopPens, what: Shelf, x: number, y: number, z: number, ry: number): void {
  const { b } = p;
  const put = (m: Builder): Builder => b.merge(m, x, y, z, 0, ry);
  switch (what) {
    case 'white':
    case 'glass': b.raw(geoOf(tower(what).build()).scale(0.95, 0.9, 0.8), x, y, z, 0, ry); break;
    case 'card2': put(showCard(0xff4d6d, 2)); break;
    case 'card3': put(showCard(0x3ddc84, 3)); break;
    case 'headA': put(showHeadset(0x35d0c0, 0x2a2d33)); break;
    case 'headB': put(showHeadset(0xff8a1f, 0xe6e8ea)); break;
    case 'pc': carton(b, p.prints, what, 0.32, 0.36, 0.2, x, y, z, ry); break;
    case 'board': carton(b, p.prints, what, 0.44, 0.16, 0.14, x, y, z, ry); break;
    case 'gpu': carton(b, p.prints, what, 0.34, 0.24, 0.12, x, y, z, ry); break;
    default: carton(b, p.prints, what, 0.24, 0.24, 0.14, x, y, z, ry);
  }
}

function price(p: ShopPens, n: number, x: number, y: number, z: number, ry: number): void {
  p.prints.face(`price-${n}`, 52, 26, (g, w, h) => {
    g.fillStyle = '#fff6d6'; g.fillRect(0, 0, w, h); g.fillStyle = '#d8261c'; g.fillRect(0, 0, w, 4);
    g.fillStyle = '#16181c'; font(g, 17, '900'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(`$${n}`, w / 2, h / 2 + 3);
  }, 0.07, 0.035, x, y, z, { ry });
}

/** Slatwall with two ledges of goods and a row of running monitors. `s` = side of the room. */
function slatwall(kit: ShopKit, p: ShopPens, s: 1 | -1, title: string, low: Shelf[], high: Shelf[]): void {
  const { b } = p;
  const [z0, z1] = [1.9, 5.5];
  const len = z1 - z0;
  const zc = (z0 + z1) / 2;
  const X = s * ROOM.maxX;
  const ry = -s * (Math.PI / 2);
  const board = swatch(0xe9e7e1, 0.45);
  const groove = swatch(0x8f9499, 0.5, 0.4);
  const trim = swatch(0x2a2d33, 0.42, 0.35);
  kit.ghost(0.05, 1.9, len, X - s * 0.025, 1.45, zc);
  kit.ghost(0.06, 0.06, len, X - s * 0.03, 2.43, zc);
  b.box(0.03, 1.9, len, groove, X - s * 0.015, 1.45, zc, 0);
  for (let i = 0; i < 19; i++) b.box(0.022, 0.088, len, board, X - s * 0.038, 0.55 + i * 0.1, zc, 0.003);
  b.box(0.064, 0.05, len + 0.05, trim, X - s * 0.032, 2.425, zc, 0.004);
  b.box(0.064, 0.05, len + 0.05, trim, X - s * 0.032, 0.475, zc, 0.004);
  for (const z of [z0 - 0.012, z1 + 0.012]) b.box(0.06, 1.95, 0.026, trim, X - s * 0.031, 1.45, z, 0.004);
  p.prints.face(`wall-${title}`, 300, 34, (g, w, h) => { g.fillStyle = '#2a2d33'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb347'; font(g, 25, '900'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(title, w / 2, h / 2 + 1); }, 1.6, 0.18, X - s * 0.0355, 2.565, zc, { ry });
  b.box(0.03, 0.21, 1.66, trim, X - s * 0.02, 2.565, zc, 0.004);
  ([[0.95, low], [1.4, high]] as const).forEach(([ly, list], row) => {
    kit.ghost(0.28, 0.03, len - 0.2, X - s * 0.17, ly, zc);
    b.box(0.255, 0.022, len - 0.2, swatch(0xf4f4f1, 0.35), X - s * 0.1775, ly + 0.004, zc, 0.003);
    b.box(0.008, 0.04, len - 0.2, swatch(0xb4b9c1, 0.35, 0.85), X - s * 0.308, ly, zc, 0.002);
    for (let i = 0; i < 5; i++) b.add(extrude([[0, 0], [0.22, 0], [0, -0.05]], 0.004), trim, X - s * 0.052, ly - 0.007, z0 + 0.3 + (i * (len - 0.6)) / 4, 0, s > 0 ? Math.PI : 0);
    list.forEach((what, k) => {
      const z = zc - s * (k - 2.5) * 0.54;
      goods(p, what, X - s * 0.178, ly + 0.0155, z, ry);
      price(p, [899, 129, 749, 59, 109, 699, 389, 79, 449, 569, 99, 89][k + row * 6]!, X - s * 0.3126, ly, z, ry);
    });
  });
  for (let k = 0; k < 3; k++) {
    kit.ghost(0.03, 0.4, 0.66, X - s * 0.065, 1.95, z0 + 0.6 + (k * (len - 1.2)) / 2);
    wallScreen(b, p.prints, ((k + (s > 0 ? 0 : 1)) % 3) as 0 | 1 | 2, 0.68, 0.4, X - s * 0.049, 2.02, z0 + 0.6 + (k * (len - 1.2)) / 2, ry);
  }
}

/** Glass display counter: steel corner posts, glass lid, goods on the shelf and boxed stock below. */
function vitrine(kit: ShopKit, p: ShopPens, glass: THREE.Material, keyboard: THREE.Mesh, cx: number, cz: number, flip: boolean): void {
  const { b } = p;
  const [L, D] = [2.2, 0.7];
  kit.ghost(L, 0.2, D, cx, 0.1, cz, { collide: true });
  kit.ghost(L, 0.03, D, cx, 0.45, cz);
  kit.ghost(L, 0.02, D + 0.04, cx, 0.96, cz);
  kit.ghost(L, 0.74, D, cx, 0.58, cz, { block: true, occlude: false });
  const alu = swatch(0xb4b9c1, 0.32, 0.85);
  const oak = swatch(0xa06c3c, 0.5);
  b.box(L - 0.04, 0.05, D - 0.06, swatch(0x201a16, 0.8), cx, 0.025, cz, 0);
  b.box(L, 0.15, D, oak, cx, 0.125, cz, 0.005);
  for (let i = 1; i < 4; i++) for (const s of [-1, 1]) b.box(0.004, 0.15, 0.002, swatch(0x4a2f1a, 0.8), cx - L / 2 + (i * L) / 4, 0.125, cz + s * (D / 2 + 0.0002), 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(0.022, 0.75, 0.022, alu, cx + sx * (L / 2 - 0.011), 0.575, cz + sz * (D / 2 - 0.011), 0.002);
  for (const sz of [-1, 1]) for (const y of [0.21, 0.955]) b.box(L, 0.022, 0.022, alu, cx, y, cz + sz * (D / 2 - 0.011), 0.002);
  for (const sx of [-1, 1]) for (const y of [0.21, 0.955]) b.box(0.022, 0.022, D, alu, cx + sx * (L / 2 - 0.011), y, cz, 0.002);
  for (const sz of [-1, 1]) kit.add(new THREE.BoxGeometry(L - 0.04, 0.73, 0.006).translate(cx, 0.58, cz + sz * (D / 2 - 0.012)), glass, false);
  for (const sx of [-1, 1]) kit.add(new THREE.BoxGeometry(0.006, 0.73, D - 0.04).translate(cx + sx * (L / 2 - 0.012), 0.58, cz), glass, false);
  kit.add(new THREE.BoxGeometry(L - 0.04, 0.008, D - 0.04).translate(cx, 0.958, cz), glass, false);
  // middle shelf with a felt runner
  b.box(L - 0.05, 0.016, D - 0.12, swatch(0x34383f, 0.6), cx, 0.455, cz, 0.002);
  const felt = 0.464;
  const at = (u: number): number => cx - L / 2 + 0.22 + u * (L - 0.44);
  const side = flip ? Math.PI : 0;
  const mouse = geoOf(buildMouse());
  const row: Shelf[] = flip ? ['headA', 'card3', 'headB'] : ['card2', 'headB', 'card3'];
  row.forEach((w, i) => goods(p, w, at([0.0, 0.5, 1][i]!), felt, cz - (flip ? -0.08 : 0.08), side));
  for (const u of [0.24, 0.76]) {
    kit.add(keyboard.geometry.clone().rotateX(0.22).rotateY(side).translate(at(u), felt + 0.026, cz), keyboard.material as THREE.Material);
    b.box(0.3, 0.05, 0.02, swatch(0xc9d6db, 0.12), at(u), felt + 0.018, cz - (flip ? -0.045 : 0.045), 0.002);
    b.raw(mouse.clone(), at(u) + 0.13, felt, cz + (flip ? -0.22 : 0.22), 0, side + 0.3);
    b.raw(mouse.clone(), at(u) + 0.03, felt, cz + (flip ? -0.22 : 0.22), 0, side + 0.3);
  }
  [0.0, 0.24, 0.5, 0.76, 1].forEach((u, i) => {
    price(p, [389, 119, 99, 139, 569][i]!, at(u), felt + 0.02, cz + (flip ? -0.283 : 0.283), side);
  });
  const stock: Product[] = flip ? ['ssd', 'head', 'ram', 'net', 'ssd', 'ram'] : ['ram', 'net', 'ssd', 'head', 'ram', 'ssd'];
  stock.forEach((k, i) => carton(b, p.prints, k, 0.24, 0.2, 0.16, cx - L / 2 + 0.24 + i * 0.344, 0.2215, cz + (flip ? -0.14 : 0.14), side));
}

function waitingTable(kit: ShopKit, p: ShopPens, glass: THREE.Material): void {
  const { b } = p;
  const [tx, tz] = [3.1, 5.2];
  const chrome = swatch(0xd5d9de, 0.18, 0.95);
  kit.solid(tx - 0.5, tx + 0.5, tz - 0.5, tz + 0.5, 0.78);
  kit.add(new THREE.CylinderGeometry(0.5, 0.5, 0.012, 56).translate(tx, 0.759, tz), glass, false);
  b.add(new THREE.TorusGeometry(0.498, 0.007, 8, 64), chrome, tx, 0.759, tz, Math.PI / 2);
  b.add(lathe([[0, 0], [0.21, 0], [0.215, 0.006], [0.2, 0.014], [0.06, 0.032], [0.028, 0.06], [0.024, 0.3], [0.024, 0.68], [0.05, 0.735], [0.14, 0.75], [0, 0.752]], 44), chrome, tx, 0, tz);
  // tablet with the price list, coffee to go
  b.box(0.18, 0.008, 0.25, swatch(0x17181b, 0.35), tx - 0.1, 0.7695, tz - 0.12, 0.003, 0, 0.35);
  p.prints.face('tablet', 96, 136, (g, w, h) => { g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, w, h); g.fillStyle = '#d9822b'; g.fillRect(0, 0, w, 20); g.fillStyle = '#fff'; font(g, 12, '900'); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('PRICE LIST', 8, 11); g.fillStyle = '#4a5560'; for (let i = 0; i < 8; i++) { g.fillRect(8, 30 + i * 13, 44 - (i % 3) * 8, 4); g.fillRect(72, 30 + i * 13, 16, 4); } }, 0.164, 0.232, tx - 0.1, 0.7738, tz - 0.12, { rx: -Math.PI / 2, ry: 0.35, lit: true });
  b.add(lathe([[0, 0], [0.028, 0], [0.038, 0.1], [0.04, 0.102], [0.039, 0.112], [0, 0.114]], 30), swatch(0xf2efe6, 0.6), tx + 0.17, 0.7655, tz + 0.08);
  b.add(lathe([[0.0325, 0.03], [0.0365, 0.07]], 30), swatch(0x7a4a2a, 0.85), tx + 0.17, 0.7655, tz + 0.08);
  for (const s of [-1, 1]) {
    const x = tx + s * 0.7;
    kit.ghost(0.34, 0.05, 0.34, x, 0.5, tz, { block: true });
    kit.ghost(0.06, 0.48, 0.06, x, 0.24, tz);
    b.add(lathe([[0, 0.462], [0.13, 0.462], [0.162, 0.474], [0.168, 0.492], [0.16, 0.514], [0.13, 0.524], [0, 0.522]], 44), swatch(0xd9752b, 0.6), x, 0, tz);
    b.add(lathe([[0, 0], [0.165, 0], [0.17, 0.006], [0.155, 0.014], [0.05, 0.028], [0.022, 0.05], [0.02, 0.44], [0.07, 0.462]], 40), chrome, x, 0, tz);
    b.add(new THREE.TorusGeometry(0.115, 0.007, 8, 44), chrome, x, 0.2, tz, Math.PI / 2);
    for (let i = 0; i < 3; i++) b.box(0.115, 0.008, 0.008, chrome, x + Math.cos(i * 2.094) * 0.0575, 0.2, tz + Math.sin(i * 2.094) * 0.0575, 0, 0, -i * 2.094);
  }
}

function signs(kit: ShopKit, p: ShopPens): void {
  const { b, prints } = p;
  const trim = swatch(0x2a2d33, 0.42, 0.45);
  // light box over the counter: slim and right below the beam, so the view to the entrance stays free
  const [sx, sy, sz] = [-1.4, 2.685, ROOM.counterZ];
  b.box(2.0, 0.21, 0.07, trim, sx, sy, sz, 0.006);
  for (const dx of [-0.8, 0.8]) b.box(0.03, 0.034, 0.03, trim, sx + dx, 2.805, sz, 0);
  for (const s of [-1, 1]) prints.face('shop-sign', 500, 48, (g, w, h) => {
    g.fillStyle = '#15171c'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb347'; font(g, 37, '900'); g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('BOLT & BYTE', w * 0.36, h / 2 + 2); g.fillStyle = '#e8eef2'; font(g, 20); g.fillText('PC REPAIR', w * 0.78, h / 2 + 2);
  }, 1.96, 0.18, sx, sy, sz + s * 0.0356, { ry: s > 0 ? 0 : Math.PI, lit: true });
  // neon OPEN sign, hung on two wires in the window pane next to the door
  const [ox, oy, oz] = [1.14, 1.78, ROOM.maxZ - 0.06];
  const tubes = (path: [number, number][], closed: boolean, color: number): void => void b.tube(path.map(([x, y]) => [ox - x, oy + y, oz - 0.022]), 0.006, swatch(color, 0.3), path.length * 10, 7, closed);
  b.box(0.58, 0.24, 0.012, swatch(0x111317, 0.35), ox, oy, oz, 0.004);
  for (const s of [-1, 1]) b.cyl(0.0012, 0.0012, 0.56, swatch(0x9aa0a8, 0.4, 0.8), ox + s * 0.24, oy + 0.4, oz, 'y', 6);
  b.tube([[ox + 0.28, oy - 0.08, oz], [ox + 0.36, oy - 0.3, oz + 0.02], [ox + 0.42, 1.0, oz + 0.03], [ox + 0.4, 0.92, oz + 0.02]], 0.003, swatch(0x15161a, 0.7), 24, 6);
  tubes(ring(1, 24).map(([x, y]) => [x * 0.265, y * 0.1]), true, 0x5a1f1a);
  prints.face('open', 256, 88, (g, w, h) => {
    g.fillStyle = '#0c0e11'; g.fillRect(0, 0, w, h);
    g.textAlign = 'center'; g.textBaseline = 'middle'; font(g, 60, '900', '"Trebuchet MS", system-ui, sans-serif');
    g.shadowColor = '#ff4a3c'; g.shadowBlur = 14; g.strokeStyle = '#ff6a58'; g.lineWidth = 5; g.lineJoin = 'round'; g.strokeText('OPEN', w / 2, h / 2 + 3); g.shadowBlur = 0; g.strokeStyle = '#ffd9d2'; g.lineWidth = 1.8; g.strokeText('OPEN', w / 2, h / 2 + 3);
    g.strokeStyle = '#4fc3ff'; g.shadowColor = '#2ea8ff'; g.shadowBlur = 10; g.lineWidth = 4; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 18); g.stroke();
  }, 0.56, 0.205, ox, oy, oz - 0.0075, { ry: Math.PI, lit: true });
  // lettering on the glass, one word per pane
  const words = ['REPAIRS', 'BUILDS', 'UPGRADES'];
  const tex = canvasTexture(512, 256, (g) => {
    g.fillStyle = 'rgba(255,255,255,0.94)'; font(g, 62, '900'); g.textAlign = 'center'; g.textBaseline = 'middle';
    words.forEach((w, i) => g.fillText(w, 256, 43 + i * 85, 480));
  });
  const dm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.6 });
  ([[-1.14, 0], [-2.27, 1], [-3.4, 2], [2.27, 0], [3.4, 2]] as const).forEach(([x, i]) => {
    const g = new THREE.PlaneGeometry(0.86, 0.143).rotateY(Math.PI).translate(x, 2.24, ROOM.maxZ + 0.045);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let k = 0; k < 4; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / 3);
    kit.add(g, dm, false);
  });
}

export function buildSalesFloor(kit: ShopKit, p: ShopPens): void {
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfe8f5, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.13, depthWrite: false });
  const keyboard = buildKeyboard();
  slatwall(kit, p, 1, 'COMPONENTS', ['pc', 'board', 'glass', 'pc', 'net', 'white'], ['card3', 'gpu', 'headA', 'card2', 'ssd', 'ram']);
  slatwall(kit, p, -1, 'GAMING GEAR', ['white', 'head', 'pc', 'board', 'glass', 'net'], ['headB', 'ssd', 'card2', 'head', 'headA', 'card3']);
  vitrine(kit, p, glass, keyboard, -2.3, 3.9, false);
  vitrine(kit, p, glass, keyboard, 2.3, 3.9, true);
  waitingTable(kit, p, glass);
  signs(kit, p);
  // plant by the door
  const { pot, leaves } = plant();
  p.b.merge(pot, -3.5, 0, 5.4);
  const leaf = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.38, side: THREE.DoubleSide });
  for (const g of leaves) kit.add(g.translate(-3.5, 0, 5.4), leaf);
  kit.solid(-3.7, -3.3, 5.2, 5.6, 0.85);
}
