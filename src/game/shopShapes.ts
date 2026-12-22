import * as THREE from 'three';
import type { Builder } from './models/atlas';

/** Small geometry helpers shared by the shop furniture. Everything is indexed, so it merges in a `Builder`. */
export type Pt = [number, number];
export type P3 = [number, number, number];

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Extruded outline, centered on its thickness (z). `smooth` runs a closed curve through the points. */
export function extrude(pts: Pt[], depth: number, o: { bevel?: number; holes?: Pt[][]; smooth?: number } = {}): THREE.BufferGeometry {
  const run = (list: Pt[]): THREE.Vector2[] => {
    const v = list.map(([x, y]) => new THREE.Vector2(x, y));
    if (!o.smooth) return v;
    const c = new THREE.CatmullRomCurve3(v.map((p) => new THREE.Vector3(p.x, p.y, 0)), true, 'centripetal');
    return c.getPoints(o.smooth).slice(0, -1).map((p) => new THREE.Vector2(p.x, p.y));
  };
  const s = new THREE.Shape(run(pts));
  for (const h of o.holes ?? []) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const bevel = o.bevel ?? 0;
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 });
  g.clearGroups();
  g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
  return g.translate(0, 0, -depth / 2 + bevel);
}

export function ring(r: number, n: number, x = 0, y = 0): Pt[] {
  return Array.from({ length: n }, (_, i): Pt => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r]);
}

/** Turned shape; profile points are [radius, y] from bottom to top. */
export function lathe(profile: Pt[], seg = 24): THREE.BufferGeometry {
  return new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg);
}

/** Copy of a finished atlas model's geometry, to merge it into another builder. */
export function geoOf(o: THREE.Object3D): THREE.BufferGeometry {
  let found: THREE.BufferGeometry | null = null;
  o.traverse((c) => {
    const m = c as THREE.Mesh;
    if (m.isMesh && !found) found = m.geometry;
  });
  if (!found) throw new Error('No geometry in model');
  return (found as THREE.BufferGeometry).clone();
}

export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

/** One printed sheet for the shop: labels, posters, packaging and screens. Two meshes in total (paper and lit). */
export class PrintSheet {
  private canvas = document.createElement('canvas');
  private rects = new Map<string, [number, number, number, number]>();
  private x = 0;
  private y = 0;
  private rowH = 0;
  private paper: THREE.BufferGeometry[] = [];
  private lit: THREE.BufferGeometry[] = [];

  constructor(private size = 1024) {
    this.canvas.width = this.canvas.height = size;
  }

  private rect(key: string, w: number, h: number, draw: Draw): [number, number, number, number] {
    const hit = this.rects.get(key);
    if (hit) return hit;
    if (this.x + w + 4 > this.size) {
      this.y += this.rowH + 4;
      this.x = this.rowH = 0;
    }
    if (this.y + h + 4 > this.size) throw new Error('Print sheet is full');
    const g = this.canvas.getContext('2d')!;
    g.save();
    g.translate(this.x + 2, this.y + 2);
    g.beginPath();
    g.rect(-1, -1, w + 2, h + 2);
    g.clip();
    draw(g, w, h);
    g.restore();
    const s = this.size;
    const r: [number, number, number, number] = [(this.x + 2.5) / s, 1 - (this.y + 1.5 + h) / s, (this.x + 1.5 + w) / s, 1 - (this.y + 2.5) / s];
    this.x += w + 4;
    this.rowH = Math.max(this.rowH, h);
    this.rects.set(key, r);
    return r;
  }

  /** A printed rectangle facing +z before rotation (YXZ order). The same key reuses the same picture. */
  face(key: string, pxW: number, pxH: number, draw: Draw, w: number, h: number, x: number, y: number, z: number, o: { rx?: number; ry?: number; rz?: number; lit?: boolean; round?: boolean } = {}): void {
    const r = this.rect(key, pxW, pxH, draw);
    const g: THREE.BufferGeometry = o.round ? new THREE.CircleGeometry(0.5, 40).scale(w, h, 1) : new THREE.PlaneGeometry(w, h);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + uv.getX(i) * (r[2] - r[0]), r[1] + uv.getY(i) * (r[3] - r[1]));
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ')).setPosition(x, y, z));
    (o.lit ? this.lit : this.paper).push(g);
  }

  /** Hands the collected quads over to the shop's static batches. */
  flush(add: (g: THREE.BufferGeometry, m: THREE.Material, cast?: boolean) => void): void {
    const t = new THREE.CanvasTexture(this.canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const paper = new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 });
    const lit = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.35, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.85 });
    for (const g of this.paper) add(g, paper, false);
    for (const g of this.lit) add(g, lit, false);
  }
}

/** What the furniture builders draw into. */
export interface ShopPens {
  /** Everything opaque and small: one mesh for the whole shop half. */
  b: Builder;
  prints: PrintSheet;
}

export const font = (g: CanvasRenderingContext2D, px: number, weight = 'bold', family = 'system-ui, sans-serif'): void => {
  g.font = `${weight} ${px}px ${family}`;
};
