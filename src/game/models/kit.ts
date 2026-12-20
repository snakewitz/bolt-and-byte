import * as THREE from 'three';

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
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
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
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => m.clone()) : mesh.material.clone();
  });
  return c;
}

export function disposeClone(o: THREE.Object3D): void {
  o.traverse((n) => {
    const mesh = n as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.dispose();
  });
}
