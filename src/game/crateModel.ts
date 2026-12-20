import * as THREE from 'three';
import { textTexture } from './models/kit';

export const CRATE = { x: -0.55, z: -3.1, w: 0.7, h: 0.55, d: 0.5 } as const;

/** The free test-stock parts crate on the floor between the test station and the workbench. */
export function buildCrate(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a7448, roughness: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.9 });
  const add = (w: number, h: number, d: number, m: THREE.Material, x: number, y: number, z: number): void => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  const { w, h, d } = CRATE;
  add(w, 0.04, d, dark, 0, 0.02, 0);
  for (let i = 0; i < 4; i++) add(w, 0.11, 0.025, wood, 0, 0.1 + i * 0.12, d / 2 - 0.0125);
  for (let i = 0; i < 4; i++) add(w, 0.11, 0.025, wood, 0, 0.1 + i * 0.12, -d / 2 + 0.0125);
  for (let i = 0; i < 4; i++) add(0.025, 0.11, d, wood, w / 2 - 0.0125, 0.1 + i * 0.12, 0);
  for (let i = 0; i < 4; i++) add(0.025, 0.11, d, wood, -w / 2 + 0.0125, 0.1 + i * 0.12, 0);
  for (const x of [-w / 2 + 0.03, w / 2 - 0.03]) add(0.05, h, 0.05, dark, x, h / 2, d / 2 - 0.025);
  // visible stock inside
  add(w - 0.1, 0.3, d - 0.1, new THREE.MeshStandardMaterial({ color: 0x20242b, roughness: 0.7 }), 0, 0.3, 0);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.14), new THREE.MeshStandardMaterial({ map: textTexture(['PARTS', 'free test stock'], '#c0392b', '#fff', 256, 90), roughness: 0.6 }));
  sign.position.set(0, 0.3, d / 2 + 0.002);
  g.add(sign);
  g.position.set(CRATE.x, 0, CRATE.z);
  return g;
}
