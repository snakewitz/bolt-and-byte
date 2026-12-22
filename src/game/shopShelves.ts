import { SHELF } from '../data/shopLayout';
import { Builder, swatch } from './models/atlas';
import { buildTower } from './models/towerItem';
import { filledBin, tag, type Content } from './shopBins';
import type { ShopKit } from './shopKit';
import { carton } from './shopProducts';
import { ROOM } from './shopRoom';
import { extrude, geoOf, ring, type Pt, type ShopPens } from './shopShapes';

/** Boltless steel shelving with stacking bins (right wall) and the wall shelf above the workbench. */
const LEVELS: [Content, string, number][][] = [
  [['fans', 'CASE FANS', 0x2f6bb0], ['sata', 'SATA CABLES', 0x2f6bb0], ['ties', 'CABLE TIES', 0x2f6bb0]],
  [['brackets', 'BRACKETS', 0x2e7d4f], ['sinks', 'HEAT SINKS', 0x2e7d4f], ['pads', 'THERMAL PADS', 0x2e7d4f]],
  [['screws', 'CASE SCREWS', 0xd9822b], ['standoffs', 'STANDOFFS', 0xd9822b], ['clips', 'CABLE CLIPS', 0xd9822b]],
  [['caps', 'CAPACITORS', 0xb3261e], ['jumpers', 'JUMPERS', 0xb3261e], ['leds', 'LEDS', 0xb3261e]],
];

export function buildShelving(kit: ShopKit, p: ShopPens): void {
  const { b, prints } = p;
  const frame = swatch(0x3f4852, 0.42, 0.45);
  const board = swatch(0x9aa1aa, 0.4, 0.6);
  const x0 = SHELF.x - 0.25;
  const x1 = SHELF.x + 0.25;
  const post: Pt[] = [[0, 0], [0.034, 0], [0.034, 0.003], [0.003, 0.003], [0.003, 0.034], [0, 0.034]];
  SHELF.zs.forEach((z, s) => {
    // gameplay volumes
    kit.solid(x0, x1, z - 0.58, z + 0.58, 2.0);
    kit.ghost(0.03, 2.0, 1.12, ROOM.maxX - 0.015, 1.0, z);
    for (const k of [-1, 1]) kit.ghost(0.5, 2.0, 0.03, SHELF.x, 1.0, z + k * 0.545);
    kit.ghost(0.5, 0.04, 1.12, SHELF.x, 1.98, z);
    // uprights: folded angle steel with the row of slots
    for (const kz of [-1, 1]) {
      for (const [px, sx] of [[x0, 1], [x1, -1]] as const) {
        const g = extrude(post, 2.0).rotateX(-Math.PI / 2).scale(sx, 1, kz);
        if (sx * kz < 0) g.setIndex(Array.from(g.index!.array).reverse()); // mirrored: turn the faces back out
        b.add(g, frame, px, 1.0, z + kz * 0.558);
      }
      for (let i = 0; i < 38; i++) b.box(0.0012, 0.02, 0.008, swatch(0x14161a, 0.8), x0 - 0.0002, 0.06 + i * 0.05, z + kz * 0.5445, 0);
      // side cross brace
      for (const k of [-1, 1]) b.box(0.62, 0.018, 0.002, frame, SHELF.x, 1.0, z + kz * 0.55, 0, 0, 0, k * 0.72);
      for (const px of [x0 + 0.017, x1 - 0.017]) b.box(0.05, 0.004, 0.05, frame, px, 0.002, z + kz * 0.545, 0);
    }
    // back brace
    for (const k of [-1, 1]) b.box(0.002, 0.02, 1.75, frame, x1 - 0.004, 1.0, z, 0, k * 0.88);
    const deck = (y: number): void => {
      b.box(0.492, 0.004, 1.076, board, SHELF.x, y - 0.002, z, 0);
      for (const k of [x0 + 0.0055, x1 - 0.0055]) b.box(0.003, 0.038, 1.076, board, k, y - 0.02, z, 0);
      for (const kz of [-1, 1]) {
        b.box(0.492, 0.038, 0.003, board, SHELF.x, y - 0.02, z + kz * 0.536, 0);
        for (const dy of [-0.012, -0.028]) b.cyl(0.0045, 0.0045, 0.003, swatch(0xc4c9d0, 0.3, 0.9), x0 - 0.001, y + dy, z + kz * 0.5445, 'x', 12);
      }
    };
    deck(2.0);
    SHELF.levelY.forEach((ly, l) => {
      deck(ly);
      kit.ghost(0.5, 0.04, 1.12, SHELF.x, ly - 0.02, z, { surface: `shelf-${s}-${l}` });
      for (let k = 0; k < 3; k++) {
        const bz = z - 0.36 + k * 0.36;
        kit.ghost(0.2, 0.2, 0.3, SHELF.x + 0.12, ly + 0.1, bz, { block: true });
        const [kind, text, color] = LEVELS[(l + s) % LEVELS.length]![k]!;
        filledBin(b, prints, { w: 0.29, h: 0.19, d: 0.195, x: SHELF.x + 0.12, y: ly + 0.001, z: bz, ry: -Math.PI / 2, color, kind, text, seed: s * 100 + l * 10 + k });
      }
    });
    prints.face(`rack-${s}`, 64, 48, tag('ABC'[s]!, '#2f6bb0'), 0.09, 0.068, x0 - 0.0012, 1.94, z, { ry: -Math.PI / 2 });
  });
}

/** White tower with a glass-look side and vertical light, and an older office PC with drive bays. Front = +z, size 0.2 x 0.44 x 0.32. */
export function tower(kind: 'white' | 'office' | 'glass'): Builder {
  const b = new Builder();
  const w = 0.2;
  const h = 0.44;
  const d = 0.32;
  const body = swatch(kind === 'white' ? 0xe6e8ea : kind === 'office' ? 0xcfc8b6 : 0x24272d, 0.42, 0.1);
  const dark = swatch(0x0b0c0f, 0.7);
  const f = d / 2;
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(0.014, 0.012, 0.014, dark, x * 0.075, 0.007, z * 0.12, 'y', 16);
  b.box(w, h - 0.014, d - 0.022, body, 0, (h + 0.014) / 2, -0.011, 0.004);
  b.box(w, h - 0.014, 0.018, body, 0, (h + 0.014) / 2, f - 0.009, 0.005);
  if (kind === 'office') {
    for (let i = 0; i < 3; i++) {
      const y = 0.4 - i * 0.046;
      b.box(0.152, 0.043, 0.004, swatch(0xbdb6a4, 0.5), -0.01, y, f, 0.0015);
      if (i === 0) {
        b.box(0.13, 0.0035, 0.002, dark, -0.01, y + 0.004, f + 0.002, 0);
        b.box(0.016, 0.006, 0.004, body, 0.046, y - 0.011, f + 0.002, 0.001);
      }
    }
    b.box(0.106, 0.026, 0.004, swatch(0xbdb6a4, 0.5), -0.03, 0.248, f, 0.0015);
    b.box(0.088, 0.004, 0.002, dark, -0.03, 0.25, f + 0.002, 0);
    b.cyl(0.013, 0.013, 0.006, swatch(0xdfd8c6, 0.4), 0.068, 0.25, f + 0.001, 'z', 28);
    for (const [k, c] of [0x35c04a, 0xd8261c].entries()) b.box(0.007, 0.003, 0.002, swatch(c, 0.2), 0.068, 0.222 - k * 0.01, f + 0.0005, 0);
    for (let i = 0; i < 12; i++) b.box(0.15, 0.0035, 0.002, swatch(0x6e6959, 0.8), -0.004, 0.05 + i * 0.011, f, 0);
  } else {
    // full glass front with three ringed fans behind it
    b.box(w - 0.02, h - 0.06, 0.003, dark, 0, h / 2 + 0.012, f - 0.0005, 0.001);
    for (let i = 0; i < 3; i++) {
      const y = 0.085 + i * 0.13;
      const c = swatch(kind === 'white' ? 0x8fdcff : 0xb06bff, 0.25);
      b.add(extrude(ring(0.056, 36), 0.0022, { holes: [ring(0.0505, 36)] }), c, 0, y, f + 0.0012);
      b.cyl(0.017, 0.017, 0.0022, swatch(0x2a2d33, 0.4), 0, y, f + 0.0012, 'z', 22);
      for (let k = 0; k < 7; k++) b.box(0.03, 0.014, 0.0012, swatch(0x24272d, 0.4), Math.cos(k * 0.898) * 0.034, y + Math.sin(k * 0.898) * 0.034, f + 0.0012, 0, 0, 0, k * 0.898 + 0.45);
    }
  }
  // vents and thumb screws on the side that faces the room
  for (const s of [-1, 1]) for (let i = 0; i < 9; i++) b.box(0.001, 0.05, 0.004, dark, s * 0.1, 0.12, -0.08 + i * 0.012, 0);
  return b;
}

export function buildWallShelf(kit: ShopKit, p: ShopPens): void {
  const { b, prints } = p;
  const steel = swatch(0x3a4049, 0.45, 0.4);
  const z = -3.3;
  const y = 2.3;
  kit.ghost(2.9, 0.04, 0.34, 2.0, 2.28, z);
  for (const x of [0.65, 3.35]) kit.ghost(0.04, 0.5, 0.3, x, 2.5, z);
  // folded steel deck on three brackets, lit from below by a strip in a channel
  b.box(2.9, 0.004, 0.34, steel, 2.0, y - 0.002, z, 0);
  b.box(2.9, 0.036, 0.004, steel, 2.0, y - 0.018, z + 0.168, 0.001);
  b.box(2.9, 0.036, 0.004, steel, 2.0, y - 0.018, z - 0.168, 0);
  for (const x of [0.62, 2.0, 3.38]) {
    b.add(extrude([[0, 0], [0.3, 0], [0.3, -0.012], [0.02, -0.17], [0, -0.17]], 0.004, { holes: [[[0.015, -0.015], [0.24, -0.015], [0.015, -0.14]]] }), steel, x, y - 0.0045, z - 0.198, 0, -Math.PI / 2);
    b.box(0.03, 0.2, 0.004, steel, x, y - 0.105, -3.497, 0);
  }
  for (const x of [0.565, 3.435]) {
    b.box(0.004, 0.2, 0.3, steel, x, y + 0.1, z, 0.001);
  }
  b.box(2.8, 0.012, 0.018, swatch(0xb4b9c1, 0.35, 0.85), 2.0, y - 0.0105, z + 0.148, 0.001);
  // towers waiting for pickup
  const mesh = geoOf(buildTower([0.2, 0.44, 0.32]));
  const xs = [0.72, 0.965, 1.21, 1.455, 1.7];
  b.raw(mesh, xs[0]!, y + 0.2205, z);
  b.merge(tower('white'), xs[1]!, y + 0.0005, z);
  b.merge(tower('glass'), xs[2]!, y + 0.0005, z);
  b.raw(mesh.clone().translate(-xs[0]!, -(y + 0.2205), -z), xs[3]!, y + 0.2205, z);
  b.merge(tower('office'), xs[4]!, y + 0.0005, z);
  xs.forEach((x, i) => prints.face(`job-${i}`, 72, 44, (g, w, h) => {
    g.fillStyle = '#fdf6d8'; g.fillRect(0, 0, w, h); g.fillStyle = i % 2 ? '#2e7d4f' : '#d9822b'; g.fillRect(0, 0, w, 14);
    g.fillStyle = '#fff'; g.font = 'bold 11px system-ui'; g.textAlign = 'center'; g.fillText(i % 2 ? 'READY' : 'IN WORK', w / 2, 11);
    g.fillStyle = '#16181c'; g.font = 'bold 20px system-ui'; g.fillText(`#${104 + i * 7}`, w / 2, 36);
  }, 0.054, 0.033, x, y - 0.0185, z + 0.1705));
  carton(b, prints, 'pc', 0.36, 0.38, 0.27, 2.05, y, z);
  carton(b, prints, 'gpu', 0.34, 0.2, 0.26, 2.43, y, z);
  carton(b, prints, 'gpu', 0.34, 0.2, 0.26, 2.43, y + 0.201, z);
  carton(b, prints, 'net', 0.3, 0.24, 0.24, 2.79, y, z);
  carton(b, prints, 'ssd', 0.2, 0.13, 0.2, 2.76, y + 0.241, z);
  carton(b, prints, 'ram', 0.26, 0.17, 0.22, 3.16, y, z);
  carton(b, prints, 'ram', 0.26, 0.17, 0.22, 3.16, y + 0.171, z);
}
