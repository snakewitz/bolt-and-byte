import * as THREE from 'three';
import { SURFACE_Y } from '../data/shopLayout';
import type { Aabb, Surface } from '../sim/world/placement';
import type { Collider } from './player';
import { Builder } from './models/atlas';
import { buildCounter } from './shopCounter';
import { canvasTexture, ShopKit, type ShopInteractable } from './shopKit';
import { ROOM } from './shopRoom';
import { buildSalesFloor } from './shopSales';
import { PrintSheet, type ShopPens } from './shopShapes';
import { buildShell } from './shopShell';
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
  /** Turns the hands of the wall clock (game minutes since midnight). */
  setClock: (minutes: number) => void;
}

export function buildShop(): Shop {
  const kit = new ShopKit();
  const { group, interactables } = kit;
  const { minX, maxX, height, counterZ } = ROOM;
  const W = maxX - minX;
  // workshop and sales floor are separate meshes, so the half behind the player is not drawn
  const prints = new PrintSheet();
  const pens: ShopPens = { b: new Builder(), loose: new Builder(), prints };
  const salesPens: ShopPens = { b: new Builder(), loose: new Builder(), prints };

  const { windowMat, doorPivot, setClock } = buildShell(kit, pens);

  // Hazard line where the staff area begins
  const hz = canvasTexture(128, 16, (g) => {
    g.fillStyle = '#e8b91a'; g.fillRect(0, 0, 128, 16);
    g.fillStyle = '#1b1d21';
    for (let i = -16; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 16); g.lineTo(i + 16, 16); g.lineTo(i + 32, 0); g.lineTo(i + 16, 0); g.fill(); }
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(60,62,66,${0.1 + (i % 5) * 0.07})`; g.fillRect((i * 37) % 128, (i * 23) % 16, 1 + (i % 4), 1); }
  }, [W * 1.4, 1]);
  const line = new THREE.Mesh(new THREE.PlaneGeometry(W, 0.075), new THREE.MeshStandardMaterial({ map: hz, roughness: 0.7 }));
  line.rotation.x = -Math.PI / 2;
  line.position.set(0, 0.002, counterZ - 0.5);
  line.receiveShadow = true;
  group.add(line);

  // Delivery mat inside the entrance: ribbed carpet with a rubber edge
  const matTex = canvasTexture(512, 256, (g) => {
    g.fillStyle = '#1d1e21'; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#8e2a21'; g.fillRect(14, 14, 484, 228);
    for (let y = 14; y < 242; y += 3) { g.fillStyle = `rgba(0,0,0,${0.08 + ((y * 7) % 5) * 0.03})`; g.fillRect(14, y, 484, 1.3); }
    g.strokeStyle = '#f0e6d4'; g.lineWidth = 5; g.strokeRect(34, 34, 444, 188);
    g.fillStyle = '#f0e6d4'; g.font = '900 60px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('DELIVERIES', 256, 112, 400);
    g.font = 'bold 26px system-ui, sans-serif'; g.fillText('please leave parcels here', 256, 172, 400);
    for (let i = 0; i < 2600; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)'; g.fillRect((i * 97.3) % 512, (i * 53.7) % 256, 1.5, 3); }
  });
  const mate = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.8), new THREE.MeshStandardMaterial({ map: matTex, roughness: 1 }));
  mate.rotation.set(-Math.PI / 2, 0, Math.PI);
  mate.position.set(1.6, 0.006, 5.0);
  mate.receiveShadow = true;
  group.add(mate);

  interactables.push({ id: 'counter', name: 'Customer counter', object: buildCounter(kit, salesPens) });
  interactables.push({ id: 'door', name: 'Front door', object: doorPivot });
  buildSalesFloor(kit, salesPens);
  buildWorkshop(kit, pens);
  prints.flush((g, m, cast) => kit.add(g, m, cast));
  kit.flush();
  salesPens.b.merge(salesPens.loose); // no small stuff there yet
  const loose = pens.loose.build();
  loose.castShadow = false;
  group.add(pens.b.build(), salesPens.b.build(), loose);

  // Lights
  const hemi = new THREE.HemisphereLight(0xdfeaff, 0x8a7560, 1.0);
  group.add(hemi);
  for (const [x, z] of [[-2, -1.2], [2, -1.2], [-2, 3.2], [2, 3.2]] as const) {
    const pl = new THREE.PointLight(0xffeccf, 8, 10, 1.6);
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

  return { group, colliders: kit.colliders, blockers: kit.blockers, surfaces: kit.surfaces, interactables, occluders: kit.occluders, sun, hemi, windowMat, doorPivot, setClock };
}

export { SURFACE_Y };
