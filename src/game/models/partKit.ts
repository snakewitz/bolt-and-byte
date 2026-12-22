import * as THREE from 'three';
import { Builder, type Swatch } from './atlas';

/** Helpers for detailed PC part models. All sizes here are millimeters; `Plan` turns them into meters. */
export const MM = 0.001;
export type Pts = readonly (readonly [number, number])[];
type Vec = readonly [number, number, number];

/** Stable random numbers per part id, so a part always looks the same. */
export function seeded(id: string): () => number {
  let a = 2166136261;
  for (let i = 0; i < id.length; i++) a = Math.imul(a ^ id.charCodeAt(i), 16777619);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Sequential index, so extrusions merge with the built-in (indexed) geometries. */
function indexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.clearGroups();
  if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
  return g;
}

/** Extrude an outline (mm) along +z, optionally with holes and a chamfer. The outline keeps its size. */
export function extrude(pts: Pts, depth: number, bevel = 0, holes: Pts[] = []): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * MM, y * MM)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x * MM, y * MM))));
  const b = Math.min(bevel, depth * 0.45) * MM;
  const g = new THREE.ExtrudeGeometry(s, { depth: depth * MM - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 1 });
  return indexed(g.translate(0, 0, b));
}

/** Circle outline for `extrude` (as a hole or a disc). */
export const ring = (cx: number, cy: number, r: number, n = 24): [number, number][] =>
  Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * Math.PI * 2) * r, cy + Math.sin((i / n) * Math.PI * 2) * r]);

export const rectPts = (cx: number, cy: number, w: number, h: number, cut = 0): [number, number][] => {
  const x = w / 2, y = h / 2;
  if (!cut) return [[cx - x, cy - y], [cx + x, cy - y], [cx + x, cy + y], [cx - x, cy + y]];
  return [[cx - x + cut, cy - y], [cx + x - cut, cy - y], [cx + x, cy - y + cut], [cx + x, cy + y - cut], [cx + x - cut, cy + y], [cx - x + cut, cy + y], [cx - x, cy + y - cut], [cx - x, cy - y + cut]];
};

/**
 * Millimeter workspace on top of a Builder. Horizontal axes u (x) and v (z) start at an origin, `y` is the height of
 * the underside of a piece above the ground plane.
 */
export class Plan {
  readonly b = new Builder();
  constructor(private ox = 0, private oy = 0, private oz = 0) {}

  x = (u: number): number => this.ox + u * MM;
  y = (h: number): number => this.oy + h * MM;
  z = (v: number): number => this.oz + v * MM;

  /** Bevelled box (w along u, d along v). */
  put(w: number, h: number, d: number, s: Swatch, u: number, v: number, y = 0, r?: number): this {
    this.b.box(w * MM, h * MM, d * MM, s, this.x(u), this.y(y + h / 2), this.z(v), r === undefined ? undefined : r * MM);
    return this;
  }

  /** Plain box for tiny things (12 triangles). */
  bit(w: number, h: number, d: number, s: Swatch, u: number, v: number, y = 0): this {
    const g = new THREE.BoxGeometry(w * MM, h * MM, d * MM);
    g.clearGroups();
    this.b.add(g, s, this.x(u), this.y(y + h / 2), this.z(v));
    return this;
  }

  can(r: number, h: number, s: Swatch, u: number, v: number, y = 0, seg = 16, rTop = r): this {
    this.b.cyl(rTop * MM, r * MM, h * MM, s, this.x(u), this.y(y + h / 2), this.z(v), 'y', seg);
    return this;
  }

  /** Flat piece from a top-view outline in u/v. */
  slab(pts: Pts, h: number, s: Swatch, y = 0, bevel = 0, holes: Pts[] = []): this {
    this.b.add(extrude(pts, h, bevel, holes).rotateX(Math.PI / 2), s, this.x(0), this.y(y + h), this.z(0));
    return this;
  }

  /** Side profile [across, height] pulled along v (across = +u) or along u (across = +v), centred at u/v. */
  bar(pts: Pts, len: number, s: Swatch, u: number, v: number, along: 'u' | 'v', y = 0, bevel = 0): this {
    const g = extrude(along === 'u' ? pts.map(([a, h]): [number, number] => [-a, h]) : pts, len, bevel).translate(0, 0, (-len / 2) * MM);
    if (along === 'u') g.rotateY(Math.PI / 2);
    this.b.add(g, s, this.x(u), this.y(y), this.z(v));
    return this;
  }

  wire(pts: Vec[], r: number, s: Swatch, seg = 32): this {
    this.b.tube(pts.map(([u, h, v]) => [this.x(u), this.y(h), this.z(v)]), r * MM, s, seg, 6);
    return this;
  }
}

/** One canvas with everything printed on a part, and the quads that show pieces of it (one draw call). */
export class Print {
  readonly c = document.createElement('canvas');
  readonly g: CanvasRenderingContext2D;
  private b = new Builder();

  constructor(private w: number, private h: number) {
    this.c.width = w;
    this.c.height = h;
    this.g = this.c.getContext('2d')!;
  }

  /** Draw into a clipped cell of the canvas. */
  cell(x: number, y: number, w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void): [number, number, number, number] {
    const g = this.g;
    g.save();
    g.translate(x, y);
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    draw(g, w, h);
    g.restore();
    return [x, y, w, h];
  }

  /** Show a cell on a quad (meters). Rotation 0 faces +z; rx = -PI/2 faces up. */
  quad(cell: readonly [number, number, number, number], w: number, h: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0): this {
    const [cx, cy, cw, ch] = cell;
    const p = new THREE.PlaneGeometry(w, h).rotateZ(rz);
    const uv = p.getAttribute('uv') as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (cx + 0.5 + uv.getX(i) * (cw - 1)) / this.w, 1 - (cy + 0.5 + (1 - uv.getY(i)) * (ch - 1)) / this.h);
    this.b.raw(p, x, y, z, rx, ry);
    return this;
  }

  up(cell: readonly [number, number, number, number], w: number, h: number, x: number, y: number, z: number, turn = 0): this {
    return this.quad(cell, w, h, x, y, z, -Math.PI / 2, 0, turn);
  }

  build(rough = 0.55, metal = 0.1): THREE.Mesh {
    const t = new THREE.CanvasTexture(this.c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    const mesh = this.b.build();
    mesh.material = new THREE.MeshStandardMaterial({ map: t, roughness: rough, metalness: metal });
    mesh.castShadow = false;
    return mesh;
  }
}

export const css = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

/** Text that shrinks to the given width. */
export function fit(g: CanvasRenderingContext2D, text: string, x: number, y: number, px: number, maxW: number, align: CanvasTextAlign = 'center', style = 'bold'): void {
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.font = `${style} ${px}px Arial, sans-serif`;
  const w = g.measureText(text).width;
  if (w > maxW) g.font = `${style} ${Math.floor((px * maxW) / w)}px Arial, sans-serif`;
  g.fillText(text, x, y);
}
