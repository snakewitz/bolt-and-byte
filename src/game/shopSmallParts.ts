import * as THREE from 'three';
import { Builder, swatch } from './models/atlas';
import { extrude, ring, type Pt } from './shopShapes';

/** Bits that appear in several places of the shop. */

/** Case fan, face +z, centered. */
export function fanFrameParts(size: number, color: number, hub = 0x3a3e46, blade = 0x2a2d33): Builder {
  const b = new Builder();
  const s = size / 2;
  const c = size * 0.06;
  const outline: Pt[] = [[-s + c, -s], [s - c, -s], [s, -s + c], [s, s - c], [s - c, s], [-s + c, s], [-s, s - c], [-s, -s + c]];
  const holes = [ring(s * 0.93, 32), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => ring(size * 0.018, 8, x! * s * 0.86, y! * s * 0.86))];
  const f = swatch(color, 0.5);
  b.add(extrude(outline, size * 0.2, { bevel: size * 0.006, holes }), f);
  b.cyl(size * 0.17, size * 0.17, size * 0.17, swatch(hub, 0.4), 0, 0, 0, 'z', 20);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.PlaneGeometry(s * 0.6, size * 0.2, 4, 2);
    const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let k = 0; k < p.count; k++) p.setZ(k, p.getY(k) * (0.75 - p.getX(k) * 2.4 / size * 0.5));
    g.computeVertexNormals();
    const front = g.translate(s * 0.6, 0, 0);
    const back = front.clone();
    back.setIndex(Array.from(back.index!.array).reverse());
    back.computeVertexNormals();
    for (const h of [front, back]) b.add(h, swatch(blade, 0.45), 0, 0, 0, 0, 0, (i / 9) * Math.PI * 2);
  }
  for (const a of [0.785, 2.356]) b.box(size * 0.95, size * 0.03, size * 0.02, f, 0, 0, -size * 0.09, 0, 0, 0, a);
  return b;
}

/** Finned heat sink standing on the floor. */
export function heatsink(w: number, h: number, color: number): Builder {
  const b = new Builder();
  const m = swatch(color, 0.4, 0.8);
  b.box(w, h * 0.25, w, m, 0, h * 0.125, 0, 0);
  const n = Math.round(w / 0.0042);
  for (let i = 0; i < n; i++) b.box(0.0014, h * 0.78, w, m, -w / 2 + 0.0008 + (i * (w - 0.0016)) / (n - 1), h * 0.6, 0, 0);
  return b;
}
