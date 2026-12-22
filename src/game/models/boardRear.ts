import type { MotherboardDef } from '../../sim/parts/types';
import { swatch, type Swatch } from './atlas';
import { C } from './boardParts';
import type { BoardStyle } from './boardStyle';
import type { Plan, Print } from './partKit';

const FACE = -1.5; // the connectors reach just past the board edge
const DEPTH = 17;

/** Sheet-metal connector shell, open towards the rear (-u). */
function shell(p: Plan, v: number, w: number, y: number, h: number, s: Swatch, inside: Swatch): void {
  const u = FACE + DEPTH / 2;
  const t = 0.7;
  for (const k of [-1, 1]) {
    p.bit(DEPTH, h, t, s, u, v + (k * (w - t)) / 2, y);
    p.bit(DEPTH, t, w, s, u, v, k > 0 ? y + h - t : y);
  }
  p.bit(1, h - t, w - t, inside, FACE + 9, v, y + t / 2);
  p.bit(t, h, w, s, FACE + DEPTH - t / 2, v, y);
}

const usbA = (p: Plan, v: number, y: number, tongue: Swatch): void => {
  shell(p, v, 14.6, y, 7.4, C.steel(), C.well());
  p.bit(8.5, 1.8, 11, tongue, FACE + 4.8, v, y + 4);
  for (let i = 0; i < 4; i++) p.bit(6, 0.2, 1, C.gold(), FACE + 4, v - 3.6 + i * 2.4, y + 3.85);
};

/** The block of rear connectors, plus the plastic cover on better boards. Port rows match the case's I/O shield. */
export function rearPorts(p: Plan, pr: Print, st: BoardStyle, d: MotherboardDef, cover: readonly [number, number, number, number]): void {
  const blue = swatch(0x2a62b8, 0.45), red = swatch(0xc03028, 0.45);
  const fast = d.tier >= 3 ? red : blue;
  const stack = (v: number, tongues: Swatch[]): void => {
    tongues.forEach((t, i) => usbA(p, v, 0.6 + i * 7.9, t));
    for (const k of [-1, 1]) for (const a of [4, 10]) p.bit(3.4, 0.12, 1.4, C.well(), FACE + a + 1, v + k * 3.6, 0.6 + tongues.length * 7.9 - 0.52);
  };
  stack(26, [blue, blue]);
  stack(44, [fast, fast]);
  // network jack over two USB ports
  stack(63, [blue]);
  shell(p, 63, 15.8, 8.6, 13.4, C.steel(), C.well());
  for (let i = 0; i < 8; i++) p.bit(6, 0.3, 0.5, C.gold(), FACE + 5, 63 - 3.6 + i * 1.03, 19.8);
  p.bit(1, 1.6, 2.6, swatch(0x45d968, 0.4), FACE - 0.1, 63 - 5.6, 9.6).bit(1, 1.6, 2.6, swatch(0xffae2b, 0.4), FACE - 0.1, 63 + 5.6, 9.6);
  // HDMI below DisplayPort
  shell(p, 82, 15.2, 1, 6, C.steel(), C.well());
  p.bit(7, 1.1, 10, C.soft(), FACE + 4, 82, 3.4);
  shell(p, 82, 17, 8.6, 6.4, C.black(), C.well());
  p.bit(7, 1.2, 11.5, C.soft(), FACE + 4, 82, 11.4);
  // USB-C below USB-A
  shell(p, 100, 9.4, 2, 3.6, C.steel(), C.well());
  p.bit(6, 0.7, 6.4, C.soft(), FACE + 4, 100, 3.5);
  usbA(p, 100, 8.5, red);
  // audio jacks
  const jacks = [0x6fd66b, 0x4a9be0, 0xe67fa6];
  p.put(DEPTH, 24.5, 13, C.black(), FACE + DEPTH / 2 + 0.8, 118, 0.4, 0.5);
  jacks.forEach((c, i) => {
    const y = p.y(5 + i * 7.8);
    p.b.cyl(0.0037, 0.0037, 0.0012, swatch(c, 0.4), p.x(FACE + 0.5), y, p.z(118), 'x', 18);
    p.b.cyl(0.0018, 0.0018, 0.0014, C.well(), p.x(FACE + 0.45), y, p.z(118), 'x', 12);
  });
  if (/WIFI|\/ax/i.test(d.model)) for (const v of [131, 140]) {
    // Wi-Fi antenna sockets on their radio module
    p.put(13, 6, 8, C.steel(), 7, v, 0.4, 0.4);
    p.b.cyl(0.0031, 0.0031, 0.009, C.gold(), p.x(FACE - 1), p.y(6.5), p.z(v), 'x', 12);
  }
  if (!st.cover) return;
  // cover: roof with a sloped inner edge and a cheek at each end, connectors stay visible below
  const v0 = 18, v1 = 126, mid = (v0 + v1) / 2, len = v1 - v0;
  const skin = swatch(0x17181c, 0.5);
  p.bar([[1, 25.5], [17, 25.5], [17, 1], [19, 1], [19, 24], [15, 29.5], [1, 29.5]], len, skin, 0, mid, 'v', 0, 0.6);
  for (const v of [v0, v1]) p.bar([[1, 4], [18, 1], [18, 24], [14.5, 29], [1, 29]], 1.6, skin, 0, v, 'v', 0, 0.3);
  for (let i = 0; i < 6; i++) p.put(10, 0.6, 1.4, i % 3 ? swatch(0x2b2d33, 0.5) : st.accent, 8, v1 - 8 - i * 3.2, 29.2, 0.2);
  pr.up(cover, 0.062, 0.0118, p.x(8), p.y(29.62), p.z(mid - 10), Math.PI / 2);
}
