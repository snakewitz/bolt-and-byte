import * as THREE from 'three';
import { softBox } from '../geo';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Small helpers for building procedural part models. Native pose: lying flat, centered on its size box. */
export type Mat = THREE.MeshStandardMaterial;

export function mat(color: number, rough = 0.6, metal = 0.1, emissive = 0): Mat {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  if (emissive) {
    m.emissive.setHex(emissive);
    m.emissiveIntensity = 0.9;
  }
  return m;
}

export function box(parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(softBox(w, h, d, { r: Math.min(0.0016, Math.min(w, h, d) * 0.2) }), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** Cylinder whose axis points along `axis`. */
export function cyl(parent: THREE.Object3D, r: number, len: number, m: THREE.Material, x = 0, y = 0, z = 0, axis: 'x' | 'y' | 'z' = 'y', seg = 20): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), m);
  mesh.position.set(x, y, z);
  if (axis === 'x') mesh.rotation.z = Math.PI / 2;
  if (axis === 'z') mesh.rotation.x = Math.PI / 2;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

export function textTexture(lines: string[], bg: string, fg: string, w = 256, h = 128): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const step = h / (lines.length + 1);
  lines.forEach((t, i) => {
    g.font = `bold ${Math.round(step * 0.62)}px system-ui, sans-serif`;
    g.fillText(t, w / 2, step * (i + 1), w - 12);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A thin printed label lying on a face. */
export function label(parent: THREE.Object3D, lines: string[], bg: string, fg: string, w: number, d: number, x: number, y: number, z: number, facing: 'up' | 'down' = 'up'): void {
  const m = new THREE.MeshStandardMaterial({ map: textTexture(lines, bg, fg, 256, Math.max(32, Math.round((256 * d) / w))), roughness: 0.5 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
  p.rotation.x = facing === 'up' ? -Math.PI / 2 : Math.PI / 2;
  p.position.set(x, y, z);
  parent.add(p);
}

/** Clone a template: geometry is shared, materials are copied so hover highlights stay per instance. */
export function cloneModel(src: THREE.Object3D): THREE.Object3D {
  const c = src.clone(true);
  c.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh.material === fanBlurMat) return; // shared on purpose: its opacity follows the fan speed
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => m.clone()) : mesh.material.clone();
  });
  return c;
}

export function disposeClone(o: THREE.Object3D): void {
  o.traverse((n) => {
    const mesh = n as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) if (m !== fanBlurMat) m.dispose();
  });
}

/** A material with a procedurally drawn texture (labels, vents, connector panels). */
export function canvasMat(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, rough = 0.6, metal = 0.1): Mat {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: metal });
}

/** Soft radial smear that stands in for spinning blades (motion blur). Opacity is driven by the fan speed. */
export function blurTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 64, 8, 64, 64, 62);
  grd.addColorStop(0, 'rgba(60,64,72,0.85)');
  grd.addColorStop(0.55, 'rgba(70,74,84,0.7)');
  grd.addColorStop(0.9, 'rgba(90,96,108,0.55)');
  grd.addColorStop(1, 'rgba(90,96,108,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeBlurMat(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ map: blurTexture(), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
}

/** Shared by fans inside part models (GPU, PSU, cooler). */
export const fanBlurMat = makeBlurMat();

/** A fan with frame ring, hub and swept blades. Axis along `axis`; returns the rotor group (blades + hub) so callers can spin it. */
export function fanRotor(parent: THREE.Object3D, r: number, x: number, y: number, z: number, axis: 'y' | 'z', bladeColor = 0x1b1d22, blades = 9): THREE.Group {
  const holder = new THREE.Group();
  holder.position.set(x, y, z);
  if (axis === 'z') holder.rotation.x = Math.PI / 2;
  parent.add(holder);
  const m = mat(bladeColor, 0.5);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.05, 6, 28).rotateX(Math.PI / 2), mat(0x0e0f12, 0.5));
  holder.add(ring);
  const rotor = new THREE.Group();
  rotor.name = 'rotor';
  rotor.userData['spinAxis'] = 'y';
  holder.add(rotor);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 28).rotateX(-Math.PI / 2), fanBlurMat);
  disc.position.y = r * 0.07;
  disc.renderOrder = 5;
  holder.add(disc);
  // hub + blades merged into one mesh (keeps draw calls low)
  const geos: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(r * 0.2, r * 0.2, r * 0.12, 14)];
  for (let j = 0; j < blades; j++) {
    const a = (j / blades) * Math.PI * 2;
    const bg = new THREE.BoxGeometry(r * 0.28, r * 0.03, r * 0.78);
    bg.rotateZ(0.5);
    bg.rotateY(Math.PI / 2 - a + 0.45);
    bg.translate(Math.cos(a) * r * 0.58, 0, Math.sin(a) * r * 0.58);
    geos.push(bg);
  }
  const merged = mergeGeometries(geos, false);
  for (const gg of geos) gg.dispose();
  if (merged) {
    const mesh = new THREE.Mesh(merged, m);
    mesh.castShadow = true;
    rotor.add(mesh);
  }
  return rotor;
}
