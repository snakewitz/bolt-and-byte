import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { softBox } from '../geo';

/**
 * One texture for many small things: plain color swatches and printed labels share a canvas,
 * so a model made of dozens of differently colored parts is a single mesh (one draw call).
 */
export interface Swatch {
  u: number;
  v: number;
}
export type LabelRect = { u0: number; v0: number; u1: number; v1: number };
type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;

const SIZE = 1024;
/** Four times as tall as wide: every part and peripheral prints its labels into this one texture. */
const TALL = 4096;
const ORM = 256;
const CELL = 8;

class Atlas {
  private color = document.createElement('canvas');
  private orm = document.createElement('canvas');
  private cg: CanvasRenderingContext2D;
  private og: CanvasRenderingContext2D;
  private map: THREE.CanvasTexture;
  private ormMap: THREE.CanvasTexture;
  private swatches = new Map<string, Swatch>();
  private labels = new Map<string, LabelRect>();
  // swatches fill the top rows, labels are packed in shelves below
  private shelf = { x: 0, y: 64, h: 0 };
  readonly material: THREE.MeshStandardMaterial;

  constructor() {
    this.color.width = SIZE;
    this.color.height = TALL;
    this.orm.width = ORM;
    this.orm.height = (ORM * TALL) / SIZE;
    this.cg = this.color.getContext('2d')!;
    this.og = this.orm.getContext('2d')!;
    this.og.fillStyle = 'rgb(0,140,0)'; // labels: satin print
    this.og.fillRect(0, 0, ORM, this.orm.height);
    this.map = new THREE.CanvasTexture(this.color);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.anisotropy = 8;
    this.ormMap = new THREE.CanvasTexture(this.orm);
    this.material = new THREE.MeshStandardMaterial({ map: this.map, roughnessMap: this.ormMap, metalnessMap: this.ormMap, roughness: 1, metalness: 1 });
  }

  swatch(color: number, rough = 0.55, metal = 0): Swatch {
    const key = `${color}:${rough}:${metal}`;
    let s = this.swatches.get(key);
    if (s) return s;
    const i = this.swatches.size;
    const cols = SIZE / CELL;
    if (i >= cols * 8) {
      console.warn('Atlas is out of swatches'); // a wrong color is better than a crashed game
      return this.swatches.values().next().value!;
    }
    const x = (i % cols) * CELL;
    const y = Math.floor(i / cols) * CELL;
    this.cg.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
    this.cg.fillRect(x, y, CELL, CELL);
    const k = ORM / SIZE;
    this.og.fillStyle = `rgb(0,${Math.round(rough * 255)},${Math.round(metal * 255)})`;
    this.og.fillRect(x * k, y * k, CELL * k, CELL * k);
    s = { u: (x + CELL / 2) / SIZE, v: 1 - (y + CELL / 2) / TALL };
    this.swatches.set(key, s);
    this.map.needsUpdate = this.ormMap.needsUpdate = true;
    return s;
  }

  label(key: string, w: number, h: number, draw: Draw): LabelRect {
    const hit = this.labels.get(key);
    if (hit) return hit;
    const s = this.shelf;
    if (s.x + w + 4 > SIZE) {
      s.y += s.h + 4;
      s.x = s.h = 0;
    }
    if (s.y + h > TALL) {
      console.warn('Atlas is out of label space'); // a blank label is better than a crashed game
      const c = this.swatch(0xf2f2f2);
      return { u0: c.u, u1: c.u, v0: c.v, v1: c.v };
    }
    const g = this.cg;
    g.save();
    g.translate(s.x + 2, s.y + 2);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    draw(g, w, h);
    g.restore();
    const r = { u0: (s.x + 2.5) / SIZE, u1: (s.x + 1.5 + w) / SIZE, v0: 1 - (s.y + 1.5 + h) / TALL, v1: 1 - (s.y + 2.5) / TALL };
    s.x += w + 4;
    s.h = Math.max(s.h, h);
    this.labels.set(key, r);
    this.map.needsUpdate = true;
    return r;
  }
}

let shared: Atlas | null = null;
export const atlas = (): Atlas => (shared ??= new Atlas());
export const swatch = (color: number, rough?: number, metal?: number): Swatch => atlas().swatch(color, rough, metal);

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const E = new THREE.Euler();
const P = new THREE.Vector3();
const ONE = new THREE.Vector3(1, 1, 1);

/** Collects parts and turns them into one mesh. */
export class Builder {
  private geos: THREE.BufferGeometry[] = [];

  add(g: THREE.BufferGeometry, s: Swatch, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, s.u, s.v);
    return this.raw(g, x, y, z, rx, ry, rz);
  }

  box(w: number, h: number, d: number, s: Swatch, x = 0, y = 0, z = 0, r?: number, rx = 0, ry = 0, rz = 0): this {
    return this.add(softBox(w, h, d, r === undefined ? {} : { r }), s, x, y, z, rx, ry, rz);
  }

  cyl(r0: number, r1: number, len: number, s: Swatch, x = 0, y = 0, z = 0, axis: 'x' | 'y' | 'z' = 'y', seg = 20): this {
    return this.add(new THREE.CylinderGeometry(r0, r1, len, seg), s, x, y, z, axis === 'z' ? Math.PI / 2 : 0, 0, axis === 'x' ? Math.PI / 2 : 0);
  }

  tube(pts: [number, number, number][], r: number, s: Swatch, seg = 40, radial = 8, closed = false): this {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed);
    return this.add(new THREE.TubeGeometry(c, seg, r, radial, closed), s);
  }

  /** A printed rectangle facing +z before rotation. */
  label(key: string, pxW: number, pxH: number, draw: Draw, w: number, h: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): this {
    const r = atlas().label(key, pxW, pxH, draw);
    const g = new THREE.PlaneGeometry(w, h);
    const uv = g.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) ? r.u1 : r.u0, uv.getY(i) ? r.v1 : r.v0);
    return this.raw(g, x, y, z, rx, ry, rz);
  }

  /** Geometry whose UVs already point into the atlas. */
  raw(g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    M.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz, 'YXZ')), ONE);
    this.geos.push(g.applyMatrix4(M));
    return this;
  }

  /** Append another builder's parts, moved. */
  merge(b: Builder, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): this {
    for (const g of b.geos) this.raw(g, x, y, z, rx, ry, rz);
    return this;
  }

  /** `own`: private material copy, needed for anything that gets a hover highlight. */
  build(own = false): THREE.Mesh {
    const g = mergeGeometries(this.geos, false);
    for (const p of this.geos) p.dispose();
    const m = new THREE.Mesh(g, own ? atlas().material.clone() : atlas().material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
}
