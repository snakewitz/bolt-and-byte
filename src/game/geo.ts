import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export interface SoftBoxOpts {
  /** Edge radius in meters. Default: a small bevel that catches the light. */
  r?: number;
  /** Texture tile size in meters: UVs are box-projected in world scale instead of stretched over each face. */
  tile?: number;
}

/** Box projection: every face gets UVs in meters / tile, so wood or metal grain has the same scale everywhere. */
export function projectUv(g: THREE.BufferGeometry, tile: number): THREE.BufferGeometry {
  const p = g.getAttribute('position');
  const n = g.getAttribute('normal');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    const [u, v] = ay >= ax && ay >= az ? [p.getX(i), p.getZ(i)] : ax >= az ? [p.getZ(i), p.getY(i)] : [p.getX(i), p.getY(i)];
    uv[i * 2] = u / tile;
    uv[i * 2 + 1] = v / tile;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

/**
 * A box with softly rounded edges. Falls back to a plain box when it is too thin for a visible bevel.
 * Always indexed (position/normal/uv), so it merges with the built-in three.js geometries.
 */
export function softBox(w: number, h: number, d: number, o: SoftBoxOpts = {}): THREE.BufferGeometry {
  const min = Math.min(w, h, d);
  const r = Math.min(o.r ?? Math.min(0.004, min * 0.18), min * 0.49);
  if (r < 0.0004) {
    const plain = new THREE.BoxGeometry(w, h, d);
    plain.clearGroups();
    return o.tile ? projectUv(plain, o.tile) : plain;
  }
  const g = new RoundedBoxGeometry(w, h, d, r > 0.012 ? 3 : 1, r) as THREE.BufferGeometry;
  g.clearGroups();
  const count = g.getAttribute('position').count;
  g.setIndex(Array.from({ length: count }, (_, i) => i));
  return o.tile ? projectUv(g, o.tile) : g;
}
