import * as THREE from 'three';
import { SHELF, SURFACE_Y } from '../data/shopLayout';
import type { Aabb, Surface } from '../sim/world/placement';
import type { Collider } from './player';

/** World unit: 1 = 1 meter. */
export interface ShopInteractable {
  id: string;
  name: string;
  object: THREE.Object3D;
}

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

export const ROOM = { minX: -4, maxX: 4, minZ: -3.5, maxZ: 3.5, height: 3 };

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeat[0], repeat[1]);
  }
  return t;
}

function mat(color: number, rough = 0.8, metal = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

function poster(w: number, h: number, draw: (g: CanvasRenderingContext2D, cw: number, ch: number) => void): THREE.Mesh {
  const cw = 256;
  const ch = Math.round((256 * h) / w);
  const tex = canvasTexture(cw, ch, (g) => draw(g, cw, ch));
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
}

export function buildShop(): Shop {
  const group = new THREE.Group();
  const colliders: Collider[] = [];
  const blockers: Aabb[] = [];
  const surfaces: Surface[] = [];
  const interactables: ShopInteractable[] = [];
  const occluders: THREE.Object3D[] = [];

  interface BoxOpts {
    collide?: boolean;
    block?: boolean;
    surface?: string;
    cast?: boolean;
    parent?: THREE.Object3D;
    occlude?: boolean;
  }
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, o: BoxOpts = {}): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = o.cast ?? true;
    mesh.receiveShadow = true;
    (o.parent ?? group).add(mesh);
    if (o.collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    if (o.collide || o.block || o.surface) {
      blockers.push({ min: { x: x - w / 2, y: y - h / 2, z: z - d / 2 }, max: { x: x + w / 2, y: y + h / 2, z: z + d / 2 } });
    }
    if (o.surface) surfaces.push({ id: o.surface, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y: y + h / 2 });
    if (o.occlude !== false) occluders.push(mesh);
    return mesh;
  };

  const { minX, maxX, minZ, maxZ, height } = ROOM;
  const W = maxX - minX;
  const D = maxZ - minZ;

  // Floor: wooden planks
  const floorTex = canvasTexture(512, 512, (g) => {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = `hsl(28, 32%, ${38 + Math.random() * 10}%)`;
      g.fillRect(0, i * 64, 512, 62);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(0, i * 64 + 62, 512, 2);
      g.fillRect(Math.random() * 400, i * 64, 2, 64);
    }
  }, [W / 2, D / 2]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  surfaces.push({ id: 'floor', minX: minX + 0.05, maxX: maxX - 0.05, minZ: minZ + 0.05, maxZ: maxZ - 0.05, y: 0 });

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(0xe9e6df, 0.95));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = height;
  group.add(ceiling);

  // Walls
  const wallMat = mat(0x8fa3b0, 0.9);
  const t = 0.2;
  const wo = { collide: true, cast: false } as const;
  box(W + t * 2, height, t, 0, height / 2, minZ - t / 2, wallMat, wo);
  box(W + t * 2, height, t, 0, height / 2, maxZ + t / 2, wallMat, wo);
  box(t, height, D, minX - t / 2, height / 2, 0, wallMat, wo);
  box(t, height, D, maxX + t / 2, height / 2, 0, wallMat, wo);
  box(W, 0.12, 0.04, 0, 0.06, minZ + 0.02, mat(0xdddddd), { cast: false });

  // Sign
  const signTex = canvasTexture(512, 128, (g) => {
    g.fillStyle = '#15171c';
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#ffb347';
    g.lineWidth = 6;
    g.strokeRect(6, 6, 500, 116);
    g.fillStyle = '#ffb347';
    g.font = 'bold 64px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('BOLT & BYTE', 256, 68);
  });
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.6), new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.5 }));
  sign.position.set(0, 2.2, minZ + 0.03);
  group.add(sign);

  // Posters & whiteboard (life)
  const p1 = poster(0.6, 0.85, (g, w, h) => {
    g.fillStyle = '#1b2a49'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffb347'; g.font = 'bold 34px system-ui'; g.textAlign = 'center';
    g.fillText('HAVE YOU', w / 2, 60); g.fillText('TRIED', w / 2, 100); g.fillText('TURNING IT', w / 2, 140); g.fillText('OFF AND ON?', w / 2, 180);
    g.fillStyle = '#e8e8ee'; g.fillRect(w / 2 - 30, 215, 60, 60); g.fillStyle = '#1b2a49'; g.fillRect(w / 2 - 5, 225, 10, 25);
  });
  p1.position.set(-3.9, 1.7, 2.9);
  p1.rotation.y = Math.PI / 2;
  group.add(p1);
  const p2 = poster(0.9, 0.6, (g, w, h) => {
    g.fillStyle = '#0d3b2e'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#7CFC9a'; g.font = 'bold 30px monospace'; g.textAlign = 'left';
    ['> POST ... OK', '> RAM ... OK', '> GPU ... ???', '> BEEP BEEP BEEP'].forEach((l, i) => g.fillText(l, 14, 50 + i * 42));
  });
  p2.position.set(-3.9, 1.8, -2.6);
  p2.rotation.y = Math.PI / 2;
  group.add(p2);
  const wb = poster(1.4, 0.9, (g, w, h) => {
    g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2a5db0'; g.font = 'bold 22px system-ui'; g.textAlign = 'left';
    g.fillText('TODAY', 12, 30); g.fillStyle = '#333'; g.font = '18px system-ui';
    ['[ ] Open shop 09:00', '[ ] Fix customer PCs', '[ ] Order parts', '[ ] Tidy cables!'].forEach((l, i) => g.fillText(l, 12, 62 + i * 30));
  });
  wb.position.set(3.2, 1.7, maxZ - 0.03);
  wb.rotation.y = Math.PI;
  group.add(wb);

  // Counter
  const counter = new THREE.Group();
  group.add(counter);
  box(2.6, 0.95, 0.7, -1.5, 0.475, 0.8, mat(0x4a3b32, 0.7), { collide: true, parent: counter });
  box(2.7, 0.06, 0.8, -1.5, 0.98, 0.8, mat(0xcfc8bd, 0.35), { collide: true, surface: 'counter', cast: false, parent: counter });
  interactables.push({ id: 'counter', name: 'Customer counter', object: counter });

  // Workbench
  const bench = new THREE.Group();
  group.add(bench);
  box(3.0, 0.06, 0.9, 2.0, 0.9, -3.0, mat(0x2f343b, 0.4, 0.2), { collide: true, surface: 'bench', parent: bench });
  box(2.9, 0.84, 0.8, 2.0, 0.42, -3.0, mat(0x5b4636, 0.8), { collide: true, parent: bench });
  box(0.5, 0.02, 0.36, 1.3, 0.94, -2.85, mat(0x9aa0a8, 0.35, 0.6), { surface: 'tray', cast: false, parent: bench });
  const lampMat = mat(0x222222, 0.5, 0.6);
  box(0.16, 0.02, 0.16, 0.8, 0.94, -3.1, lampMat, { block: true, parent: bench });
  box(0.02, 0.45, 0.02, 0.8, 1.17, -3.1, lampMat, { block: true, parent: bench });
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.14, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xffb347, emissiveIntensity: 1.2, side: THREE.DoubleSide }));
  shade.position.set(0.9, 1.42, -3.05);
  shade.rotation.z = 0.5;
  bench.add(shade);
  const lamp = new THREE.PointLight(0xffc27a, 10, 5, 1.8);
  lamp.position.set(0.95, 1.3, -3.0);
  bench.add(lamp);
  interactables.push({ id: 'workbench', name: 'Workbench', object: bench });

  // Test station
  const testStation = new THREE.Group();
  group.add(testStation);
  box(2.0, 0.06, 0.8, -2.6, 0.9, -3.05, mat(0x2f343b, 0.4, 0.2), { collide: true, surface: 'test', parent: testStation });
  box(1.9, 0.84, 0.7, -2.6, 0.42, -3.05, mat(0x5b4636, 0.8), { collide: true, parent: testStation });
  box(0.6, 0.36, 0.03, -2.6, 1.2, -3.2, mat(0x0b0d10, 0.3), { block: true, parent: testStation });
  box(0.04, 0.18, 0.04, -2.6, 0.99, -3.2, mat(0x111111), { block: true, parent: testStation });
  interactables.push({ id: 'test-station', name: 'Test station', object: testStation });

  // Open shelves along the right wall
  const shelfMetal = mat(0x6d747d, 0.45, 0.5);
  const shelfColors = [0x6b7f95, 0xa0a66b, 0xb5785b, 0x7d6b95];
  SHELF.zs.forEach((z, s) => {
    colliders.push({ minX: SHELF.x - 0.25, maxX: SHELF.x + 0.25, minZ: z - 0.58, maxZ: z + 0.58 });
    box(0.03, 2.0, 1.12, maxX - 0.015, 1.0, z, shelfMetal, { block: true });
    box(0.5, 2.0, 0.03, SHELF.x, 1.0, z - 0.545, shelfMetal, { block: true });
    box(0.5, 2.0, 0.03, SHELF.x, 1.0, z + 0.545, shelfMetal, { block: true });
    SHELF.levelY.forEach((ly, l) => {
      box(0.5, 0.04, 1.12, SHELF.x - 0.0, ly - 0.02, z, mat(0x9aa0a8, 0.4, 0.5), { surface: `shelf-${s}-${l}`, cast: false });
    });
    box(0.5, 0.04, 1.12, SHELF.x, 1.98, z, shelfMetal, { block: true, cast: false });
    // a little static stock at the back of two levels for visual interest (counted as blockers)
    for (const [l, off] of [[1, 0.38], [3, -0.38]] as const) {
      const c = shelfColors[(s + l) % shelfColors.length]!;
      box(0.2, 0.2, 0.28, SHELF.x + 0.12, SHELF.levelY[l]! + 0.1, z + off, mat(c, 0.9), { block: true, cast: false });
    }
  });

  // Shop computer desk
  const pc = new THREE.Group();
  group.add(pc);
  box(0.8, 0.06, 1.4, minX + 0.45, 0.8, 2.0, mat(0xcfc8bd, 0.4), { collide: true, surface: 'desk', parent: pc });
  box(0.7, 0.76, 1.3, minX + 0.45, 0.38, 2.0, mat(0x3b3f46, 0.7), { collide: true, parent: pc });
  box(0.04, 0.38, 0.62, minX + 0.2, 1.1, 2.0, mat(0x0b0d10, 0.3), { block: true, parent: pc });
  interactables.push({ id: 'shop-computer', name: 'Shop computer', object: pc });

  // Clutter: stool by the bench, bin, stacked crates, plant
  box(0.35, 0.05, 0.35, 0.1, 0.5, -2.3, mat(0x2d6a4f, 0.7), { block: true });
  for (const [dx, dz] of [[-0.12, -0.12], [0.12, -0.12], [-0.12, 0.12], [0.12, 0.12]] as const) box(0.04, 0.5, 0.04, 0.1 + dx, 0.25, -2.3 + dz, shelfMetal, { block: true, cast: false });
  const bin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.17, 0.45, 16), mat(0x555a62, 0.6, 0.3));
  bin.position.set(-3.6, 0.225, 0.2);
  bin.castShadow = true;
  group.add(bin);
  occluders.push(bin);
  colliders.push({ minX: -3.8, maxX: -3.4, minZ: 0, maxZ: 0.4 });
  blockers.push({ min: { x: -3.8, y: 0, z: 0 }, max: { x: -3.4, y: 0.45, z: 0.4 } });
  box(0.6, 0.4, 0.5, 3.4, 0.2, 2.9, mat(0x8a6a43, 0.9), { collide: true });
  box(0.55, 0.35, 0.45, 3.4, 0.575, 2.9, mat(0x9b7a50, 0.9), { block: true });
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.28, 12), mat(0xb5651d, 0.8));
  pot.position.set(-3.55, 0.14, 3.2);
  group.add(pot);
  const leaves = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 1), mat(0x2e8b57, 0.9));
  leaves.position.set(-3.55, 0.55, 3.2);
  leaves.castShadow = true;
  group.add(leaves);
  colliders.push({ minX: -3.75, maxX: -3.35, minZ: 3.0, maxZ: 3.4 });
  blockers.push({ min: { x: -3.75, y: 0, z: 3.0 }, max: { x: -3.35, y: 0.85, z: 3.4 } });

  // Door with hinge pivot (swings inward) and a little bell
  const doorPivot = new THREE.Group();
  doorPivot.position.set(1.95, 0, maxZ - 0.04);
  group.add(doorPivot);
  const door = new THREE.Group();
  doorPivot.add(door);
  box(1.1, 2.1, 0.08, 0.55, 1.05, 0, mat(0x5a3a2a, 0.6), { cast: false, parent: door });
  box(0.06, 0.06, 0.1, 0.1, 1.0, -0.06, mat(0xc9a227, 0.3, 0.9), { cast: false, parent: door });
  box(1.1, 0.5, 0.02, 0.55, 1.5, 0.05, mat(0xbfe3ff, 0.1), { cast: false, parent: door, occlude: false });
  const bell = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.08, 12), mat(0xc9a227, 0.3, 0.9));
  bell.position.set(2.5, 2.15, maxZ - 0.15);
  bell.rotation.x = Math.PI;
  group.add(bell);
  interactables.push({ id: 'door', name: 'Front door', object: doorPivot });

  // Delivery mat
  const matTex = canvasTexture(256, 128, (g) => {
    g.fillStyle = '#c0392b';
    g.fillRect(0, 0, 256, 128);
    g.fillStyle = '#fff';
    g.font = 'bold 34px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('DELIVERIES', 128, 64);
  });
  const mate = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshStandardMaterial({ map: matTex, roughness: 1 }));
  mate.rotation.x = -Math.PI / 2;
  mate.position.set(0.9, 0.01, 2.8);
  mate.receiveShadow = true;
  group.add(mate);

  // Window (left wall)
  const windowMat = new THREE.MeshStandardMaterial({ color: 0xbfe3ff, emissive: 0xbfe3ff, emissiveIntensity: 0.9 });
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), windowMat);
  win.rotation.y = Math.PI / 2;
  win.position.set(minX + 0.02, 1.6, -0.6);
  group.add(win);
  const frameMat = mat(0xf1f1f1, 0.5);
  box(0.06, 0.06, 1.9, minX + 0.04, 2.23, -0.6, frameMat, { cast: false, occlude: false });
  box(0.06, 0.06, 1.9, minX + 0.04, 0.97, -0.6, frameMat, { cast: false, occlude: false });
  box(0.06, 1.2, 0.06, minX + 0.04, 1.6, -1.5, frameMat, { cast: false, occlude: false });
  box(0.06, 1.2, 0.06, minX + 0.04, 1.6, 0.3, frameMat, { cast: false, occlude: false });
  box(0.06, 1.2, 0.04, minX + 0.04, 1.6, -0.6, frameMat, { cast: false, occlude: false });

  // Lights
  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x8a7560, 1.0);
  group.add(hemi);
  for (const [x, z] of [[-1.5, 0], [1.8, 0.5]] as const) {
    const panel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.04, 0.4), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff2d6, emissiveIntensity: 2 }));
    panel.position.set(x, height - 0.03, z);
    group.add(panel);
    const pl = new THREE.PointLight(0xfff0d8, 14, 10, 1.6);
    pl.position.set(x, height - 0.3, z);
    group.add(pl);
  }
  const sun = new THREE.DirectionalLight(0xfff1d6, 2.6);
  sun.position.set(-8, 5, -1);
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 20 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  group.add(sun, sun.target);

  return { group, colliders, blockers, surfaces, interactables, occluders, sun, hemi, windowMat, doorPivot };
}

export { SURFACE_Y };
