import * as THREE from 'three';
import { Builder, swatch } from './models/atlas';
import { card } from './models/benchModel';
import { extrude, ring, type PrintSheet, type Pt } from './shopShapes';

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

/** Coiled cable with a hook-and-loop tie, lying flat (axis = y). */
export function cableCoil(r: number, wire: number, color: number, turns = 5): Builder {
  const b = new Builder();
  const s = swatch(color, 0.55);
  for (let i = 0; i < turns; i++) b.add(new THREE.TorusGeometry(r - (i % 3) * wire * 1.7, wire, 5, 28), s, (i % 2) * wire, wire + Math.floor(i / 2) * wire * 1.6, ((i * 7) % 3) * wire * 0.5, Math.PI / 2);
  for (const k of [-1, 1]) b.box(wire * 9, wire * 7, 0.014, swatch(0x17181b, 0.9), k * (r - wire * 1.6), wire * 2.6, 0, 0.001);
  for (const k of [-1, 1]) b.box(0.03, 0.014, 0.012, swatch(0x24262b, 0.5), k * 0.018, wire * 3, r * 0.55 + k * 0.008, 0.002, 0, 0.6 * k);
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

/**
 * Drawer front like the ones of the workbench (blue-grey steel, bar handle, card holder), built facing +z.
 * `world` = where the builder ends up in the room: the card is printed on the shop's own sheet.
 */
export function steelDrawer(b: Builder, p: PrintSheet, w: number, h: number, x: number, y: number, z: number, title: string, sub: string, world: { x: number; z: number; ry: number } = { x: 0, z: 0, ry: 0 }): void {
  const steel = swatch(0xb4b9c1, 0.32, 0.9);
  b.box(w, h, 0.02, swatch(0x55606c, 0.45, 0.25), x, y, z - 0.01, 0.003);
  const hy = y + h / 2 - 0.062;
  b.box(Math.min(0.2, w * 0.5), 0.009, 0.007, steel, x, hy, z + 0.022, 0.0028);
  for (const s of [-1, 1]) b.box(0.008, 0.009, 0.022, steel, x + s * Math.min(0.085, w * 0.21), hy, z + 0.01, 0.001);
  const ly = y + h / 2 - 0.026;
  b.box(0.118, 0.034, 0.002, steel, x, ly, z + 0.0006, 0.0008);
  const [c, s] = [Math.cos(world.ry), Math.sin(world.ry)];
  const lz = z + 0.0019;
  p.face(`card-${title}`, 160, 40, card(title, sub), 0.108, 0.027, world.x + x * c + lz * s, ly, world.z - x * s + lz * c, { ry: world.ry });
}
