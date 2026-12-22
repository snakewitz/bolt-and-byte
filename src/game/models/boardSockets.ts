import type { MotherboardDef } from '../../sim/parts/types';
import { swatch } from './atlas';
import { C } from './boardParts';
import { rectPts, ring, type Plan, type Print } from './partKit';

/**
 * CPU sockets. The CPU sits with its underside 4 mm above the board and its heat spreader top at 10 mm,
 * so everything here leaves that space free.
 */
export function cpuSocket(p: Plan, pr: Print, socket: MotherboardDef['socket'], u: number, v: number, cell: { x: number; y: number; size: number }): void {
  const steel = C.steel();
  const frame = swatch(0x8f959e, 0.36, 0.95);
  const pga = socket === 'AM4';
  const cw = socket === 'LGA1700' ? 45 : 40;
  const cd = socket === 'LGA1700' ? 37.5 : 40;
  const field = pr.cell(cell.x, cell.y, cell.size, cell.size, (g, w) => {
    g.fillStyle = pga ? '#17181b' : '#1c1a16';
    g.fillRect(0, 0, w, w);
    const n = pga ? 39 : 48;
    const q = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const di = Math.abs(i - (n - 1) / 2), dj = Math.abs(j - (n - 1) / 2);
      if (pga ? di < 6 && dj < 6 : di < 7 && dj < 5) continue; // empty centre
      if (pga && i < 2 && j < 2) continue; // key corner
      if (pga) {
        g.fillStyle = '#000';
        g.fillRect(i * q + q * 0.2, j * q + q * 0.2, q * 0.6, q * 0.6);
        g.fillStyle = '#6b5a30';
        g.fillRect(i * q + q * 0.38, j * q + q * 0.38, q * 0.3, q * 0.3);
      } else {
        g.fillStyle = (i + j) % 2 ? '#e2b852' : '#b98d33';
        g.fillRect(i * q + q * 0.22, j * q + q * 0.3, q * 0.6, q * 0.38);
      }
    }
    if (!pga) for (let k = 0; k < 14; k++) {
      g.fillStyle = k % 3 ? '#a88a62' : '#3a3c40'; // tiny capacitors in the middle of the socket
      g.fillRect(w * 0.38 + (k % 5) * w * 0.05, w * 0.42 + Math.floor(k / 5) * w * 0.055, w * 0.03, w * 0.022);
    }
  });
  if (pga) {
    // AM4: flat cover with a hole per pin, cam box at the top and the locking lever along the side
    p.slab(rectPts(u, v, 46, 46, 1), 2.4, C.black(), 0, 0.2);
    p.slab(rectPts(u, v, 44, 44, 2), 3.85, C.soft(), 0, 0.3);
    p.put(44, 5, 6, C.soft(), u, v - 24.5, 0, 0.6);
    p.put(9, 6, 7, C.soft(), u + 19, v - 24.5, 0, 0.6);
    pr.up(field, 0.0385, 0.0385, p.x(u), p.y(3.92), p.z(v));
    p.wire([[u + 6, 4.4, v - 24.5], [u + 22, 4.4, v - 24.5], [u + 25.4, 4.2, v - 22], [u + 25.6, 3.4, v], [u + 25.6, 3.4, v + 22], [u + 26.6, 4, v + 26], [u + 30, 5.5, v + 27]], 0.95, steel, 44);
    p.put(3.4, 4.6, 3, C.soft(), u + 24, v + 18, 0, 0.4); // lever catch
    p.slab([[u - 21, v - 21], [u - 16, v - 21], [u - 21, v - 16]], 0.25, C.gold(), 3.85);
    for (const [a, b] of [[-45, -27], [45, -27], [-45, 27], [45, 27]] as const) {
      p.can(4, 1, C.black(), u + a, v + b, 0, 16).can(2.9, 6, steel, u + a, v + b, 0, 6);
      p.can(1.5, 0.1, C.well(), u + a, v + b, 5.96, 10);
    }
    return;
  }
  // LGA: contact bed, steel load frame on a hinge, lever hooked under its catch
  const am5 = socket === 'AM5';
  p.slab(rectPts(u, v, cw + 5, cd + 5, 1.5), 3.4, C.black(), 0, 0.3);
  pr.up(field, (cw - 1.5) * 0.001, (cd - 1.5) * 0.001, p.x(u), p.y(3.5), p.z(v));
  for (const k of [-1, 1]) {
    p.bit(cw + 5, 4.8, 2.2, C.black(), u, v + k * (cd / 2 + 1.4));
    p.bit(2.2, 4.8, cd + 5, C.black(), u + k * (cw / 2 + 1.4), v);
  }
  const ow = cw + (am5 ? 15 : 10), od = cd + (am5 ? 13 : 14);
  const iw = am5 ? 36.6 : 39, id = am5 ? 36.6 : 31.5;
  const hole = am5 ? rectPts(u, v, iw, id, 3) : rectPts(u, v, iw, id, 1);
  const outer: [number, number][] = [
    [u - ow / 2 + 4, v - od / 2], [u - 8, v - od / 2], [u - 6, v - od / 2 - 3], [u + 6, v - od / 2 - 3], [u + 8, v - od / 2], [u + ow / 2 - 4, v - od / 2],
    [u + ow / 2, v - od / 2 + 4], [u + ow / 2, v + od / 2 - 4], [u + ow / 2 - 4, v + od / 2], [u + 7, v + od / 2], [u + 5, v + od / 2 + 4], [u - 5, v + od / 2 + 4], [u - 7, v + od / 2], [u - ow / 2 + 4, v + od / 2], [u - ow / 2, v + od / 2 - 4], [u - ow / 2, v - od / 2 + 4],
  ];
  p.slab(outer, 1.2, frame, 5.35, 0.3, [hole]);
  // raised stiffening ribs next to the opening
  for (const k of [-1, 1]) p.put(2, 0.8, id + 2, frame, u + k * (iw / 2 + 2.6), v, 6.3, 0.35);
  p.put(ow - 6, 5.2, 4, frame, u, v - od / 2 - 1.4, 0, 0.8); // hinge block
  p.put(ow - 6, 5.2, 3, frame, u, v + od / 2 - 0.5, 0, 0.6);
  const lx = u + ow / 2 + 3;
  p.wire([[u - 12, 4, v - od / 2 - 3.6], [lx - 3, 4, v - od / 2 - 3.6], [lx, 4.4, v - od / 2 - 0.5], [lx, 4.6, v], [lx, 4.6, v + od / 2 - 4], [lx + 1, 5.6, v + od / 2 + 1], [lx + 4, 7, v + od / 2 + 3]], 1.05, steel, 44);
  p.put(3, 6.6, 4, frame, lx + 1.6, v + od / 2 - 8, 0, 0.5);
  if (am5) for (const a of [-1, 1]) for (const b of [-1, 1]) p.can(3.4, 6.6, steel, u + a * (ow / 2 - 2.6), v + b * (od / 2 - 2.8), 0, 18).can(2.2, 0.12, C.tin(), u + a * (ow / 2 - 2.6), v + b * (od / 2 - 2.8), 6.6, 6);
  p.slab(ring(u - cw / 2 + 3, v + cd / 2 + 4.4, 0.9, 3), 0.1, C.white(), 6.56);
}
