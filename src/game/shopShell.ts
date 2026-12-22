import * as THREE from 'three';
import { projectUv } from './geo';
import { Builder, swatch } from './models/atlas';
import { glow, mat, type ShopKit } from './shopKit';
import { ROOM } from './shopRoom';
import { extrude, font, lathe, type Pt, type ShopPens } from './shopShapes';
import { brickWall, ceilingTiles, facades, oakHerringbone, plaster, streetBlur, workshopFloor } from './shopTextures';

/** The building: floors, walls, ceiling, lamps, storefront, window and door. */
const { minX, maxX, minZ, maxZ, height, counterZ } = ROOM;
const W = maxX - minX;
const DW = 1.1; // door width

type Vec = [number, number, number];
/** Wall / floor rectangle in world space with world-scale texture. */
function sheet(kit: ShopKit, m: THREE.Material, w: number, h: number, pos: Vec, rx: number, ry: number, tile: number): void {
  const g = new THREE.PlaneGeometry(w, h).rotateX(rx).rotateY(ry).translate(...pos);
  kit.add(projectUv(g, tile), m, false);
}

function floorsAndCeiling(kit: ShopKit, p: ShopPens): void {
  sheet(kit, workshopFloor(), W, counterZ - minZ, [0, 0, (minZ + counterZ) / 2], -Math.PI / 2, 0, 2);
  sheet(kit, oakHerringbone(), W, maxZ - counterZ, [0, 0, (counterZ + maxZ) / 2], -Math.PI / 2, 0, 1.6);
  kit.surfaces.push({ id: 'floor', minX: minX + 0.05, maxX: maxX - 0.05, minZ: minZ + 0.05, maxZ: maxZ - 0.05, y: 0 });
  sheet(kit, ceilingTiles(), W, maxZ - minZ, [0, height, (minZ + maxZ) / 2], Math.PI / 2, 0, 1.2);

  // rolled steel I-beams with their bolted end plates
  const { b } = p;
  const beam = swatch(0x2a2d33, 0.5, 0.35);
  const bolt = swatch(0x8d939c, 0.35, 0.85);
  for (const z of [-2.8, -0.9, 1.0, 3.0, 5.0]) {
    kit.ghost(W, 0.18, 0.14, 0, height - 0.09, z);
    b.box(W, 0.014, 0.14, beam, 0, height - 0.007, z, 0);
    b.box(W, 0.014, 0.14, beam, 0, height - 0.173, z, 0);
    b.box(W, 0.152, 0.012, beam, 0, height - 0.09, z, 0);
    for (const s of [-1, 1]) {
      b.box(0.012, 0.2, 0.17, beam, s * (W / 2 - 0.006), height - 0.1, z, 0);
      for (const y of [-0.035, -0.165]) for (const k of [-0.055, 0.055]) b.cyl(0.009, 0.009, 0.01, bolt, s * (W / 2 - 0.016), height + y, z + k, 'x', 6);
    }
    for (const x of [-2.6, 0, 2.6]) for (const s of [-1, 1]) b.box(0.01, 0.152, 0.06, beam, x, height - 0.09, z + s * 0.036, 0);
  }
  // recessed-look office lamps: aluminium frame, prismatic cover, end caps
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 64);
  for (let y = 0; y < 64; y += 4) for (let x = 0; x < 128; x += 4) { g.fillStyle = (x + y) % 8 ? '#f1efe8' : '#ffffff'; g.fillRect(x, y, 3, 3); }
  const soft = g.createLinearGradient(0, 0, 0, 64);
  soft.addColorStop(0, 'rgba(120,110,90,0.55)'); soft.addColorStop(0.25, 'rgba(120,110,90,0)'); soft.addColorStop(0.75, 'rgba(120,110,90,0)'); soft.addColorStop(1, 'rgba(120,110,90,0.55)');
  g.fillStyle = soft; g.fillRect(0, 0, 128, 64);
  const cover = new THREE.MeshStandardMaterial({ color: 0xfff2d6, emissive: 0xfff2d6, emissiveIntensity: 2, emissiveMap: new THREE.CanvasTexture(c) });
  const alu = swatch(0xdfe2e5, 0.35, 0.5);
  for (const z of [-2.0, 0.0, 2.0, 4.0]) for (const x of [-2, 2]) {
    kit.add(new THREE.PlaneGeometry(1.2, 0.4).rotateX(Math.PI / 2).translate(x, height - 0.042, z), cover, false);
    for (const s of [-1, 1]) {
      b.box(1.25, 0.055, 0.024, alu, x, height - 0.0275, z + s * 0.212, 0.003);
      b.box(0.024, 0.055, 0.4, alu, x + s * 0.612, height - 0.0275, z, 0.003);
      b.box(1.2, 0.004, 0.006, alu, x, height - 0.045, z + s * 0.066, 0);
    }
  }
  b.box(W, 0.012, 0.06, alu, 0, height - 0.006, minZ + 0.1, 0);
  for (const s of [-1, 1]) b.box(W, 0.05, 0.004, alu, 0, height - 0.025, minZ + 0.1 + s * 0.028, 0);
  kit.box(W, 0.03, 0.05, 0, height - 0.032, minZ + 0.1, glow(0x35d0c0, 1.6), { cast: false, occlude: false });
}

function walls(kit: ShopKit, p: ShopPens): void {
  const t = 0.2;
  const upper = brickWall();
  upper.color.set(0x5b8674);
  const lower = upper.clone();
  lower.color.set(0x2f5347);
  const light = plaster(0xe2e3df);
  const split = 1.16;
  const { b } = p;
  const rail = swatch(0xe6dcc0, 0.5);
  const wl = counterZ - minZ;
  const sl = maxZ - counterZ;
  const wz = (counterZ + minZ) / 2;
  const sz = counterZ + sl / 2;
  // gameplay walls
  kit.ghost(W + t * 2, height, t, 0, height / 2, minZ - t / 2, { collide: true });
  for (const s of [-1, 1]) {
    kit.ghost(t, height, wl, s * (maxX + t / 2), height / 2, wz, { collide: true });
    kit.ghost(t, height, sl, s * (maxX + t / 2), height / 2, sz, { collide: true });
  }
  kit.ghost(W, 0.12, 0.04, 0, 0.06, minZ + 0.02);
  for (const [m, h, y] of [[lower, split, split / 2], [upper, height - split, (height + split) / 2]] as const) {
    sheet(kit, m, W, h, [0, y, minZ], 0, 0, 2);
    for (const s of [-1, 1]) sheet(kit, m, wl, h, [s * maxX, y, wz], 0, -s * (Math.PI / 2), 2);
  }
  for (const s of [-1, 1]) sheet(kit, light, sl, height, [s * maxX, height / 2, sz], 0, -s * (Math.PI / 2), 1);
  // painted stripe between the two greens
  b.box(W, 0.022, 0.003, rail, 0, split, minZ + 0.001, 0);
  for (const s of [-1, 1]) b.box(0.003, 0.022, wl, rail, s * (maxX - 0.001), split, wz, 0);
  // skirting with a rounded top
  const prof: Pt[] = [[0, 0], [0.016, 0], [0.016, 0.085], [0.012, 0.097], [0.004, 0.102], [0, 0.102]];
  const dark = swatch(0x23262b, 0.6);
  const white = swatch(0xf1f0eb, 0.45);
  b.add(extrude(prof, W), dark, 0, 0, minZ, 0, -Math.PI / 2);
  b.add(extrude(prof, wl), dark, minX, 0, wz);
  b.add(extrude(prof, wl), dark, maxX, 0, wz, 0, Math.PI);
  b.add(extrude(prof, sl), white, minX, 0, sz);
  b.add(extrude(prof, sl), white, maxX, 0, sz, 0, Math.PI);
  for (const s of [-1, 1]) b.add(extrude(prof, W / 2 - DW / 2 - 0.06), white, s * ((W / 2 + DW / 2 + 0.06) / 2), 0, maxZ, 0, Math.PI / 2);
  // trim where brick meets plaster
  for (const s of [-1, 1]) b.box(0.014, height, 0.05, swatch(0xf1f0eb, 0.45), s * (maxX - 0.007), height / 2, counterZ, 0.003);
}

function storefront(kit: ShopKit, p: ShopPens): void {
  const t = 0.2;
  const { b } = p;
  const light = plaster(0xe2e3df);
  const white = swatch(0xf1f0eb, 0.45);
  const frame = swatch(0x2a2d33, 0.42, 0.45);
  const gasket = swatch(0x111215, 0.85);
  const glass = new THREE.MeshStandardMaterial({ color: 0xcfe8f5, roughness: 0.05, transparent: true, opacity: 0.14, depthWrite: false });
  for (const s of [-1, 1]) {
    const len = W / 2 - DW / 2;
    const cx = s * ((W / 2 + DW / 2) / 2);
    kit.ghost(len, 0.9, t, cx, 0.45, maxZ + t / 2);
    kit.ghost(len, 0.5, t, cx, height - 0.25, maxZ + t / 2);
    sheet(kit, light, len, 0.9, [cx, 0.45, maxZ], 0, Math.PI, 1);
    sheet(kit, light, len, 0.5, [cx, height - 0.25, maxZ], 0, Math.PI, 1);
    // panel mouldings on the low wall, sill board
    for (let k = 0; k < 3; k++) {
      const px = cx + (k - 1) * (len / 3);
      const [pw, ph] = [len / 3 - 0.16, 0.56];
      for (const q of [-1, 1]) {
        b.box(pw, 0.022, 0.012, white, px, 0.48 + q * (ph / 2), maxZ - 0.005, 0.004);
        b.box(0.022, ph + 0.022, 0.012, white, px + q * (pw / 2), 0.48, maxZ - 0.005, 0.004);
      }
    }
    b.box(len, 0.028, 0.17, white, cx, 0.9, maxZ + 0.035, 0.006);
    kit.box(len, 1.6, 0.012, cx, 1.7, maxZ + 0.055, glass, { cast: false, occlude: false });
    // aluminium frame: outer rails, mullions with glazing beads
    for (const y of [0.935, 2.48]) {
      b.box(len, 0.055, 0.07, frame, cx, y, maxZ + 0.05, 0.003);
      b.box(len - 0.04, 0.012, 0.012, gasket, cx, y + (y < 1 ? 0.032 : -0.032), maxZ + 0.045, 0);
    }
    for (let k = 0; k <= 3; k++) {
      const x = s * (DW / 2 + 0.025 + (k * (len - 0.05)) / 3);
      kit.ghost(0.05, 1.6, 0.06, x, 1.7, maxZ + 0.03);
      b.box(0.055, 1.6, 0.074, frame, x, 1.7, maxZ + 0.05, 0.003);
      b.box(0.068, 1.52, 0.01, gasket, x, 1.7, maxZ + 0.05, 0);
    }
  }
  // door frame and lintel
  kit.ghost(DW + 0.1, 0.9, t, 0, 2.55, maxZ + t / 2);
  sheet(kit, light, DW, 0.85, [0, 2.575, maxZ], 0, Math.PI, 1);
  for (const s of [-1, 1]) b.box(0.05, 2.15, 0.1, frame, s * (DW / 2 + 0.028), 1.075, maxZ + 0.01, 0.004);
  b.box(DW + 0.106, 0.05, 0.1, frame, 0, 2.138, maxZ + 0.01, 0.004);
  b.box(DW, 0.012, 0.16, swatch(0x8d939c, 0.35, 0.85), 0, 0.006, maxZ + 0.04, 0.004);
  kit.colliders.push({ minX: minX - t, maxX: maxX + t, minZ: maxZ, maxZ: maxZ + t });
  // the street outside
  sheet(kit, mat(0x8b8d8a, 0.95), 30, 3.2, [0, -0.03, maxZ + 1.7], -Math.PI / 2, 0, 1);
  sheet(kit, mat(0x3c3f44, 0.95), 30, 7, [0, -0.12, maxZ + 6.7], -Math.PI / 2, 0, 1);
  kit.add(new THREE.PlaneGeometry(26, 9.75).rotateY(Math.PI).translate(0, 4.6, maxZ + 10.1), facades(), false);
  b.box(30, 0.12, 0.14, swatch(0xb9bbb6, 0.9), 0, -0.07, maxZ + 3.27, 0);
}

function sideWindow(kit: ShopKit, p: ShopPens): THREE.MeshStandardMaterial {
  const windowMat = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, emissive: 0xbfe3ff, emissiveIntensity: 0.9, emissiveMap: streetBlur(), roughness: 0.3 });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), windowMat);
  win.rotation.y = Math.PI / 2;
  win.position.set(minX + 0.006, 1.6, -0.6);
  kit.group.add(win);
  const { b } = p;
  const white = swatch(0xf3f2ed, 0.4);
  const steel = swatch(0xb4b9c1, 0.32, 0.9);
  const z0 = -0.6;
  // casing on the wall, two sashes with deeper frames, sill
  for (const s of [-1, 1]) {
    b.box(0.02, 0.07, 1.98, white, minX + 0.01, 1.6 + s * 0.62, z0, 0.004);
    b.box(0.02, 1.31, 0.07, white, minX + 0.01, 1.6, z0 + s * 0.93, 0.004);
    const c = z0 + s * 0.45;
    for (const q of [-1, 1]) {
      b.box(0.045, 0.05, 0.89, white, minX + 0.024, 1.6 + q * 0.566, c, 0.006);
      b.box(0.045, 1.18, 0.05, white, minX + 0.024, 1.6, c + q * 0.421, 0.006);
      b.box(0.012, 0.008, 0.8, swatch(0x2a2d33, 0.8), minX + 0.03, 1.6 + q * 0.538, c, 0);
    }
  }
  b.box(0.075, 0.028, 2.04, white, minX + 0.0375, 0.955, z0, 0.007);
  b.box(0.012, 0.075, 0.026, steel, minX + 0.052, 1.55, z0 + 0.03, 0.003);
  b.box(0.012, 0.018, 0.11, steel, minX + 0.066, 1.575, z0 + 0.07, 0.004);
  // roller blind, pulled up
  b.cyl(0.026, 0.026, 1.8, swatch(0xd9d3c4, 0.8), minX + 0.075, 2.19, z0, 'z', 24);
  b.box(0.003, 0.11, 1.76, swatch(0xd9d3c4, 0.85), minX + 0.0505, 2.12, z0, 0);
  b.box(0.012, 0.018, 1.77, white, minX + 0.0505, 2.062, z0, 0.004);
  for (const s of [-1, 1]) b.box(0.07, 0.07, 0.012, white, minX + 0.06, 2.195, z0 + s * 0.912, 0.003);
  b.tube([[minX + 0.08, 2.18, z0 + 0.895], [minX + 0.08, 1.7, z0 + 0.895], [minX + 0.08, 1.35, z0 + 0.895], [minX + 0.09, 1.34, z0 + 0.899], [minX + 0.1, 1.35, z0 + 0.899], [minX + 0.1, 2.18, z0 + 0.899]], 0.0014, white, 40, 5);
  return windowMat;
}

function door(kit: ShopKit, p: ShopPens): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(-DW / 2, 0, maxZ - 0.04);
  kit.group.add(pivot);
  const leaf = new THREE.Group();
  pivot.add(leaf);
  kit.ghost(DW, 2.1, 0.06, DW / 2, 1.05, 0, { parent: leaf });
  const b = new Builder();
  const alu = swatch(0x2a2d33, 0.42, 0.45);
  const gasket = swatch(0x111215, 0.85);
  const brass = swatch(0xc9a227, 0.28, 0.9);
  const [w, c] = [DW - 0.008, DW / 2];
  for (const s of [-1, 1]) {
    b.box(0.095, 2.096, 0.05, alu, c + s * (w / 2 - 0.0475), 1.054, 0, 0.004);
    b.box(0.012, 1.72, 0.022, gasket, c + s * (w / 2 - 0.099), 1.14, 0, 0);
  }
  b.box(w - 0.19, 0.1, 0.05, alu, c, 2.052, 0, 0.004);
  b.box(w - 0.19, 0.26, 0.05, alu, c, 0.136, 0, 0.004);
  for (const s of [-1, 1]) {
    b.box(w - 0.24, 0.2, 0.003, swatch(0xb4b9c1, 0.35, 0.9), c, 0.136, s * 0.026, 0); // kick plate
    // brass pull bar on two posts
    b.cyl(0.0125, 0.0125, 0.52, brass, DW - 0.075, 1.05, s * 0.07, 'y', 20);
    for (const y of [0.85, 1.25]) b.cyl(0.008, 0.008, 0.05, brass, DW - 0.075, y, s * 0.047, 'z', 14);
    for (const y of [0.79, 1.31]) b.add(new THREE.SphereGeometry(0.0125, 16, 10), brass, DW - 0.075, y, s * 0.07);
    b.cyl(0.017, 0.017, 0.006, brass, DW - 0.045, 0.92, s * 0.027, 'z', 24);
    b.box(0.003, 0.011, 0.002, gasket, DW - 0.045, 0.918, s * 0.0305, 0);
  }
  for (const y of [0.25, 1.05, 1.9]) b.cyl(0.009, 0.009, 0.1, swatch(0xb4b9c1, 0.32, 0.9), 0.004, y, -0.03, 'y', 14);
  const leafMesh = b.build(true);
  leafMesh.raycast = () => undefined;
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.19, 1.74, 0.01), new THREE.MeshStandardMaterial({ color: 0xcfe8f5, roughness: 0.05, transparent: true, opacity: 0.16, depthWrite: false }));
  glass.position.set(c, 1.134, 0);
  glass.raycast = () => undefined;
  leaf.add(leafMesh, glass);
  // shop bell on a leaf spring above the door
  const s = p.b;
  s.tube([[0.3, 2.3, maxZ - 0.002], [0.3, 2.31, maxZ - 0.05], [0.3, 2.27, maxZ - 0.11], [0.3, 2.235, maxZ - 0.12]], 0.003, brass, 18, 6);
  s.add(lathe([[0.034, 0], [0.036, 0.002], [0.026, 0.02], [0.021, 0.042], [0.01, 0.052], [0, 0.053]], 28), brass, 0.3, 2.182, maxZ - 0.12);
  s.add(new THREE.SphereGeometry(0.008, 14, 10), swatch(0x6d5415, 0.4, 0.8), 0.3, 2.182, maxZ - 0.12);
  s.box(0.03, 0.05, 0.004, brass, 0.3, 2.3, maxZ - 0.002, 0.001);
  return pivot;
}

/** Things on the walls that make it a workplace: clock, sockets with conduit, cable hooks, posters, air conditioning. */
function wallFittings(kit: ShopKit, p: ShopPens): (minutes: number) => void {
  const { b, prints } = p;
  const white = swatch(0xeceae3, 0.42);
  const pvc = swatch(0xa9aeb2, 0.5);
  const dark = swatch(0x17181b, 0.6);
  // clock above the pegboard
  const [cx, cy, cz] = [-0.55, 2.53, minZ];
  b.add(lathe([[0.15, 0], [0.158, 0.004], [0.158, 0.03], [0.15, 0.036], [0.143, 0.034], [0.143, 0.012]], 56), swatch(0x24272d, 0.35, 0.3), cx, cy, cz, Math.PI / 2);
  prints.face('clock', 200, 200, (g, w) => {
    const c = w / 2;
    g.fillStyle = '#fbfaf5'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#1a1c20';
    for (let i = 0; i < 60; i++) { const a = (i / 60) * 6.2832; g.lineWidth = i % 5 ? 1.5 : 5; g.beginPath(); g.moveTo(c + Math.cos(a) * 94, c + Math.sin(a) * 94); g.lineTo(c + Math.cos(a) * (i % 5 ? 88 : 82), c + Math.sin(a) * (i % 5 ? 88 : 82)); g.stroke(); }
    g.fillStyle = '#1a1c20'; font(g, 23); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 1; i <= 12; i++) { const a = (i / 12) * 6.2832 - Math.PI / 2; g.fillText(String(i), c + Math.cos(a) * 66, c + Math.sin(a) * 66 + 1); }
    g.fillStyle = '#d9822b'; font(g, 11); g.fillText('BOLT & BYTE', c, c + 34);
  }, 0.286, 0.286, cx, cy, cz + 0.013, { round: true });
  const hand = (len: number, w: number, z: number): THREE.Mesh => {
    const h = new Builder().box(w, len, 0.0015, dark, 0, len / 2 - 0.018, 0, 0).build();
    h.position.set(cx, cy, cz + z);
    h.castShadow = false;
    kit.group.add(h);
    return h;
  };
  const [hour, minute] = [hand(0.092, 0.008, 0.018), hand(0.128, 0.005, 0.021)];
  b.cyl(0.006, 0.006, 0.012, swatch(0xd9822b, 0.4), cx, cy, cz + 0.02, 'z', 18);
  const setClock = (minutes: number): void => {
    hour.rotation.z = -((minutes % 720) / 720) * Math.PI * 2;
    minute.rotation.z = -((minutes % 60) / 60) * Math.PI * 2;
  };
  setClock(9 * 60);
  // conduit from the ceiling to double sockets
  for (const [x, y] of [[0.4, 1.3], [-1.47, 1.3]] as const) {
    b.cyl(0.011, 0.011, height - 0.05 - y, pvc, x, (height - 0.05 + y) / 2, minZ + 0.016, 'y', 16);
    for (const cy2 of [y + 0.35, y + 0.95]) {
      b.add(new THREE.TorusGeometry(0.0125, 0.0025, 6, 18), pvc, x, cy2, minZ + 0.016, Math.PI / 2);
      b.box(0.04, 0.012, 0.006, pvc, x, cy2, minZ + 0.003, 0.001);
    }
    b.box(0.15, 0.082, 0.036, white, x, y - 0.03, minZ + 0.018, 0.006);
    for (const s of [-1, 1]) {
      const sx = x + s * 0.036;
      b.add(lathe([[0.0215, 0.001], [0.0225, 0.003], [0.025, 0.003], [0.026, 0]].reverse() as Pt[], 28), white, sx, y - 0.03, minZ + 0.036, Math.PI / 2);
      b.cyl(0.0212, 0.0212, 0.001, swatch(0xc9c6bd, 0.6), sx, y - 0.03, minZ + 0.0362, 'z', 28);
      for (const q of [-1, 1]) b.cyl(0.0026, 0.0026, 0.0012, dark, sx + q * 0.0095, y - 0.03, minZ + 0.0366, 'z', 12);
      for (const q of [-1, 1]) b.box(0.005, 0.002, 0.0014, swatch(0xc4c9d0, 0.3, 0.9), sx, y - 0.03 + q * 0.019, minZ + 0.0366, 0);
    }
  }
  // hanging cable coils on a hook rail between organizer and pegboard
  const hx = -1.62;
  b.box(0.05, 0.9, 0.012, swatch(0xa9713f, 0.5), hx, 1.9, minZ + 0.006, 0.003);
  ([[2.28, 0x1b1b1f, 0.0042], [1.98, 0x2f6fb5, 0.0032], [1.68, 0xd9822b, 0.0036]] as const).forEach(([y, color, r]) => {
    b.tube([[hx, y, minZ + 0.012], [hx, y - 0.004, minZ + 0.05], [hx, y + 0.012, minZ + 0.062]], 0.0045, swatch(0xc4c9d0, 0.3, 0.9), 12, 8);
    for (let i = 0; i < 6; i++) b.add(new THREE.TorusGeometry(0.075 + (i % 3) * 0.004, r, 6, 36).scale(0.92, 1.18, 1), swatch(color, 0.55), hx + ((i * 5) % 3) * 0.002 - 0.002, y - 0.089 - (i % 3) * 0.004, minZ + 0.022 + i * r * 1.5);
    b.box(0.02, 0.03, r * 13, dark, hx, y - 0.175, minZ + 0.034, 0.002);
  });
  // framed beep-code chart and calendar on the left wall
  const framed = (key: string, w: number, h: number, y: number, z: number, pw: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): void => {
    const f = swatch(0x24272d, 0.4);
    for (const s of [-1, 1]) {
      b.box(0.02, 0.022, w + 0.022, f, minX + 0.01, y + s * (h / 2), z, 0.003);
      b.box(0.02, h, 0.022, f, minX + 0.01, y, z + s * (w / 2), 0.003);
    }
    prints.face(key, pw, Math.round((pw * h) / w), draw, w, h, minX + 0.007, y, z, { ry: Math.PI / 2 });
  };
  framed('beeps', 0.62, 0.8, 1.98, -2.85, 232, (g, w, h) => {
    g.fillStyle = '#10261f'; g.fillRect(0, 0, w, h); g.fillStyle = '#7cfc9a'; g.textBaseline = 'middle'; g.textAlign = 'left';
    font(g, 27, '900'); g.fillText('BEEP CODES', 16, 30); g.fillRect(16, 48, w - 32, 2);
    const rows: [string, string][] = [['.', 'all fine'], ['..', 'memory check'], ['...', 'no memory'], ['- ..', 'graphics card'], ['- ...', 'display error'], ['-----', 'overheating'], ['(quiet)', 'check power']];
    rows.forEach(([code, what], i) => {
      const y = 74 + i * 31;
      let x = 18;
      if (code.startsWith('(')) { font(g, 14, 'normal'); g.fillStyle = '#7cfc9a'; g.fillText('no beep', x, y); } else for (const c of code) { g.fillStyle = '#ffd23a'; if (c === '.') { g.beginPath(); g.arc(x + 5, y, 5, 0, 7); g.fill(); x += 15; } else if (c === '-') { g.fillRect(x, y - 4, code.length > 4 && code[1] === '-' ? 10 : 24, 8); x += code[1] === '-' ? 14 : 30; } }
      g.fillStyle = '#e4f5ea'; font(g, 16); g.fillText(what, 104, y);
    });
  });
  framed('esd', 0.3, 0.4, 1.7, 0.66, 150, (g, w, h) => {
    g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#16181c'; g.beginPath(); g.moveTo(w / 2, 14); g.lineTo(w - 26, 100); g.lineTo(26, 100); g.fill();
    g.fillStyle = '#f2c230'; font(g, 62, '900'); g.textAlign = 'center'; g.fillText('!', w / 2, 92); g.fillStyle = '#16181c'; font(g, 21, '900'); g.fillText('STATIC', w / 2, 130); g.fillText('KILLS CHIPS', w / 2, 152); font(g, 14); g.fillText('Wear your strap.', w / 2, 178);
  });
  // split air conditioner above the shelves
  const ac: Pt[] = [[0, 0.02], [0.05, 0], [0.13, 0.012], [0.2, 0.075], [0.212, 0.15], [0.205, 0.27], [0.17, 0.295], [0, 0.295]];
  const az = -0.1;
  b.add(extrude(ac, 0.9, { bevel: 0.006 }), white, maxX, 2.42, az, 0, Math.PI);
  b.box(0.012, 0.004, 0.86, swatch(0xc3c1ba, 0.6), maxX - 0.208, 2.54, az, 0);
  b.box(0.075, 0.004, 0.8, swatch(0x2a2d33, 0.7), maxX - 0.166, 2.4585, az, 0, 0, 0, -0.73);
  b.box(0.05, 0.006, 0.8, white, maxX - 0.18, 2.452, az, 0.002, 0, 0, -0.35);
  for (let i = 0; i < 22; i++) b.box(0.12, 0.002, 0.006, swatch(0x8f8d86, 0.7), maxX - 0.1, 2.7155, az - 0.4 + i * 0.038, 0);
  prints.face('ac', 56, 26, (g, w, h) => { g.fillStyle = '#20242a'; g.fillRect(0, 0, w, h); g.fillStyle = '#7fe3ff'; font(g, 20, 'bold', 'monospace'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('21\u00b0', w / 2, h / 2 + 1); }, 0.05, 0.023, maxX - 0.2145, 2.6, az + 0.34, { ry: -Math.PI / 2, lit: true });
  b.cyl(0.018, 0.018, height - 2.7, white, maxX - 0.03, (height + 2.7) / 2, az - 0.36, 'y', 16);
  return setClock;
}

export interface Shell {
  windowMat: THREE.MeshStandardMaterial;
  doorPivot: THREE.Group;
  /** Turns the hands of the wall clock (game minutes since midnight). */
  setClock: (minutes: number) => void;
}

export function buildShell(kit: ShopKit, p: ShopPens): Shell {
  floorsAndCeiling(kit, p);
  walls(kit, p);
  storefront(kit, p);
  const setClock = wallFittings(kit, p);
  return { windowMat: sideWindow(kit, p), doorPivot: door(kit, p), setClock };
}
