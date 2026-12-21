import * as THREE from 'three';
import { SURFACE_Y } from '../data/shopLayout';
import type { Aabb, Surface } from '../sim/world/placement';
import type { Collider } from './player';
import { canvasTexture, glow, mat, ShopKit, texMat, type ShopInteractable } from './shopKit';
import { ROOM } from './shopRoom';
import { buildSalesFloor, salesFloorMaterial } from './shopSales';
import { buildWorkshop } from './shopWork';

export type { ShopInteractable };
export { ROOM };

/** World unit: 1 = 1 meter. */
export interface Shop {
  group: THREE.Group;
  /** 2D collision for the player. */
  colliders: Collider[];
  /** 3D volumes items cannot be placed into. */
  blockers: Aabb[];
  /** Horizontal rectangles items can rest on. */
  surfaces: Surface[];
  interactables: ShopInteractable[];
  /** Meshes that only block the interaction ray. */
  occluders: THREE.Object3D[];
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  windowMat: THREE.MeshStandardMaterial;
  doorPivot: THREE.Group;
}

export function buildShop(): Shop {
  const kit = new ShopKit();
  const { group, interactables } = kit;
  const { minX, maxX, minZ, maxZ, height, counterZ } = ROOM;
  const W = maxX - minX;
  const t = 0.2;
  const wo = { cast: false } as const;

  // Floors: dark workshop tiles behind the counter, grey herringbone on the sales floor
  const workTex = canvasTexture(256, 256, (g) => {
    g.fillStyle = '#3a3f46'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = '#2a2e34'; g.lineWidth = 3;
    for (let i = 0; i <= 256; i += 128) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 256); g.moveTo(0, i); g.lineTo(256, i); g.stroke(); }
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(255,255,255,${Math.random() * 0.05})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  }, [W / 1.2, (counterZ - minZ) / 1.2]);
  const addFloor = (m: THREE.Material, z0: number, z1: number): void => {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(W, z1 - z0), m);
    f.rotation.x = -Math.PI / 2;
    f.position.set(0, 0, (z0 + z1) / 2);
    f.receiveShadow = true;
    group.add(f);
  };
  addFloor(new THREE.MeshStandardMaterial({ map: workTex, roughness: 0.55 }), minZ, counterZ);
  addFloor(salesFloorMaterial(), counterZ, maxZ);
  kit.surfaces.push({ id: 'floor', minX: minX + 0.05, maxX: maxX - 0.05, minZ: minZ + 0.05, maxZ: maxZ - 0.05, y: 0 });

  // Hazard line where the staff area begins
  const hz = canvasTexture(128, 16, (g) => {
    g.fillStyle = '#f1c40f'; g.fillRect(0, 0, 128, 16);
    g.fillStyle = '#15171c';
    for (let i = -16; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 16); g.lineTo(i + 16, 16); g.lineTo(i + 32, 0); g.lineTo(i + 16, 0); g.fill(); }
  }, [W * 2, 1]);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.12), new THREE.MeshStandardMaterial({ map: hz, roughness: 0.8 }));
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.004, counterZ - 0.5);
  group.add(line);

  // Ceiling + exposed beams + LED panels
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, maxZ - minZ), mat(0xe9e6df, 0.95));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, height, (minZ + maxZ) / 2);
  group.add(ceiling);
  const beam = mat(0x2a2d33, 0.6, 0.3);
  const panelMat = glow(0xfff2d6, 2);
  for (const z of [-2.8, -0.9, 1.0, 3.0, 5.0]) kit.box(W, 0.18, 0.14, 0, height - 0.09, z, beam, wo);
  for (const z of [-2.0, 0.0, 2.0, 4.0]) for (const x of [-2, 2]) kit.box(1.2, 0.04, 0.4, x, height - 0.03, z, panelMat, { cast: false, occlude: false });
  kit.box(W, 0.05, 0.05, 0, height - 0.03, minZ + 0.1, glow(0x35d0c0, 1.6), { cast: false, occlude: false });

  // Walls: green workshop, light sales floor
  const green = mat(0x4b7566, 0.9);
  const light = mat(0xdfe3e6, 0.9);
  const base = mat(0x2a2d33, 0.7);
  const cz = (counterZ + 0.0 + minZ) / 2;
  const workLen = counterZ - minZ;
  const salesLen = maxZ - counterZ;
  kit.box(W + t * 2, height, t, 0, height / 2, minZ - t / 2, green, { collide: true, cast: false });
  for (const sx of [minX - t / 2, maxX + t / 2]) {
    kit.box(t, height, workLen, sx, height / 2, cz, green, { collide: true, cast: false });
    kit.box(t, height, salesLen, sx, height / 2, counterZ + salesLen / 2, light, { collide: true, cast: false });
  }
  kit.box(W, 0.12, 0.04, 0, 0.06, minZ + 0.02, base, wo);

  // Storefront: low wall, big glass, header; the door sits in the middle
  const dw = 1.1;
  for (const sx of [-1, 1]) {
    const cx = sx * ((W / 2 + dw / 2) / 2);
    const len = W / 2 - dw / 2;
    kit.box(len, 0.9, t, cx, 0.45, maxZ + t / 2, light, wo);
    kit.box(len, 0.5, t, cx, height - 0.25, maxZ + t / 2, light, wo);
    kit.box(len, 1.6, 0.02, cx, 1.7, maxZ + 0.02, new THREE.MeshStandardMaterial({ color: 0xcfe8f5, roughness: 0.05, transparent: true, opacity: 0.18, depthWrite: false }), { cast: false, occlude: false });
    for (let k = 0; k <= 3; k++) kit.box(0.05, 1.6, 0.06, sx * (dw / 2 + (k * len) / 3), 1.7, maxZ + 0.03, base, wo);
  }
  kit.box(dw + 0.1, 0.9, t, 0, 2.55, maxZ + t / 2, light, wo);
  kit.colliders.push({ minX: minX - t, maxX: maxX + t, minZ: maxZ, maxZ: maxZ + t });

  // Counter: wooden front with the logo, bright top, staff-side shelf
  const counter = new THREE.Group();
  group.add(counter);
  const cLen = 5.2;
  const cx0 = minX + cLen / 2;
  kit.box(cLen, 0.95, 0.7, cx0, 0.475, counterZ, mat(0x4a3b32, 0.7), { collide: true, parent: counter });
  kit.box(cLen + 0.1, 0.06, 0.8, cx0, 0.98, counterZ, mat(0xe3ded4, 0.35), { collide: true, surface: 'counter', cast: false, parent: counter });
  kit.box(cLen, 0.04, 0.05, cx0, 0.4, counterZ - 0.375, base, { cast: false, parent: counter });
  const front = canvasTexture(512, 128, (g) => {
    g.fillStyle = '#2a211c'; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#ffb347'; g.font = 'bold 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('SERVICE & REPAIR', 256, 50);
    g.fillStyle = '#9fb3bd'; g.font = '24px system-ui, sans-serif';
    g.fillText('drop off your PC here', 256, 98);
  });
  kit.plane(2.4, 0.6, -1.5, 0.55, counterZ + 0.356, texMat(front, 0.8), 0);
  // point-of-sale: terminal with the screen toward the staff, bell, card reader, pen cup
  const posBase = mat(0x2a2d33, 0.5, 0.3);
  kit.box(0.4, 0.03, 0.26, -3.3, 1.025, counterZ + 0.05, posBase, { block: true });
  kit.box(0.04, 0.14, 0.04, -3.3, 1.1, counterZ + 0.05, posBase, { block: true });
  kit.box(0.42, 0.27, 0.025, -3.3, 1.26, counterZ + 0.03, mat(0x0c0d10, 0.4), { block: true });
  kit.box(0.38, 0.23, 0.005, -3.3, 1.26, counterZ + 0.015, glow(0x2ec4ff, 0.9), { occlude: false });
  kit.box(0.12, 0.03, 0.18, -2.75, 1.025, counterZ - 0.1, posBase, { block: true });
  kit.box(0.09, 0.02, 0.06, -2.75, 1.05, counterZ - 0.14, glow(0x3ddc84, 1.2), { occlude: false });
  const bell = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xc9a227, 0.3, 0.9));
  bell.position.set(-0.4, 1.01, counterZ + 0.2);
  counter.add(bell);
  kit.box(0.08, 0.1, 0.08, -3.85, 1.06, counterZ - 0.15, mat(0x3b4a8c, 0.6), { block: true });
  interactables.push({ id: 'counter', name: 'Customer counter', object: counter });

  // Door with hinge pivot (swings inward) and a bell
  const doorPivot = new THREE.Group();
  doorPivot.position.set(-dw / 2, 0, maxZ - 0.04);
  group.add(doorPivot);
  const door = new THREE.Group();
  doorPivot.add(door);
  kit.box(dw, 2.1, 0.06, dw / 2, 1.05, 0, mat(0x2a2d33, 0.5, 0.3), { cast: false, parent: door });
  kit.box(dw - 0.2, 1.5, 0.07, dw / 2, 1.2, 0, new THREE.MeshStandardMaterial({ color: 0xbfe3ff, roughness: 0.05, transparent: true, opacity: 0.35 }), { cast: false, parent: door, occlude: false });
  kit.box(0.04, 0.5, 0.08, dw - 0.08, 1.0, 0, mat(0xc9a227, 0.3, 0.9), { cast: false, parent: door });
  const dbell = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 12), mat(0xc9a227, 0.3, 0.9));
  dbell.position.set(0.3, 2.15, maxZ - 0.15);
  dbell.rotation.x = Math.PI;
  group.add(dbell);
  interactables.push({ id: 'door', name: 'Front door', object: doorPivot });

  // Delivery mat inside the entrance
  const matTex = canvasTexture(256, 128, (g) => {
    g.fillStyle = '#c0392b'; g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#fff'; g.font = 'bold 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('DELIVERIES', 128, 64);
  });
  const mate = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshStandardMaterial({ map: matTex, roughness: 1 }));
  mate.rotation.x = -Math.PI / 2;
  mate.position.set(1.6, 0.01, 5.0);
  mate.receiveShadow = true;
  group.add(mate);

  // Window (left wall, workshop side)
  const windowMat = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, emissive: 0xbfe3ff, emissiveIntensity: 0.9 });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), windowMat);
  win.rotation.y = Math.PI / 2;
  win.position.set(minX + 0.02, 1.6, -0.6);
  group.add(win);
  const frameMat = mat(0xf1f1f1, 0.5);
  const fo = { cast: false, occlude: false } as const;
  kit.box(0.06, 0.06, 1.9, minX + 0.04, 2.23, -0.6, frameMat, fo);
  kit.box(0.06, 0.06, 1.9, minX + 0.04, 0.97, -0.6, frameMat, fo);
  kit.box(0.06, 1.2, 0.06, minX + 0.04, 1.6, -1.5, frameMat, fo);
  kit.box(0.06, 1.2, 0.06, minX + 0.04, 1.6, 0.3, frameMat, fo);
  kit.box(0.06, 1.2, 0.04, minX + 0.04, 1.6, -0.6, frameMat, fo);

  buildSalesFloor(kit);
  buildWorkshop(kit);
  kit.flush();

  // Plant by the door
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.28, 12), mat(0xb5651d, 0.8));
  pot.position.set(-3.5, 0.14, 5.4);
  group.add(pot);
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 1), mat(0x2e8b57, 0.9));
  leaves.position.set(-3.5, 0.58, 5.4);
  leaves.castShadow = true;
  group.add(leaves);
  kit.solid(-3.7, -3.3, 5.2, 5.6, 0.85);

  // Lights
  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x8a7560, 1.0);
  group.add(hemi);
  for (const [x, z] of [[-2, -1.2], [2, -1.2], [-2, 3.2], [2, 3.2]] as const) {
    const pl = new THREE.PointLight(0xfff0d8, 12, 10, 1.6);
    pl.position.set(x, height - 0.3, z);
    group.add(pl);
  }
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sun.position.set(-8, 5, 0);
  sun.target.position.set(0, 0, 1);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 22 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  group.add(sun, sun.target);

  return { group, colliders: kit.colliders, blockers: kit.blockers, surfaces: kit.surfaces, interactables, occluders: kit.occluders, sun, hemi, windowMat, doorPivot };
}

export { SURFACE_Y };
