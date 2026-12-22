import * as THREE from 'three';
import { Builder, swatch } from './atlas';
import { indexed } from './sheet';

/** Detailed I/O sockets (real proportions, meters). Socket local +z = outward; every socket is a single mesh. */
const MM = 0.001;
export type SocketType = 'hdmi' | 'usb' | 'usbc' | 'rj45' | 'c14' | 'schuko' | 'audio';
export type PlugType = 'hdmi' | 'rj45' | 'c13' | 'mains';

/** Outline in millimeters (centered). */
const OUTLINE: Record<'hdmi' | 'usb' | 'rj45' | 'c14', [number, number][]> = {
  hdmi: [[-7, 2.3], [7, 2.3], [7, 0.4], [5.3, -2.3], [-5.3, -2.3], [-7, 0.4]],
  usb: [[-6.5, 2.8], [6.5, 2.8], [6.5, -2.8], [-6.5, -2.8]],
  rj45: [[-6.2, 5.4], [-2.8, 5.4], [-2.8, 7.2], [2.8, 7.2], [2.8, 5.4], [6.2, 5.4], [6.2, -4.2], [-6.2, -4.2]],
  c14: [[-12.5, 8], [12.5, 8], [12.5, -3], [8, -8], [-8, -8], [-12.5, -3]],
};

const shape = (pts: [number, number][], grow = 0): THREE.Shape => {
  const mx = Math.max(...pts.map((p) => Math.abs(p[0])));
  const my = Math.max(...pts.map((p) => Math.abs(p[1])));
  return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * ((mx + grow) / mx) * MM, y * ((my + grow) / my) * MM)));
};
/** Walls of a socket: outline with a hole, `depth` deep, front edge at z = front. */
const collar = (outer: THREE.Shape, inner: THREE.Shape, depth: number, front: number): THREE.BufferGeometry => {
  outer.holes.push(new THREE.Path(inner.getPoints()));
  return indexed(new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: false }).translate(0, 0, front - depth));
};

export interface SocketOpts {
  /** Colour of the USB tongue (blue = 3.0, black = 2.0, red = fast). */
  tongue?: number;
}

/** The parts of a socket; the mounting surface is at about z = 0 and the well is `~2 mm` deep behind a raised rim. */
export function socketParts(type: SocketType, o: SocketOpts = {}): Builder {
  const b = new Builder();
  const metal = swatch(0xc4c8cf, 0.28, 0.95);
  const dark = swatch(0x060708, 0.9);
  const gold = swatch(0xe0b04a, 0.3, 0.9);
  const black = swatch(0x17191d, 0.5);
  const bx = (w: number, h: number, d: number, s: typeof metal, x: number, y: number, z: number): Builder => b.box(w * MM, h * MM, d * MM, s, x * MM, y * MM, z * MM, 0);
  if (type === 'audio') {
    b.add(new THREE.TorusGeometry(2.6 * MM, 1.1 * MM, 8, 20), swatch(o.tongue ?? 0x2a2d33, 0.45), 0, 0, 0.0004);
    b.cyl(2.2 * MM, 2.2 * MM, 0.4 * MM, dark, 0, 0, 0.0002, 'z', 16);
    return b;
  }
  if (type === 'usbc') {
    b.box(0.0098, 0.0042, 0.0026, metal, 0, 0, 0.0005, 0.0018);
    b.box(0.0084, 0.0028, 0.0006, dark, 0, 0, 0.0017, 0.0002);
    bx(6, 0.7, 0.5, swatch(0x6b6e75, 0.6), 0, 0, 1.95);
    return b;
  }
  if (type === 'schuko') {
    b.cyl(0.02, 0.02, 0.001, black, 0, 0, 0, 'z', 28);
    for (const x of [-9.5, 9.5]) b.cyl(0.0024, 0.0024, 0.0008, dark, x * MM, 0, 0.0004, 'z', 12);
    return b;
  }
  const out = OUTLINE[type];
  const inner = shape(out);
  const flat = (s: typeof metal, z: number): Builder => b.add(indexed(new THREE.ShapeGeometry(inner)), s, 0, 0, z);
  if (type === 'usb') {
    b.add(collar(shape(out, 0.7), inner, 0.003, 0.002), metal);
    flat(dark, -0.0006);
    bx(11.6, 1.9, 2.4, swatch(o.tongue ?? 0x2a5fb0, 0.5), 0, 0.9, 0.5);
    for (let i = 0; i < 4; i++) bx(1.1, 0.2, 2, gold, -3.6 + i * 2.4, -0.1, 0.6);
  } else if (type === 'hdmi') {
    b.add(collar(shape(out, 0.7), inner, 0.003, 0.002), metal);
    flat(dark, -0.0006);
    bx(10.4, 1.2, 2.2, black, 0, 0.3, 0.5);
    for (let i = 0; i < 9; i++) bx(0.5, 0.15, 2, gold, -4.2 + i * 1.05, -0.35, 0.6);
  } else if (type === 'rj45') {
    const body = new THREE.Shape(shape([[-8, 8.2], [8, 8.2], [8, -7], [-8, -7]]).getPoints());
    b.add(collar(body, inner, 0.0032, 0.002), metal);
    flat(dark, -0.0008);
    for (let i = 0; i < 8; i++) b.box(0.0005, 0.0004, 0.004, gold, (-3.6 + i * 1.03) * MM, -0.0034, 0.0002, 0, 0.5);
    bx(3, 1.6, 0.5, swatch(0x39d86a, 0.35), -5.6, -5.7, 2.05);
    bx(3, 1.6, 0.5, swatch(0xe8a02c, 0.35), 5.6, -5.7, 2.05);
  } else {
    // IEC C14 inlet: raised collar, keyed well and three flat blades
    b.add(collar(new THREE.Shape(shape([[-15, 10.5], [15, 10.5], [15, -10.5], [-15, -10.5]]).getPoints()), shape(out), 0.0026, 0.0024), black);
    flat(dark, 0);
    for (const [x, y, w, h] of [[0, 3.4, 2, 5], [-7, -1.6, 2, 5], [7, -1.6, 2, 5]] as const) bx(w, h, 2.2, metal, x, y, 1.1);
  }
  return b;
}

/** A socket as an own mesh with an own material, so only the targeted one lights up. */
export function socketModel(type: SocketType): THREE.Group {
  const g = new THREE.Group();
  g.add(socketParts(type).build(true));
  return g;
}
