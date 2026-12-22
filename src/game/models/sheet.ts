import * as THREE from 'three';
import type { Builder, Swatch } from './atlas';

/** Sheet-metal helpers: flat panels with real cut-outs (vents, openings, screw holes), cut in the plane they are seen in. */
export function indexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.clearGroups();
  if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
  return g;
}

export const rect = (x: number, y: number, w: number, h: number, r = 0): THREE.Path => {
  const p = new THREE.Path();
  const [a, b] = [w / 2, h / 2];
  if (!r) return p.setFromPoints([[-a, -b], [-a, b], [a, b], [a, -b]].map(([u, v]) => new THREE.Vector2(x + u!, y + v!)));
  const pts: THREE.Vector2[] = [];
  for (const [cx, cy, a0] of [[a - r, b - r, 0], [-a + r, b - r, 1], [-a + r, -b + r, 2], [a - r, -b + r, 3]] as const) {
    for (let i = 0; i <= 3; i++) {
      const t = ((a0 + i / 3) * Math.PI) / 2;
      pts.push(new THREE.Vector2(x + cx + Math.cos(t) * r, y + cy + Math.sin(t) * r));
    }
  }
  return p.setFromPoints(pts);
};

export const round = (x: number, y: number, r: number, seg = 10): THREE.Path =>
  new THREE.Path().setFromPoints(Array.from({ length: seg }, (_, i) => new THREE.Vector2(x + Math.cos((i / seg) * 6.2832) * r, y + Math.sin((i / seg) * 6.2832) * r)));

/** Honeycomb of hexagonal holes inside a box, optionally filtered. */
export function honeycomb(x0: number, y0: number, x1: number, y1: number, pitch: number, keep: (x: number, y: number) => boolean = () => true): THREE.Path[] {
  const out: THREE.Path[] = [];
  const r = pitch * 0.47;
  const dy = pitch * 0.866;
  for (let row = 0, y = y0 + r; y <= y1 - r; y += dy, row++) {
    for (let x = x0 + r + (row % 2 ? pitch / 2 : 0); x <= x1 - r; x += pitch) {
      if (!keep(x, y)) continue;
      out.push(new THREE.Path().setFromPoints(Array.from({ length: 6 }, (_, i) => new THREE.Vector2(x + Math.sin((i * Math.PI) / 3) * r, y + Math.cos((i * Math.PI) / 3) * r))));
    }
  }
  return out;
}

/** Staggered field of long vent slots (long side along v). */
export function slotField(x0: number, y0: number, x1: number, y1: number, keep: (x: number, y: number) => boolean = () => true, len = 0.022, wide = 0.0032, gap = 0.0062): THREE.Path[] {
  const out: THREE.Path[] = [];
  const nx = Math.floor((x1 - x0) / gap);
  const ny = Math.floor((y1 - y0) / (len + 0.004));
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
    const x = x0 + (i + 0.5) * ((x1 - x0) / nx);
    const y = y0 + (j + 0.5) * ((y1 - y0) / ny);
    if (keep(x, y)) out.push(rect(x, y, wide, len, wide * 0.45));
  }
  return out;
}

export type Face = 'z+' | 'z-' | 'x-' | 'x+' | 'y+' | 'y-';
const ROT: Record<Face, [number, number]> = { 'z+': [0, 0], 'z-': [0, Math.PI], 'x-': [0, -Math.PI / 2], 'x+': [0, Math.PI / 2], 'y+': [-Math.PI / 2, 0], 'y-': [Math.PI / 2, 0] };

/**
 * A panel whose visible side looks along `face` and lies at `at` on that axis.
 * In-plane coordinates (u, v): z+ (x, y) | z- (-x, y) | x- (z, y) | x+ (-z, y) | y+ (x, -z) | y- (x, z).
 */
export function sheet(b: Builder, s: Swatch, face: Face, at: number, [u0, v0, u1, v1]: readonly [number, number, number, number], holes: THREE.Path[] = [], t = 0.0012, corner = 0): void {
  const shape = new THREE.Shape(rect((u0 + u1) / 2, (v0 + v1) / 2, u1 - u0, v1 - v0, corner).getPoints());
  shape.holes = holes;
  const g = indexed(new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false }).translate(0, 0, -t));
  const [rx, ry] = ROT[face];
  const k = face[0] as 'x' | 'y' | 'z';
  b.add(g, s, k === 'x' ? at : 0, k === 'y' ? at : 0, k === 'z' ? at : 0, rx, ry);
}
