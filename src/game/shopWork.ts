import * as THREE from 'three';
import { SHELF } from '../data/shopLayout';
import { canvasTexture, glow, mat, poster, texMat, type ShopKit } from './shopKit';
import { ROOM } from './shopRoom';

/** Everything behind the counter: workbench, test station, tool wall, drawers, shelves, desk. */
export function buildWorkshop(kit: ShopKit): void {
  const { minX, maxX, minZ } = ROOM;
  const { group, interactables } = kit;
  const steel = mat(0x6d747d, 0.45, 0.5);
  const dark = mat(0x2f343b, 0.4, 0.2);
  const black = mat(0x0c0d10, 0.4, 0.2);
  const wood = mat(0x5b4636, 0.8);

  // Workbench: dark top, ESD mat, shelf with towers + LED strip, desk lamp
  const bench = new THREE.Group();
  group.add(bench);
  kit.box(3.0, 0.06, 0.9, 2.0, 0.9, -3.0, dark, { collide: true, surface: 'bench', parent: bench });
  kit.box(2.9, 0.84, 0.8, 2.0, 0.42, -3.0, wood, { collide: true, parent: bench });
  kit.box(1.9, 0.004, 0.7, 2.3, 0.932, -2.97, mat(0x3b6a8c, 0.9), { cast: false, parent: bench });
  kit.box(0.5, 0.02, 0.36, 1.3, 0.94, -2.85, mat(0x9aa0a8, 0.35, 0.6), { surface: 'tray', cast: false, parent: bench });
  const lampMat = mat(0x222222, 0.5, 0.6);
  kit.box(0.16, 0.02, 0.16, 0.8, 0.94, -3.1, lampMat, { block: true, parent: bench });
  kit.box(0.02, 0.45, 0.02, 0.8, 1.17, -3.1, lampMat, { block: true, parent: bench });
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.14, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xffb347, emissiveIntensity: 1.2, side: THREE.DoubleSide }));
  shade.position.set(0.9, 1.42, -3.05);
  shade.rotation.z = 0.5;
  bench.add(shade);
  const lamp = new THREE.PointLight(0xffc27a, 10, 5, 1.8);
  lamp.position.set(0.95, 1.3, -3.0);
  bench.add(lamp);
  interactables.push({ id: 'workbench', name: 'Workbench', object: bench });
  // shelf above the bench with PC towers, boxes and RGB strip
  kit.box(2.9, 0.04, 0.34, 2.0, 2.28, -3.3, steel, { cast: false });
  for (const x of [0.65, 3.35]) kit.box(0.04, 0.5, 0.3, x, 2.5, -3.3, steel, { cast: false });
  const towerMat = mat(0x1d2026, 0.4, 0.4);
  const boxMat = mat(0xb5885b, 0.9);
  for (let k = 0; k < 5; k++) {
    kit.box(0.2, 0.44, 0.32, 0.95 + k * 0.27, 2.52, -3.3, towerMat, { cast: false });
    kit.box(0.015, 0.36, 0.01, 0.95 + k * 0.27 - 0.06, 2.52, -3.135, glow([0x35d0c0, 0xff4d6d, 0x7c5cff][k % 3]!, 1.6), { cast: false, occlude: false });
  }
  for (let k = 0; k < 3; k++) kit.box(0.34, 0.3, 0.26, 2.5 + k * 0.38, 2.45, -3.3, boxMat, { cast: false });
  kit.box(2.8, 0.015, 0.02, 2.0, 2.255, -3.14, glow(0xc04dff, 2), { cast: false, occlude: false });

  // Test station with microscope + soldering station
  const test = new THREE.Group();
  group.add(test);
  kit.box(2.0, 0.06, 0.8, -2.6, 0.9, -3.05, dark, { collide: true, surface: 'test', parent: test });
  kit.box(1.9, 0.84, 0.7, -2.6, 0.42, -3.05, wood, { collide: true, parent: test });
  kit.box(1.9, 0.004, 0.7, -2.6, 0.932, -3.05, mat(0x3b6a8c, 0.9), { cast: false, parent: test });
  kit.box(0.6, 0.36, 0.03, -2.6, 1.2, -3.2, black, { block: true, parent: test });
  kit.box(0.04, 0.18, 0.04, -2.6, 0.99, -3.2, black, { block: true, parent: test });
  interactables.push({ id: 'test-station', name: 'Test station', object: test });
  // microscope on an adjustable stand
  const mx = -3.35;
  kit.box(0.2, 0.03, 0.26, mx, 0.945, -3.1, steel, { block: true });
  kit.box(0.035, 0.45, 0.035, mx - 0.05, 1.17, -3.18, steel, { cast: false });
  kit.box(0.04, 0.04, 0.3, mx - 0.05, 1.38, -3.04, steel, { cast: false });
  kit.box(0.09, 0.15, 0.09, mx - 0.05, 1.3, -2.9, black, { cast: false });
  kit.box(0.025, 0.1, 0.025, mx - 0.07, 1.4, -2.92, black, { cast: false });
  kit.box(0.025, 0.1, 0.025, mx - 0.03, 1.4, -2.92, black, { cast: false });
  // soldering station
  kit.box(0.16, 0.1, 0.18, -3.0, 0.98, -3.15, mat(0x3a3f46, 0.5), { block: true });
  kit.box(0.06, 0.03, 0.02, -3.0, 0.99, -3.05, glow(0xff8a1f, 2), { cast: false, occlude: false });
  kit.box(0.02, 0.02, 0.22, -2.93, 1.05, -3.0, mat(0xb0b4ba, 0.3, 0.9), { cast: false });

  // Tool wall: pegboard with painted outlines + real screwdrivers
  const peg = canvasTexture(512, 320, (g) => {
    g.fillStyle = '#b89a6a'; g.fillRect(0, 0, 512, 320);
    g.fillStyle = 'rgba(70,50,25,0.55)';
    for (let y = 8; y < 320; y += 16) for (let x = 8; x < 512; x += 16) g.fillRect(x, y, 3, 3);
    g.strokeStyle = '#1b1b1b'; g.lineWidth = 3; g.lineCap = 'round';
    const wrench = (x: number): void => { g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 190); g.stroke(); g.beginPath(); g.arc(x, 34, 14, 0, 7); g.stroke(); };
    [40, 80, 120].forEach(wrench);
    g.beginPath(); g.moveTo(190, 40); g.lineTo(215, 130); g.moveTo(240, 40); g.lineTo(215, 130); g.lineTo(215, 200); g.stroke();
    g.strokeRect(290, 40, 60, 110); g.strokeRect(370, 40, 60, 110);
    g.beginPath(); g.arc(300, 240, 36, 0, 7); g.stroke();
    g.strokeRect(370, 210, 100, 70);
  });
  kit.box(1.6, 1.0, 0.03, -0.55, 1.75, minZ + 0.02, texMat(peg, 0.9), { cast: false });
  const handleCols = [0xc0392b, 0x2f6bb0, 0xf1c40f, 0x2e8b57];
  handleCols.forEach((c, i) => {
    kit.box(0.025, 0.07, 0.03, -1.1 + i * 0.1, 1.45, minZ + 0.05, mat(c, 0.5), { cast: false });
    kit.box(0.008, 0.07, 0.01, -1.1 + i * 0.1, 1.375, minZ + 0.05, steel, { cast: false });
  });
  kit.box(0.5, 0.03, 0.12, -0.55, 1.22, minZ + 0.08, steel, { cast: false });

  // Parts-drawer organizer over the test station
  const org = canvasTexture(512, 256, (g) => {
    g.fillStyle = '#2b2f36'; g.fillRect(0, 0, 512, 256);
    const labels = ['M3', 'M2.5', 'M2', 'SATA', 'PASTE', 'WIRE', 'FAN', 'CLIPS', 'STANDOFF', 'JUMPER', 'LED', 'ZIP'];
    const cols = ['#e74c3c', '#f39c12', '#2ecc71', '#3498db', '#9b59b6', '#1abc9c'];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) {
      g.fillStyle = cols[(r + c) % cols.length]!; g.fillRect(c * 85 + 4, r * 64 + 4, 77, 56);
      g.fillStyle = '#f5f5f5'; g.fillRect(c * 85 + 20, r * 64 + 14, 45, 16);
      g.fillStyle = '#222'; g.font = 'bold 11px system-ui'; g.textAlign = 'center'; g.fillText(labels[(r * 6 + c) % labels.length]!, c * 85 + 42, r * 64 + 26);
    }
  });
  kit.box(1.5, 0.75, 0.2, -2.6, 1.95, minZ + 0.1, texMat(org, 0.7), { cast: false });

  // Left wall: plastic drawer tower, red rolling tool chest, shop computer desk, bin
  const tower = canvasTexture(128, 256, (g) => {
    g.fillStyle = '#d8dce0'; g.fillRect(0, 0, 128, 256);
    const cols = ['#ff8a1f', '#2ec4ff', '#7ee081', '#ff4d6d'];
    for (let r = 0; r < 8; r++) { g.fillStyle = cols[r % 4]!; g.fillRect(8, r * 31 + 6, 112, 25); g.fillStyle = '#222'; g.fillRect(48, r * 31 + 12, 32, 6); }
  });
  kit.box(0.5, 1.3, 0.9, minX + 0.3, 0.65, -2.0, texMat(tower, 0.6), { collide: true });
  const chest = canvasTexture(128, 128, (g) => {
    g.fillStyle = '#b3261e'; g.fillRect(0, 0, 128, 128);
    for (let r = 0; r < 4; r++) { g.fillStyle = '#8f1d17'; g.fillRect(6, r * 31 + 4, 116, 25); g.fillStyle = '#d9dde1'; g.fillRect(36, r * 31 + 13, 56, 5); }
  });
  kit.box(0.6, 0.85, 0.7, minX + 0.35, 0.425, -1.0, texMat(chest, 0.5), { collide: true });
  kit.box(0.64, 0.04, 0.74, minX + 0.35, 0.87, -1.0, steel, { cast: false });
  const pc = new THREE.Group();
  group.add(pc);
  kit.box(0.8, 0.06, 1.2, minX + 0.45, 0.8, 0.0, mat(0xcfc8bd, 0.4), { collide: true, surface: 'desk', parent: pc });
  kit.box(0.7, 0.76, 1.1, minX + 0.45, 0.38, 0.0, mat(0x3b3f46, 0.7), { collide: true, parent: pc });
  kit.box(0.04, 0.38, 0.62, minX + 0.2, 1.1, 0.0, black, { block: true, parent: pc });
  interactables.push({ id: 'shop-computer', name: 'Shop computer', object: pc });
  const p2 = poster(0.9, 0.6, (g, w, h) => {
    g.fillStyle = '#0d3b2e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7CFC9a'; g.font = 'bold 30px monospace'; g.textAlign = 'left';
    ['> POST ... OK', '> RAM ... OK', '> GPU ... ???', '> BEEP BEEP BEEP'].forEach((l, i) => g.fillText(l, 14, 50 + i * 42));
  });
  p2.position.set(minX + 0.03, 1.9, -2.6);
  p2.rotation.y = Math.PI / 2;
  group.add(p2);

  // Bin, stool, whiteboard
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.45, 16), mat(0x555a62, 0.6, 0.3));
  bin.position.set(0.2, 0.225, -3.1);
  bin.castShadow = true;
  group.add(bin);
  kit.occluders.push(bin);
  kit.solid(0, 0.4, -3.3, -2.9, 0.45);
  kit.box(0.35, 0.05, 0.35, 0.1, 0.5, -2.3, mat(0x2d6a4f, 0.7), { block: true });
  for (const [dx, dz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]] as const) kit.box(0.04, 0.5, 0.04, 0.1 + dx, 0.25, -2.3 + dz, steel, { block: true, cast: false });
  const wb = poster(1.4, 0.9, (g, w, h) => {
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a5db0'; g.font = 'bold 22px system-ui'; g.textAlign = 'left';
    g.fillText('TODAY', 12, 30); g.fillStyle = '#333'; g.font = '18px system-ui';
    ['[ ] Open shop 09:00', '[ ] Fix customer PCs', '[ ] Order parts', '[ ] Tidy cables!'].forEach((l, i) => g.fillText(l, 12, 62 + i * 30));
  });
  wb.position.set(maxX - 0.03, 1.8, 0.1);
  wb.rotation.y = -Math.PI / 2;
  group.add(wb);

  // Open shelving along the right wall (stock lives here)
  const shelfColors = [0x6b7f95, 0xa0a66b, 0xb5785b, 0x7d6b95];
  SHELF.zs.forEach((z, s) => {
    kit.solid(SHELF.x - 0.25, SHELF.x + 0.25, z - 0.58, z + 0.58, 2.0);
    kit.box(0.03, 2.0, 1.12, maxX - 0.015, 1.0, z, steel, { cast: false });
    kit.box(0.5, 2.0, 0.03, SHELF.x, 1.0, z - 0.545, steel, { cast: false });
    kit.box(0.5, 2.0, 0.03, SHELF.x, 1.0, z + 0.545, steel, { cast: false });
    SHELF.levelY.forEach((ly, l) => kit.box(0.5, 0.04, 1.12, SHELF.x, ly - 0.02, z, mat(0x9aa0a8, 0.4, 0.5), { surface: `shelf-${s}-${l}`, cast: false }));
    kit.box(0.5, 0.04, 1.12, SHELF.x, 1.98, z, steel, { cast: false });
    for (const [l, off] of [[1, 0.38], [3, -0.38]] as const) {
      kit.box(0.2, 0.2, 0.28, SHELF.x + 0.12, SHELF.levelY[l]! + 0.1, z + off, mat(shelfColors[(s + l) % 4]!, 0.9), { block: true, cast: false });
    }
  });
}
