import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Fan wheel, axis y: domed hub, `n` swept blades with twist and thickness, thin tip ring. `depth` = blade height along the axis at the hub. */
export function impeller(r: number, depth: number, n: number, opts: { hub?: number; ring?: boolean; sweep?: number } = {}): THREE.BufferGeometry {
  const hub = r * (opts.hub ?? 0.3);
  const sweep = opts.sweep ?? 0.55;
  const parts: THREE.BufferGeometry[] = [];
  const dome: [number, number][] = [[hub * 0.98, -depth * 0.55], [hub, depth * 0.42], [hub * 0.93, depth * 0.55], [hub * 0.6, depth * 0.6], [0.0001, depth * 0.6]];
  parts.push(new THREE.LatheGeometry(dome.map(([x, y]) => new THREE.Vector2(x, y)), 28));
  if (opts.ring !== false) parts.push(new THREE.TorusGeometry(r, r * 0.022, 6, 48).rotateX(Math.PI / 2));
  const NR = 7;
  const NC = 5;
  const chord = ((Math.PI * 2) / n) * 0.86;
  const thick = Math.max(0.0004, r * 0.011);
  for (let k = 0; k < n; k++) {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (const side of [1, -1]) {
      const base = pos.length / 3;
      for (let i = 0; i < NR; i++) {
        const t = i / (NR - 1);
        const rr = hub * 0.97 + (r * 0.955 - hub * 0.97) * t;
        const a0 = (k / n) * Math.PI * 2 + sweep * t * t;
        const high = depth * (1 - 0.45 * t); // flatter towards the tip
        for (let j = 0; j < NC; j++) {
          const c = j / (NC - 1) - 0.5;
          const a = a0 + c * chord * (1 - 0.12 * t);
          const y = -c * high + (0.25 - c * c) * high * 0.35 + (side * thick * (1 - Math.abs(c) * 1.4)) / 2;
          pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr);
          uv.push(t, j / (NC - 1));
        }
      }
      for (let i = 0; i < NR - 1; i++) for (let j = 0; j < NC - 1; j++) {
        const a = base + i * NC + j;
        const [b, c, d] = [a + 1, a + NC, a + NC + 1];
        if (side > 0) idx.push(a, b, c, b, d, c);
        else idx.push(a, c, b, b, c, d);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged;
}
