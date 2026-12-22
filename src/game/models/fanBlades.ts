import * as THREE from 'three';
import { Builder, type Swatch } from './atlas';

export interface BladeSpec {
  /** hub and tip radius in meters */
  r0: number;
  r1: number;
  count: number;
  /** axial height of a blade */
  depth: number;
  /** how far the tip runs ahead of the root (radians) */
  sweep: number;
  /** share of the free angle between two blades that is covered */
  cover?: number;
}

/** One curved, twisted fan blade with real thickness, spinning around +y. */
function blade(s: BladeSpec, a0: number): THREE.BufferGeometry {
  const NR = 7, NC = 5, t = 0.0007;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  const pitch = (Math.PI * 2) / s.count;
  for (const side of [1, -1]) for (let i = 0; i <= NR; i++) for (let j = 0; j <= NC; j++) {
    const f = i / NR, c = j / NC - 0.5;
    const r = s.r0 + (s.r1 - s.r0) * f;
    const width = pitch * (s.cover ?? 0.92) * (0.72 + 0.28 * f) * (f > 0.99 ? 0.94 : 1);
    const a = a0 + s.sweep * f * f + c * width;
    const lift = -c * s.depth * (1 - 0.35 * f) + (0.25 - c * c) * s.depth * 0.45; // pitched and cambered
    pos.push(Math.cos(a) * r, lift + (side * t) / 2, Math.sin(a) * r);
    uv.push(0, 0);
  }
  const n = (NR + 1) * (NC + 1);
  const at = (i: number, j: number, k: number): number => k * n + i * (NC + 1) + j;
  const quad = (a: number, b: number, c: number, d: number): void => void idx.push(a, b, c, a, c, d);
  for (let i = 0; i < NR; i++) for (let j = 0; j < NC; j++) {
    quad(at(i, j, 0), at(i, j + 1, 0), at(i + 1, j + 1, 0), at(i + 1, j, 0));
    quad(at(i, j, 1), at(i + 1, j, 1), at(i + 1, j + 1, 1), at(i, j + 1, 1));
  }
  for (let i = 0; i < NR; i++) {
    quad(at(i, 0, 0), at(i + 1, 0, 0), at(i + 1, 0, 1), at(i, 0, 1));
    quad(at(i, NC, 0), at(i, NC, 1), at(i + 1, NC, 1), at(i + 1, NC, 0));
  }
  for (let j = 0; j < NC; j++) quad(at(NR, j, 0), at(NR, j + 1, 0), at(NR, j + 1, 1), at(NR, j, 1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function addBlades(b: Builder, s: BladeSpec, color: Swatch): void {
  for (let i = 0; i < s.count; i++) b.add(blade(s, (i / s.count) * Math.PI * 2), color);
}
