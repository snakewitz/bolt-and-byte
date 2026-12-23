import * as THREE from 'three';
import { boardPlaneX, rearSlots } from '../../sim/machine/layout';
import type { CaseDef } from '../../sim/parts/types';
import { Builder, swatch } from './atlas';
import { slotCover } from './caseInside';
import { socketParts, type SocketOpts, type SocketType } from './ports';
import { psuRear } from './psu';
import { rect, sheet } from './sheet';

/** What changes with the installed parts (I/O shield, card bracket, power supply rear) plus the front I/O. One mesh. */
export interface DetailInput {
  c: CaseDef;
  mobo: boolean;
  /** Rear covers taken by the card, and where its unused outputs sit. */
  gpu: { ys: readonly [number, number]; otherX: readonly number[] } | null;
  psu: { pos: [number, number, number]; size: [number, number, number] } | null;
}

export function buildCaseDetail(inp: DetailInput, into?: Builder): THREE.Group {
  const { c } = inp;
  const [w, h, dd] = c.size;
  const b = into ?? new Builder();
  const zr = -dd / 2;
  const plane = boardPlaneX(c);
  const yAt = (v: number): number => h / 2 - c.topGapMm / 1000 - v / 1000;
  const metal = swatch(0x9ea4ac, 0.4, 0.9);
  const dark = swatch(0x07080a, 0.9);
  const rearSocket = (t: SocketType, x: number, y: number, o: SocketOpts = {}): Builder => b.merge(socketParts(t, o), x, y, zr - 0.002, 0, Math.PI);

  // ---- motherboard I/O shield ----
  if (inp.mobo) {
    sheet(b, metal, 'z-', zr - 0.0016, [-(plane + 0.0015), yAt(110.5), -(plane - 0.0455), Math.min(yAt(-8.5), h / 2 - 0.003)], [], 0.0014, 0.002);
    for (const [v, t] of [[3, 0x17191d], [23, 0x2a5fb0], [42, 0xb8302c]] as const) for (const k of [0, 9]) rearSocket('usb', plane - 0.02, yAt(v + k), { tongue: t });
    [0x5fbf72, 0x5aa7e0, 0xe58aa8].forEach((t, i) => rearSocket('audio', plane - 0.032 + i * 0.012, yAt(101), { tongue: t }));
  }

  // ---- expansion slots: the card's bracket with its outputs, blanking plates for the rest ----
  const s = rearSlots(c);
  const cover = swatch(c.color >= 0xe0e0e0 ? 0x6d737b : 0x24272c, 0.45, 0.6);
  for (const y of s.ys) if (!inp.gpu?.ys.includes(y)) slotCover(b, cover, s.x0, s.x1, y, zr);
  if (inp.gpu) {
    const [ya, yb] = inp.gpu.ys;
    const holes: THREE.Path[] = [];
    // exhaust slots in the lower half, the outputs above
    for (let x = s.x0 + 0.012; x < s.x1 - 0.006; x += 0.0062) holes.push(rect(-x, yb - 0.001, 0.0036, 0.0125, 0.0016));
    sheet(b, metal, 'z-', zr - 0.002, [-s.x1 - 0.002, yb - 0.0092, -(s.screwX - 0.007), ya + 0.0106], holes, 0.0018, 0.0015);
    b.box(s.x1 - s.x0 - 0.01, 0.0118, 0.0002, dark, (s.x0 + s.x1) / 2, yb - 0.001, zr - 0.0001, 0);
    b.box(0.0009, 0.034, 0.0006, dark, s.screwX + 0.0076, (ya + yb) / 2, zr - 0.0021, 0); // fold line of the tab
    for (const x of inp.gpu.otherX) {
      b.box(0.0186, 0.0078, 0.0012, swatch(0x6b7077, 0.35, 0.9), x, ya, zr - 0.0024, 0.0004);
      b.box(0.016, 0.0052, 0.0006, dark, x, ya, zr - 0.0029, 0);
      b.box(0.012, 0.0011, 0.0004, swatch(0x5d636b, 0.6), x, ya + 0.0006, zr - 0.0032, 0);
    }
  }

  // ---- power supply seen from behind ----
  if (inp.psu) {
    const r = new Builder();
    psuRear(r, Math.min(inp.psu.size[0], w - 0.004), inp.psu.size[1], false);
    b.merge(r, inp.psu.pos[0], inp.psu.pos[1], zr - 0.003, 0, Math.PI);
  }

  // ---- front: power and reset button, ports ----
  const rowY = h / 2 - 0.035;
  const zf = dd / 2;
  const lim = w / 2 - 0.012;
  const cap = new THREE.LatheGeometry([[0, 0.0052], [0.006, 0.0056], [0.0092, 0.0066], [0.0102, 0.0062], [0.0104, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 32);
  b.add(cap, swatch(0xc9cdd4, 0.3, 0.9), 0.035, rowY, zf - 0.0004, Math.PI / 2);
  b.add(new THREE.TorusGeometry(0.0121, 0.0011, 8, 32), swatch(0xbfe9cf, 0.4), 0.035, rowY, zf + 0.0004); // frosted light ring
  b.add(new THREE.TorusGeometry(0.0031, 0.00045, 6, 20, 5.0), swatch(0x3a3f47, 0.5), 0.035, rowY, zf + 0.0052, 0, 0, Math.PI / 2 + 0.64);
  b.box(0.0009, 0.0034, 0.0007, swatch(0x3a3f47, 0.5), 0.035, rowY + 0.0026, zf + 0.0052, 0);
  if (lim > 0.074) b.cyl(0.0036, 0.0036, 0.003, swatch(0x3a3e45, 0.5), 0.066, rowY, zf + 0.0008, 'z', 18);
  for (const [t, x] of [['usbc', -0.052], ['audio', -0.069], ['audio', -0.081]] as const) if (-x < lim - 0.004) b.merge(socketParts(t), x, rowY, zf + 0.0005);
  const g = new THREE.Group();
  if (into) return g;
  const mesh = b.build();
  mesh.userData['merged'] = true;
  g.add(mesh);
  return g;
}

export function disposeDetail(root: THREE.Object3D): void {
  root.traverse((o) => {
    if (o.userData['merged']) (o as THREE.Mesh).geometry.dispose();
  });
}
