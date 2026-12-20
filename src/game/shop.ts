import * as THREE from 'three';
import type { Collider } from './player';

/** World unit: 1 = 1 meter. Placeholder shop room (replaced by the real one in Phase 1). */
export interface ShopInteractable {
  id: string;
  object: THREE.Object3D;
  prompt: string;
}

export interface Shop {
  group: THREE.Group;
  colliders: Collider[];
  interactables: ShopInteractable[];
  sun: THREE.DirectionalLight;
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

export function buildShop(): Shop {
  const group = new THREE.Group();
  const colliders: Collider[] = [];
  const interactables: ShopInteractable[] = [];

  const box = (
    w: number, h: number, d: number, x: number, y: number, z: number,
    m: THREE.Material, opts: { collide?: boolean; cast?: boolean; parent?: THREE.Object3D } = {},
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = opts.cast ?? true;
    mesh.receiveShadow = true;
    (opts.parent ?? group).add(mesh);
    if (opts.collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    return mesh;
  };

  const { minX, maxX, minZ, maxZ, height } = ROOM;
  const W = maxX - minX;
  const D = maxZ - minZ;

  // Floor: wooden planks
  const floorTex = canvasTexture(512, 512, (g) => {
    for (let i = 0; i < 8; i++) {
      const l = 38 + Math.random() * 10;
      g.fillStyle = `hsl(28, 32%, ${l}%)`;
      g.fillRect(0, i * 64, 512, 62);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.fillRect(0, i * 64 + 62, 512, 2);
      const off = Math.random() * 400;
      g.fillRect(off, i * 64, 2, 64);
    }
  }, [W / 2, D / 2]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.65 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(0xe9e6df, 0.95));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = height;
  group.add(ceiling);

  // Walls (thin boxes; they also act as collision bounds)
  const wallMat = mat(0x8fa3b0, 0.9);
  const t = 0.2;
  box(W + t * 2, height, t, 0, height / 2, minZ - t / 2, wallMat, { collide: true, cast: false });
  box(W + t * 2, height, t, 0, height / 2, maxZ + t / 2, wallMat, { collide: true, cast: false });
  box(t, height, D, minX - t / 2, height / 2, 0, wallMat, { collide: true, cast: false });
  box(t, height, D, maxX + t / 2, height / 2, 0, wallMat, { collide: true, cast: false });
  box(W, 0.12, 0.04, 0, 0.06, minZ + 0.02, mat(0xdddddd), { cast: false }); // skirting

  // Sign on the back wall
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

  // Counter (reception)
  const counter = new THREE.Group();
  group.add(counter);
  box(2.6, 0.95, 0.7, -1.5, 0.475, 0.8, mat(0x4a3b32, 0.7), { collide: true, parent: counter });
  box(2.7, 0.06, 0.8, -1.5, 0.98, 0.8, mat(0xcfc8bd, 0.35), { cast: false, parent: counter });
  interactables.push({ id: 'counter', object: counter, prompt: 'Customer counter' });

  // Workbench (back wall, right)
  const bench = new THREE.Group();
  group.add(bench);
  box(3.0, 0.06, 0.9, 2.0, 0.9, -3.0, mat(0x2f343b, 0.4, 0.2), { parent: bench });
  box(2.9, 0.84, 0.8, 2.0, 0.42, -3.0, mat(0x5b4636, 0.8), { collide: true, parent: bench });
  // Desk lamp
  const lampMat = mat(0x222222, 0.5, 0.6);
  box(0.16, 0.02, 0.16, 0.8, 0.94, -3.1, lampMat, { parent: bench });
  box(0.02, 0.45, 0.02, 0.8, 1.17, -3.1, lampMat, { parent: bench });
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.14, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xffb347, emissiveIntensity: 1.2, side: THREE.DoubleSide }));
  shade.position.set(0.9, 1.42, -3.05);
  shade.rotation.z = 0.5;
  bench.add(shade);
  const lamp = new THREE.PointLight(0xffc27a, 10, 5, 1.8);
  lamp.position.set(0.95, 1.3, -3.0);
  bench.add(lamp);
  interactables.push({ id: 'workbench', object: bench, prompt: 'Workbench' });

  // Test station table + placeholder monitor
  const testStation = new THREE.Group();
  group.add(testStation);
  box(2.0, 0.06, 0.8, -2.6, 0.9, -3.05, mat(0x2f343b, 0.4, 0.2), { parent: testStation });
  box(1.9, 0.84, 0.7, -2.6, 0.42, -3.05, mat(0x5b4636, 0.8), { collide: true, parent: testStation });
  box(0.6, 0.36, 0.03, -2.6, 1.2, -3.2, mat(0x0b0d10, 0.3), { parent: testStation });
  box(0.04, 0.18, 0.04, -2.6, 0.99, -3.2, mat(0x111111), { parent: testStation });
  interactables.push({ id: 'test-station', object: testStation, prompt: 'Test station' });

  // Shelves along the right wall
  const shelves = new THREE.Group();
  group.add(shelves);
  const shelfColors = [0x6b7f95, 0xa0a66b, 0xb5785b, 0x7d6b95];
  for (let s = 0; s < 3; s++) {
    const z = -1.4 + s * 1.3;
    box(0.45, 2.0, 1.1, maxX - 0.25, 1.0, z, mat(0x3b3f46, 0.6, 0.3), { collide: true, parent: shelves, cast: true });
    for (let l = 0; l < 4; l++) {
      box(0.5, 0.04, 1.15, maxX - 0.25, 0.35 + l * 0.5, z, mat(0x9aa0a8, 0.4, 0.5), { parent: shelves, cast: false });
      for (let b = 0; b < 3; b++) {
        const c = shelfColors[(s + l + b) % shelfColors.length]!;
        box(0.32, 0.22, 0.28, maxX - 0.28, 0.48 + l * 0.5, z - 0.36 + b * 0.36, mat(c, 0.9), { parent: shelves, cast: false });
      }
    }
  }
  interactables.push({ id: 'shelves', object: shelves, prompt: 'Parts shelves' });

  // Shop computer desk (left wall)
  const pc = new THREE.Group();
  group.add(pc);
  box(0.8, 0.06, 1.4, minX + 0.45, 0.8, 2.0, mat(0xcfc8bd, 0.4), { parent: pc });
  box(0.7, 0.76, 1.3, minX + 0.45, 0.38, 2.0, mat(0x3b3f46, 0.7), { collide: true, parent: pc });
  box(0.04, 0.38, 0.62, minX + 0.2, 1.1, 2.0, mat(0x0b0d10, 0.3), { parent: pc });
  interactables.push({ id: 'shop-computer', object: pc, prompt: 'Shop computer' });

  // Door (front wall)
  const door = new THREE.Group();
  group.add(door);
  box(1.1, 2.1, 0.08, 2.5, 1.05, maxZ - 0.04, mat(0x5a3a2a, 0.6), { cast: false, parent: door });
  box(0.06, 0.06, 0.1, 2.15, 1.0, maxZ - 0.1, mat(0xc9a227, 0.3, 0.9), { cast: false, parent: door });
  interactables.push({ id: 'door', object: door, prompt: 'Door' });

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

  // Window on the left wall (pane + frame, light comes from the sun below)
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), new THREE.MeshStandardMaterial({ color: 0xbfe3ff, emissive: 0xbfe3ff, emissiveIntensity: 0.9 }));
  win.rotation.y = Math.PI / 2;
  win.position.set(minX + 0.02, 1.6, -0.6);
  group.add(win);
  const frameMat = mat(0xf1f1f1, 0.5);
  box(0.06, 0.06, 1.9, minX + 0.04, 2.23, -0.6, frameMat, { cast: false });
  box(0.06, 0.06, 1.9, minX + 0.04, 0.97, -0.6, frameMat, { cast: false });
  box(0.06, 1.2, 0.06, minX + 0.04, 1.6, -1.5, frameMat, { cast: false });
  box(0.06, 1.2, 0.06, minX + 0.04, 1.6, 0.3, frameMat, { cast: false });
  box(0.06, 1.2, 0.04, minX + 0.04, 1.6, -0.6, frameMat, { cast: false });

  // Lights
  group.add(new THREE.HemisphereLight(0xdfeaff, 0x8a7560, 1.0));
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
  sun.shadow.camera.left = -6;
  sun.shadow.camera.right = 6;
  sun.shadow.camera.top = 6;
  sun.shadow.camera.bottom = -6;
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 20;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  group.add(sun, sun.target);

  return { group, colliders, interactables, sun };
}
