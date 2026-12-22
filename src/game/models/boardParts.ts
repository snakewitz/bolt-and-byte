import { swatch, type Swatch } from './atlas';
import { rectPts, type Plan } from './partKit';

/** Components soldered to a board (millimeters, on a Plan whose y = 0 is the PCB surface). */
export const C = {
  black: (): Swatch => swatch(0x121316, 0.5),
  soft: (): Swatch => swatch(0x1d1f23, 0.62),
  well: (): Swatch => swatch(0x050506, 0.9),
  grey: (): Swatch => swatch(0x6d727b, 0.5),
  white: (): Swatch => swatch(0xe4e2d8, 0.5),
  gold: (): Swatch => swatch(0xd9ad45, 0.28, 0.95),
  steel: (): Swatch => swatch(0x9ba1a9, 0.32, 0.95),
  tin: (): Swatch => swatch(0x858b93, 0.45, 0.85),
  chip: (): Swatch => swatch(0x0d0e10, 0.42),
  choke: (): Swatch => swatch(0x4a4d52, 0.62, 0.35),
  mlcc: (): Swatch => swatch(0xa88a62, 0.5),
  resistor: (): Swatch => swatch(0x16171a, 0.35),
};

/** Mini-Fit style power socket: every pin has its own chamber. `cols` along u, `rows` along v. */
export function powerSocket(p: Plan, cols: number, rows: number, u: number, v: number, h = 11.5, y = 0, latch: 'u' | 'v' | null = null, pitch = 4.2, body = C.black()): void {
  const w = cols * pitch, d = rows * pitch, t = 0.75;
  p.put(w + t, 3, d + t, body, u, v, y, 0.2);
  for (let i = 0; i <= cols; i++) p.bit(t, h, d + t, body, u - w / 2 + i * pitch, v, y);
  for (let j = 0; j <= rows; j++) p.bit(w + t, h, t, body, u, v - d / 2 + j * pitch, y);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) p.bit(1.1, h - 4, 1.1, C.gold(), u - w / 2 + (i + 0.5) * pitch, v - d / 2 + (j + 0.5) * pitch, y + 2);
  if (latch === 'v') p.put(5, h * 0.55, 1.4, body, u, v + d / 2 + 0.9, y + h * 0.4, 0.3);
  if (latch === 'u') p.put(1.4, h * 0.55, 5, body, u - w / 2 - 0.9, v, y + h * 0.4, 0.3);
}

/** Long slot with a contact slit, running along v (DIMM) or u (PCIe). `keys` = positions of the key bridges from the centre. */
export function edgeSlot(p: Plan, along: 'u' | 'v', len: number, u: number, v: number, o: { w: number; h: number; slit: number; body: Swatch; keys: number[]; teeth: number; armor?: boolean }): void {
  const wall = (o.w - o.slit) / 2;
  const at = (a: number, across: number, w: number, h: number, d: number, s: Swatch, y: number, soft = false): void => {
    if (along === 'v') p[soft ? 'put' : 'bit'](d, h, w, s, u + across, v + a, y);
    else p[soft ? 'put' : 'bit'](w, h, d, s, u + a, v + across, y);
  };
  at(0, 0, len, 2.2, o.w, o.body, 0);
  for (const k of [-1, 1]) {
    // chamfered lead-in: the wall is a pentagon, higher on the outside
    const c = (o.slit + wall) / 2;
    const i = (-k * wall) / 2, e = (k * wall) / 2;
    const prof: [number, number][] = [[i, 0], [e, 0], [e, o.h - 0.3], [e - k * 0.3, o.h], [i + k * 0.5, o.h], [i, o.h - 1]];
    p.bar(prof, len, o.body, along === 'v' ? u + k * c : u, along === 'u' ? v + k * c : v, along);
    if (o.armor) at(0, k * (o.w / 2 + 0.25), len + 1, o.h - 1.2, 0.5, C.steel(), 0.2);
    for (let t = 0; t < o.teeth; t++) {
      const a = -len / 2 + 2 + ((len - 4) * (t + 0.5)) / o.teeth;
      if (!o.keys.some((q) => Math.abs(q - a) < 1.6)) at(a, k * (o.slit / 2 - 0.12), 0.6, o.h - 3.2, 0.26, C.gold(), 2.2);
    }
  }
  for (const q of o.keys) at(q, 0, 1.7, o.h - 1.4, o.slit, o.body, 0);
  for (const k of [-1, 1]) at((k * (len - 1.2)) / 2, 0, 1.2, o.h - 0.6, o.w, o.body, 0);
}

export function dimmSlot(p: Plan, len: number, u: number, v: number, key: number, o: { body: Swatch; latch: Swatch; armor: boolean }): void {
  edgeSlot(p, 'v', len + 5, u, v, { w: 6.6, h: 8.2, slit: 2, body: o.body, keys: [key], teeth: 26, armor: o.armor });
  for (const k of [-1, 1]) {
    // latch: a lever in its bearing block, hooked over the end of the module
    const e = v + k * (len / 2 + 4.6);
    p.put(7.2, 9.5, 4, o.body, u, e, 0, 0.5);
    p.bar([[-1.7, 2], [1.4, 2], [2.2, 13], [3.8, 14.6], [3.6, 16], [0.2, 16], [-1.9, 14.2], [-1.9, 12.6], [-0.4, 11.6]].map(([a, h]): [number, number] => [k * a!, h!]), 4.4, o.latch, u, e, 'u', 0, 0.3);
  }
}

export function pcieSlot(p: Plan, len: number, uStart: number, v: number, armor: boolean, body = C.black()): void {
  const u = uStart + len / 2;
  edgeSlot(p, 'u', len, u, v, { w: 7.4, h: 11, slit: 2, body, keys: [-len / 2 + 14.4], teeth: Math.round(len / 3), armor });
  if (len < 40) return;
  // release tab at the far end
  p.put(5, 6, 7.4, body, uStart + len + 2, v, 0, 0.5);
  p.slab([[uStart + len + 1, v - 3.5], [uStart + len + 9, v - 5.4], [uStart + len + 11, v - 3.4], [uStart + len + 11, v + 3.4], [uStart + len + 9, v + 5.4], [uStart + len + 1, v + 3.5]], 1.8, body, 6, 0.5);
  p.put(1.8, 6, 3, body, uStart + len + 1.6, v, 7, 0.4);
}

/** Vertical SATA port with the L-shaped tongue. */
export function sataPort(p: Plan, u: number, v: number, s: Swatch): void {
  const w = 14.4, d = 7.2, t = 1.1, h = 9;
  p.bit(w, 2, d, s, u, v);
  for (const k of [-1, 1]) {
    p.put(w, h, t, s, u, v + (k * (d - t)) / 2, 0, 0.3);
    p.put(t, h, d, s, u + (k * (w - t)) / 2, v, 0, 0.3);
  }
  p.bit(9.6, 6, 1.1, s, u - 0.4, v - 0.4, 1.5);
  p.bit(1.1, 6, 2.4, s, u + 4, v + 1, 1.5);
  for (let i = 0; i < 7; i++) p.bit(0.6, 5, 0.2, C.gold(), u - 4 + i * 1.15, v + 0.25, 1.9);
}

/** Pin header: plastic strip with square gold pins (cols along u). */
export function pinHeader(p: Plan, cols: number, rows: number, u: number, v: number, s: Swatch, o: { back?: boolean; skip?: number; shroud?: boolean } = {}): void {
  const q = 2.54;
  p.put(cols * q, 2.4, rows * q, s, u, v, 0, 0.3);
  for (let i = 0; i < cols * rows; i++) if (i !== o.skip) p.bit(0.64, 8.4, 0.64, C.gold(), u + ((i % cols) - (cols - 1) / 2) * q, v + (Math.floor(i / cols) - (rows - 1) / 2) * q);
  if (o.back) p.put(6, 8, 1, s, u, v - rows * q * 0.5 - 0.3, 0, 0.3);
  if (o.shroud) for (const k of [-1, 1]) {
    p.put(cols * q + 5, 9, 1, s, u, v + k * (rows * q * 0.5 + 1), 0, 0.3);
    p.put(1, 9, rows * q + 3, s, u + k * (cols * q * 0.5 + 2.2), v, 0, 0.3);
  }
}

/** Solid polymer capacitor: aluminium can, base plate and the coloured polarity segment. */
export function solidCap(p: Plan, r: number, h: number, u: number, v: number, mark: Swatch, can = C.tin()): void {
  p.bit(r * 2.05, 0.9, r * 2.05, C.black(), u, v);
  p.can(r, h - 0.4, can, u, v, 0.4, 14);
  p.can(r - 0.25, 0.4, can, u, v, h - 0.05, 14, r - 0.55);
  p.bit(r * 1.25, 0.12, r * 0.62, mark, u, v - r * 0.42, h + 0.32);
}

/** Molded power inductor with its two solder terminals. */
export function choke(p: Plan, size: number, u: number, v: number): void {
  p.slab(rectPts(u, v, size, size, 1), 6.4, C.choke(), 0.4, 0.5);
  p.bit(size * 0.5, 0.5, size + 1.6, C.tin(), u, v);
}

/** Chip with legs on two or four sides. */
export function chip(p: Plan, w: number, d: number, u: number, v: number, sides: 2 | 4 = 4, h = 1.3): void {
  p.put(w, h, d, C.chip(), u, v, 0.2, 0.3);
  p.can(0.5, 0.05, C.grey(), u - w / 2 + 1.2, v - d / 2 + 1.2, h + 0.2, 8);
  const pitch = 1.1;
  const nu = Math.floor((w - 1) / pitch), nv = Math.floor((d - 1) / pitch);
  for (const k of [-1, 1]) {
    for (let i = 0; i < nu; i++) p.bit(0.45, 0.35, 1, C.tin(), u + (i - (nu - 1) / 2) * pitch, v + k * (d / 2 + 0.35));
    if (sides === 4) for (let i = 0; i < nv; i++) p.bit(1, 0.35, 0.45, C.tin(), u + k * (w / 2 + 0.35), v + (i - (nv - 1) / 2) * pitch);
  }
}

/** Ceramic capacitor or resistor, 1.6 x 0.8 mm, with tinned ends. */
export function smd(p: Plan, u: number, v: number, turn: boolean, kind: 'c' | 'r'): void {
  const h = kind === 'c' ? 0.9 : 0.55;
  const s = kind === 'c' ? C.mlcc() : C.resistor();
  if (turn) p.bit(1, h, 1.2, s, u, v).bit(0.94, h - 0.06, 2, C.tin(), u, v);
  else p.bit(1.2, h, 1, s, u, v).bit(2, h - 0.06, 0.94, C.tin(), u, v);
}

/** Coin cell in its holder with the spring clip. */
export function battery(p: Plan, u: number, v: number): void {
  p.can(11.8, 2.4, C.black(), u, v, 0, 28);
  p.put(8, 4.2, 5, C.black(), u, v + 10.6, 0, 0.5);
  p.can(10, 3.2, C.steel(), u, v, 1.4, 32);
  p.can(9.2, 0.25, C.tin(), u, v, 4.5, 32);
  p.put(3.4, 0.5, 7, C.steel(), u, v - 9.4, 4.7, 0.15);
  p.put(3.4, 4.6, 0.6, C.steel(), u, v - 12.4, 0.4, 0.15);
}
