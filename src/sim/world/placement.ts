/** Pure placement rules: where can a carried item be put down? No rendering imports. */
export interface Vec3 {
  x: number;
  y: number;
  z: number;
}
export interface Aabb {
  min: Vec3;
  max: Vec3;
}
/** A horizontal, upward-facing rectangle at height y that items can rest on. */
export interface Surface {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  y: number;
}
export interface ItemKindDef {
  id: string;
  /** Friendly name shown in prompts. */
  name: string;
  /** Short text printed on the box. */
  label: string;
  /** width (x), height (y), depth (z) in meters */
  size: readonly [number, number, number];
  /** kg */
  weight: number;
  twoHanded: boolean;
  color: number;
}
export interface ItemState {
  id: string;
  kind: string;
  /** Center of the item. */
  x: number;
  y: number;
  z: number;
  /** Placed items are always a multiple of 90 degrees. */
  rotY: number;
}

export const QUARTER = Math.PI / 2;
const EPS = 1e-4;

export function quantizeRot(rotY: number): number {
  const q = Math.round(rotY / QUARTER) % 4;
  return ((q + 4) % 4) * QUARTER;
}

/** Footprint (x extent, z extent) after rotating by a multiple of 90 degrees. */
export function footprint(size: readonly [number, number, number], rotY: number): [number, number] {
  const odd = Math.abs(Math.round(rotY / QUARTER)) % 2 === 1;
  return odd ? [size[2], size[0]] : [size[0], size[2]];
}

export function itemAabb(size: readonly [number, number, number], x: number, y: number, z: number, rotY: number): Aabb {
  const [fx, fz] = footprint(size, rotY);
  return {
    min: { x: x - fx / 2, y: y - size[1] / 2, z: z - fz / 2 },
    max: { x: x + fx / 2, y: y + size[1] / 2, z: z + fz / 2 },
  };
}

export function aabbOverlap(a: Aabb, b: Aabb): boolean {
  return (
    a.min.x < b.max.x - EPS && a.max.x > b.min.x + EPS &&
    a.min.y < b.max.y - EPS && a.max.y > b.min.y + EPS &&
    a.min.z < b.max.z - EPS && a.max.z > b.min.z + EPS
  );
}

export type PlaceReason = 'no-surface' | 'overhang' | 'blocked';

export interface PlacementResult {
  /** A surface was hit by the ray (even if the spot is invalid). */
  hit: boolean;
  valid: boolean;
  reason?: PlaceReason;
  /** Center of the item when placed. */
  x: number;
  y: number;
  z: number;
  surfaceId?: string;
}

export interface PlacementQuery {
  origin: Vec3;
  dir: Vec3;
  maxDist: number;
  size: readonly [number, number, number];
  rotY: number;
  surfaces: readonly Surface[];
  /** Static furniture, walls, other items, the bench machine ... */
  blockers: readonly Aabb[];
}

/**
 * Casts a ray against horizontal surfaces, snaps the item onto the nearest one hit
 * (pushing it inward so it does not hang over the edge) and validates the spot.
 */
export function findPlacement(q: PlacementQuery): PlacementResult {
  const none: PlacementResult = { hit: false, valid: false, reason: 'no-surface', x: 0, y: 0, z: 0 };
  if (q.dir.y > -1e-6) return none;
  let best: { s: Surface; t: number; px: number; pz: number } | null = null;
  for (const s of q.surfaces) {
    const t = (s.y - q.origin.y) / q.dir.y;
    if (t <= 0 || t > q.maxDist) continue;
    const px = q.origin.x + q.dir.x * t;
    const pz = q.origin.z + q.dir.z * t;
    if (px < s.minX || px > s.maxX || pz < s.minZ || pz > s.maxZ) continue;
    if (!best || t < best.t) best = { s, t, px, pz };
  }
  if (!best) return none;

  const [fx, fz] = footprint(q.size, q.rotY);
  const hx = fx / 2;
  const hz = fz / 2;
  const { s } = best;
  const y = s.y + q.size[1] / 2;
  if (s.maxX - s.minX < fx - EPS || s.maxZ - s.minZ < fz - EPS) {
    return { hit: true, valid: false, reason: 'overhang', x: best.px, y, z: best.pz, surfaceId: s.id };
  }
  const x = Math.min(Math.max(best.px, s.minX + hx), s.maxX - hx);
  const z = Math.min(Math.max(best.pz, s.minZ + hz), s.maxZ - hz);
  const box = itemAabb(q.size, x, y, z, q.rotY);
  for (const b of q.blockers) {
    if (aabbOverlap(box, b)) return { hit: true, valid: false, reason: 'blocked', x, y, z, surfaceId: s.id };
  }
  return { hit: true, valid: true, x, y, z, surfaceId: s.id };
}
