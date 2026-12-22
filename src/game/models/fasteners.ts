import * as THREE from 'three';
import { Builder, swatch } from './atlas';
import { indexed } from './sheet';

/** Real screws, axis +y, seat plane (underside of the head) at y = 0, thread below. Heads have a genuinely recessed Phillips cross. */
const STEEL = 0xd3d7dc;

/** Phillips cross outline: four tapered arms. */
function cross(r: number, t: number): THREE.Path {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const p = (x: number, y: number): THREE.Vector2 => new THREE.Vector2(Math.cos(a) * x - Math.sin(a) * y, Math.sin(a) * x + Math.cos(a) * y);
    pts.push(p(t, -t), p(r, -t * 0.62), p(r, t * 0.62), p(t, t));
  }
  return new THREE.Path().setFromPoints(pts);
}
const ngon = (r: (i: number) => number, n: number): THREE.Shape => new THREE.Shape(Array.from({ length: n }, (_, i) => new THREE.Vector2(Math.cos((i / n) * 6.2832) * r(i), Math.sin((i / n) * 6.2832) * r(i))));

/** A bevelled head from y = y0 to y0 + height with the cross cut in. */
function head(b: Builder, s: ReturnType<typeof swatch>, outline: THREE.Shape, y0: number, height: number, bevel: number, rec: number): void {
  outline.holes.push(cross(rec, rec * 0.24));
  const g = indexed(new THREE.ExtrudeGeometry(outline, { depth: height - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2 }));
  b.add(g, s, 0, y0 + height - bevel, 0, Math.PI / 2);
  b.cyl(rec * 1.15, rec * 1.15, 0.0002, swatch(0x15171b, 0.7, 0.5), 0, y0 + height * 0.3, 0, 'y', 12);
}

/** Threaded shank: a stack of ridges, so the thread shows while the screw is lifted out. */
function thread(b: Builder, s: ReturnType<typeof swatch>, r: number, len: number): void {
  const pts: THREE.Vector2[] = [];
  const n = Math.round(len / 0.0008);
  for (let i = 0; i <= n; i++) pts.push(new THREE.Vector2(r * (i % 2 ? 1 : 0.76), -(i / n) * len));
  pts.push(new THREE.Vector2(0, -len - r * 0.4));
  b.add(new THREE.LatheGeometry(pts.reverse(), 12), s);
}

export type ScrewLook = 'pan' | 'hex' | 'm2' | 'thumb' | 'standoff';

function screwParts(kind: 'pan' | 'hex' | 'm2'): Builder {
  const b = new Builder();
  const s = swatch(STEEL, 0.28, 0.95);
  const k = kind === 'm2' ? 0.68 : 1;
  // washer face
  b.add(new THREE.LatheGeometry([[0, 0.0009], [0.0046, 0.0009], [0.005, 0.0006], [0.005, 0]].map(([r, y]) => new THREE.Vector2(r! * k, y! * k)).reverse(), 28), s);
  // hex washer head for case and PSU screws, round pan head for the rest
  if (kind === 'hex') head(b, s, ngon(() => 0.0036, 6), 0.0007, 0.0026, 0.0004, 0.0024);
  else head(b, s, ngon(() => 0.0032 * k, 24), 0.0007 * k, 0.0022 * k, 0.0007 * k, 0.0023 * k);
  thread(b, s, 0.0017 * k, kind === 'm2' ? 0.004 : 0.0062);
  return b;
}

/** Knurled thumbscrew with a shoulder and a cross slot. */
export function thumbParts(): Builder {
  const b = new Builder();
  const s = swatch(0xc2c7ce, 0.3, 0.95);
  b.cyl(0.0052, 0.0052, 0.0016, s, 0, 0.0008, 0, 'y', 28);
  head(b, s, ngon((i) => (i % 2 ? 0.0062 : 0.0067), 56), 0.0015, 0.007, 0.0005, 0.0028);
  thread(b, s, 0.0017, 0.007);
  return b;
}

/** Brass hex standoff: seat on the motherboard tray, threaded hole on top. */
function standoffParts(): Builder {
  const b = new Builder();
  const s = swatch(0xd0a03c, 0.3, 0.9);
  const body = ngon(() => 0.0033, 6);
  body.holes.push(new THREE.Path().absarc(0, 0, 0.0015, 0, 6.2832, true));
  b.add(indexed(new THREE.ExtrudeGeometry(body, { depth: 0.0054, bevelThickness: 0.0003, bevelSize: 0.0003, bevelSegments: 1, curveSegments: 8 })), s, 0, 0.0057, 0, Math.PI / 2);
  b.cyl(0.0016, 0.0016, 0.0002, swatch(0x3a2a0c, 0.8), 0, 0.0042, 0, 'y', 14);
  thread(b, s, 0.0017, 0.005);
  return b;
}

const cache = new Map<string, THREE.BufferGeometry>();
export function fastenerGeometry(type: string): THREE.BufferGeometry {
  const look: ScrewLook = type === 'thumb' ? 'thumb' : type === 'standoff' ? 'standoff' : type === 'm2' ? 'm2' : type === 'psu' || type === 'bracket' ? 'hex' : 'pan';
  let g = cache.get(look);
  if (!g) cache.set(look, (g = (look === 'thumb' ? thumbParts() : look === 'standoff' ? standoffParts() : screwParts(look)).build().geometry));
  return g;
}

/** An empty threaded hole: dark bore with a bright countersunk rim. */
export function holeGeometry(): THREE.BufferGeometry {
  let g = cache.get('hole');
  if (!g) {
    const b = new Builder();
    b.cyl(0.0024, 0.0024, 0.0002, swatch(0x040506, 0.95), 0, 0.0002, 0, 'y', 18);
    b.add(new THREE.TorusGeometry(0.0029, 0.00055, 6, 24).rotateX(Math.PI / 2), swatch(0x9aa0a8, 0.35, 0.9), 0, 0.0002, 0);
    cache.set('hole', (g = b.build().geometry));
  }
  return g;
}
