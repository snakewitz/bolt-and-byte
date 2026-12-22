import * as THREE from 'three';
import { softBox } from './geo';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Aabb, Surface } from '../sim/world/placement';
import type { Collider } from './player';

export interface ShopInteractable {
  id: string;
  name: string;
  object: THREE.Object3D;
}

export interface BoxOpts {
  collide?: boolean;
  block?: boolean;
  surface?: string;
  cast?: boolean;
  /** Put the mesh in this group (never merged). Without it, static boxes are merged per material. */
  parent?: THREE.Object3D;
  occlude?: boolean;
  /** Rotation around Y (visual only; colliders stay axis aligned). */
  ry?: number;
  /** Edge radius (default: small bevel). */
  r?: number;
  /** Texture tile size in meters (world-scale UVs), for the materials in surfaces.ts. */
  tile?: number;
}

const hidden = new THREE.MeshBasicMaterial({ visible: false });
const unitBox = new THREE.BoxGeometry(1, 1, 1);

export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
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

export function mat(color: number, rough = 0.8, metal = 0): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
}

export function glow(color: number, intensity = 1.6): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: intensity });
}

export function texMat(tex: THREE.Texture, rough = 0.8, emissive = 0): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ map: tex, roughness: rough });
  if (emissive > 0) {
    m.emissive = new THREE.Color(0xffffff);
    m.emissiveMap = tex;
    m.emissiveIntensity = emissive;
  }
  return m;
}

/** Collects everything `buildShop` produces. Static boxes are merged per material so the shop stays cheap to draw. */
export class ShopKit {
  readonly group = new THREE.Group();
  readonly colliders: Collider[] = [];
  readonly blockers: Aabb[] = [];
  readonly surfaces: Surface[] = [];
  readonly interactables: ShopInteractable[] = [];
  readonly occluders: THREE.Object3D[] = [];
  private batches = new Map<string, { material: THREE.Material; cast: boolean; occlude: boolean; geos: THREE.BufferGeometry[] }>();

  box(w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, o: BoxOpts = {}): void {
    const cast = o.cast ?? true;
    const occlude = o.occlude !== false;
    if (o.parent) {
      const mesh = new THREE.Mesh(softBox(w, h, d, o), m);
      mesh.position.set(x, y, z);
      mesh.rotation.y = o.ry ?? 0;
      mesh.castShadow = cast;
      mesh.receiveShadow = true;
      o.parent.add(mesh);
      if (occlude) this.occluders.push(mesh);
    } else {
      const g = softBox(w, h, d, o);
      if (o.ry) g.rotateY(o.ry);
      g.translate(x, y, z);
      const key = `${m.uuid}:${cast ? 1 : 0}:${occlude ? 1 : 0}`;
      let b = this.batches.get(key);
      if (!b) this.batches.set(key, (b = { material: m, cast, occlude, geos: [] }));
      b.geos.push(g);
    }
    this.volume(w, h, d, x, y, z, o);
  }

  /** Invisible gameplay volume: collider / blocker / surface / hit box of furniture that is modelled elsewhere. */
  ghost(w: number, h: number, d: number, x: number, y: number, z: number, o: BoxOpts = {}): void {
    const m = new THREE.Mesh(unitBox, hidden);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    if (o.parent) o.parent.add(m);
    else m.updateMatrixWorld();
    if (o.occlude !== false) this.occluders.push(m);
    this.volume(w, h, d, x, y, z, o);
  }

  private volume(w: number, h: number, d: number, x: number, y: number, z: number, o: BoxOpts): void {
    if (o.collide) this.colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
    if (o.collide || o.block || o.surface) {
      this.blockers.push({ min: { x: x - w / 2, y: y - h / 2, z: z - d / 2 }, max: { x: x + w / 2, y: y + h / 2, z: z + d / 2 } });
    }
    if (o.surface) this.surfaces.push({ id: o.surface, minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2, y: y + h / 2 });
  }

  /** Merge any extra static geometry (already placed in room space; needs index, position, normal, uv). */
  add(g: THREE.BufferGeometry, m: THREE.Material, cast = true): void {
    const key = `${m.uuid}:${cast ? 1 : 0}:0`;
    let b = this.batches.get(key);
    if (!b) this.batches.set(key, (b = { material: m, cast, occlude: false, geos: [] }));
    b.geos.push(g);
  }

  /** A flat textured plane (posters, labels, screens). Never merged, so keep the count low. */
  plane(w: number, h: number, x: number, y: number, z: number, m: THREE.Material, ry = 0): THREE.Mesh {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    p.position.set(x, y, z);
    p.rotation.y = ry;
    this.group.add(p);
    return p;
  }

  /** Floor-standing solid that blocks the player and items but is drawn elsewhere. */
  solid(minX: number, maxX: number, minZ: number, maxZ: number, h: number): void {
    this.colliders.push({ minX, maxX, minZ, maxZ });
    this.blockers.push({ min: { x: minX, y: 0, z: minZ }, max: { x: maxX, y: h, z: maxZ } });
  }

  /** Build the merged meshes. Call once, after every box() call. */
  flush(): void {
    for (const b of this.batches.values()) {
      const merged = mergeGeometries(b.geos, false);
      for (const g of b.geos) g.dispose();
      if (!merged) continue;
      const mesh = new THREE.Mesh(merged, b.material);
      mesh.castShadow = b.cast;
      mesh.receiveShadow = true;
      this.group.add(mesh);
      if (b.occlude) this.occluders.push(mesh);
    }
    this.batches.clear();
  }
}

export function poster(w: number, h: number, draw: (g: CanvasRenderingContext2D, cw: number, ch: number) => void): THREE.Mesh {
  const cw = 256;
  const ch = Math.round((256 * h) / w);
  const tex = canvasTexture(cw, ch, (g) => draw(g, cw, ch));
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 }));
}
