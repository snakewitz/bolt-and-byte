import * as THREE from 'three';

/** Detailed I/O sockets and cable plugs (real proportions, meters). Socket local +z = outward, plug tip points to -z. */
const MM = 0.001;
export type SocketType = 'hdmi' | 'dp' | 'usb' | 'usbc' | 'rj45' | 'c14' | 'schuko' | 'audio';
export type PlugType = 'hdmi' | 'dp' | 'rj45' | 'c13' | 'mains';

const METAL = new THREE.MeshStandardMaterial({ color: 0xb9bec7, roughness: 0.3, metalness: 0.9 });
const DARK = new THREE.MeshStandardMaterial({ color: 0x050607, roughness: 0.9, metalness: 0 });
const GOLD = new THREE.MeshStandardMaterial({ color: 0xd9a93a, roughness: 0.3, metalness: 0.9 });
const PLASTIC = new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.55, metalness: 0.05 });
const GREY = new THREE.MeshStandardMaterial({ color: 0x6b6e75, roughness: 0.6, metalness: 0.1 });
const BLUE = new THREE.MeshStandardMaterial({ color: 0x2a5fb0, roughness: 0.5 });
const GREEN_LED = new THREE.MeshStandardMaterial({ color: 0x1b6b2a, emissive: 0x32ff5a, emissiveIntensity: 0.6 });
const AMBER_LED = new THREE.MeshStandardMaterial({ color: 0x7a4a00, emissive: 0xffa000, emissiveIntensity: 0.6 });

/** Outline in millimeters (centered). */
const OUTLINE: Record<'hdmi' | 'dp' | 'usb' | 'rj45' | 'c14', [number, number][]> = {
  hdmi: [[-7, 2.3], [7, 2.3], [7, 0.4], [5.3, -2.3], [-5.3, -2.3], [-7, 0.4]],
  dp: [[-8, 2.4], [8, 2.4], [8, -0.5], [6.1, -2.4], [-8, -2.4]],
  usb: [[-6.5, 2.8], [6.5, 2.8], [6.5, -2.8], [-6.5, -2.8]],
  rj45: [[-8, 6.7], [-2.2, 6.7], [-2.2, 8.4], [2.2, 8.4], [2.2, 6.7], [8, 6.7], [8, -6.7], [-8, -6.7]],
  c14: [[-13, 8], [13, 8], [13, -3], [9, -8], [-9, -8], [-13, -3]],
};

const shape = (pts: [number, number][], grow = 0): THREE.Shape => {
  const xs = pts.map((p) => Math.abs(p[0]));
  const ys = pts.map((p) => Math.abs(p[1]));
  const sx = (Math.max(...xs) + grow) / Math.max(...xs);
  const sy = (Math.max(...ys) + grow) / Math.max(...ys);
  const s = new THREE.Shape();
  pts.forEach(([x, y], i) => (i ? s.lineTo(x * sx * MM, y * sy * MM) : s.moveTo(x * sx * MM, y * sy * MM)));
  s.closePath();
  return s;
};

const cache = new Map<string, THREE.BufferGeometry>();
const geo = (key: string, make: () => THREE.BufferGeometry): THREE.BufferGeometry => {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
};
const add = (parent: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh => {
  const mesh = new THREE.Mesh(g, m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
};
const bx = (w: number, h: number, d: number): THREE.BufferGeometry => geo(`b${w}:${h}:${d}`, () => new THREE.BoxGeometry(w * MM, h * MM, d * MM));
const cy = (r: number, l: number, seg = 14): THREE.BufferGeometry => geo(`c${r}:${l}:${seg}`, () => new THREE.CylinderGeometry(r * MM, r * MM, l * MM, seg).rotateX(Math.PI / 2));

/** A socket: metal frame sticking out 2.5 mm, dark well and the typical contacts. Local +z points out of the case. */
export function socketModel(type: SocketType): THREE.Group {
  const g = new THREE.Group();
  if (type === 'schuko') {
    add(g, geo('schukoRing', () => new THREE.RingGeometry(16.5 * MM, 20 * MM, 28)), PLASTIC, 0, 0, 0.0004);
    add(g, geo('schukoWell', () => new THREE.CircleGeometry(16.5 * MM, 28)), DARK, 0, 0, -0.0005);
    for (const x of [-9.5, 9.5]) add(g, cy(2.4, 3, 10), METAL, x * MM, 0, 0.0002);
    for (const y of [-14, 14]) add(g, bx(6, 1.2, 2), METAL, 0, y * MM, 0);
    return g;
  }
  if (type === 'audio') {
    add(g, geo('audioRing', () => new THREE.TorusGeometry(3.2 * MM, 0.8 * MM, 8, 16)), METAL, 0, 0, 0.0003);
    add(g, geo('audioWell', () => new THREE.CircleGeometry(3 * MM, 14)), DARK, 0, 0, -0.0003);
    return g;
  }
  if (type === 'usbc') {
    add(g, bx(9.2, 3.4, 2.5), METAL, 0, 0, 0.0005);
    add(g, bx(7.8, 2.2, 0.6), DARK, 0, 0, 0.0018);
    add(g, bx(6, 0.7, 0.6), GREY, 0, 0, 0.0019);
    return g;
  }
  const o = OUTLINE[type];
  const inner = shape(o);
  const frame = new THREE.Shape(shape(o, 1.4).getPoints());
  frame.holes.push(new THREE.Path(inner.getPoints().reverse()));
  add(g, geo(`frame${type}`, () => new THREE.ExtrudeGeometry(frame, { depth: 2.5 * MM, bevelEnabled: false })), METAL, 0, 0, -0.0005);
  add(g, geo(`well${type}`, () => new THREE.ExtrudeGeometry(inner, { depth: 0.4 * MM, bevelEnabled: false })), DARK, 0, 0, -0.0028);
  if (type === 'usb') {
    add(g, bx(11.6, 1.7, 5), BLUE, 0, -0.4 * MM, -0.0005);
  } else if (type === 'rj45') {
    add(g, bx(13, 8.5, 6), GREY, 0, -1.5 * MM, -0.0015);
    for (let i = 0; i < 8; i++) add(g, bx(0.55, 0.5, 5), GOLD, (-3.6 + i * 1.03) * MM, -5.2 * MM, 0.0002);
    add(g, bx(2.6, 1.6, 0.8), GREEN_LED, -6.2 * MM, -9.5 * MM, 0.0002);
    add(g, bx(2.6, 1.6, 0.8), AMBER_LED, 6.2 * MM, -9.5 * MM, 0.0002);
  } else if (type === 'c14') {
    for (const [x, y, w, h] of [[0, 3.5, 2, 6.5], [-7.5, -1.5, 6.5, 2], [7.5, -1.5, 6.5, 2]] as const) add(g, bx(w, h, 9), GOLD, x * MM, y * MM, -0.002);
  } else {
    add(g, bx(type === 'hdmi' ? 10 : 11, 0.7, 4), GOLD, 0, -1.3 * MM, -0.001);
  }
  return g;
}

export interface Plug {
  group: THREE.Group;
  /** z (local) where the cable leaves the plug. */
  exit: number;
}

/** A cable end. Origin = contact plane, tip toward -z (into the socket), cable leaves toward +z. */
const jackets = new Map<number, THREE.MeshStandardMaterial>();
const jacketOf = (color: number): THREE.MeshStandardMaterial => {
  let m = jackets.get(color);
  if (!m) jackets.set(color, (m = new THREE.MeshStandardMaterial({ color, roughness: 0.6 })));
  return m;
};

export function plugModel(type: PlugType, cable: number): Plug {
  const g = new THREE.Group();
  const jacket = jacketOf(cable);
  const boot = (r: number, z0: number, len: number): void => {
    add(g, geo(`boot${r}:${len}`, () => new THREE.CylinderGeometry(r * 0.55 * MM, r * MM, len * MM, 10).rotateX(-Math.PI / 2)), jacket, 0, 0, (z0 + len / 2) * MM);
  };
  if (type === 'hdmi' || type === 'dp') {
    add(g, geo(`plug${type}`, () => new THREE.ExtrudeGeometry(shape(OUTLINE[type], -0.2), { depth: 11 * MM, bevelEnabled: false })), METAL, 0, 0, -0.003);
    add(g, bx(22, 11, 20), PLASTIC, 0, 0, 0.018);
    add(g, bx(9, 0.5, 8), GOLD, 0, 0, 0.0001).visible = false;
    boot(5, 28, 22);
    return { group: g, exit: 0.05 };
  }
  if (type === 'rj45') {
    add(g, bx(11.8, 8.2, 15), new THREE.MeshStandardMaterial({ color: 0xd8dde3, transparent: true, opacity: 0.75, roughness: 0.2 }), 0, 0, 0.001);
    for (let i = 0; i < 8; i++) add(g, bx(0.5, 0.4, 3), GOLD, (-3.6 + i * 1.03) * MM, -3.4 * MM, -0.0055);
    add(g, bx(9, 7, 16), PLASTIC, 0, 0, 0.016);
    boot(4.5, 24, 22);
    return { group: g, exit: 0.046 };
  }
  if (type === 'c13') {
    add(g, bx(21, 15, 14), PLASTIC, 0, 0, 0.003);
    add(g, bx(23, 17, 18), PLASTIC, 0, 0, 0.018);
    boot(7, 27, 24);
    return { group: g, exit: 0.051 };
  }
  add(g, bx(38, 38, 22), PLASTIC, 0, 0, 0.011);
  for (const x of [-9.5, 9.5]) add(g, cy(2.4, 19, 10), METAL, x * MM, 0, -0.0095);
  boot(7, 22, 26);
  return { group: g, exit: 0.048 };
}

/** The cable as carried in the hands: a coil with a plug at each end. */
export function cableCoil(type: PlugType, other: PlugType, color: number): THREE.Group {
  const g = new THREE.Group();
  const jacket = jacketOf(color);
  for (let i = 0; i < 3; i++) add(g, geo('coil', () => new THREE.TorusGeometry(0.04, 0.0045, 8, 28).rotateX(Math.PI / 2)), jacket, 0, 0.005 + i * 0.008, 0);
  for (const [t, side] of [[type, 1], [other, -1]] as const) {
    const p = plugModel(t, color);
    p.group.rotation.y = side === 1 ? 0 : Math.PI;
    p.group.rotation.set(0, side === 1 ? -Math.PI / 2 : Math.PI / 2, 0);
    p.group.position.set(side * 0.085, 0.012, 0);
    p.group.scale.setScalar(0.8);
    g.add(p.group);
  }
  g.position.y = -0.015;
  const wrap = new THREE.Group();
  wrap.add(g);
  return wrap;
}

/** A USB stick (caps colored by content). */
export function usbStick(color: number): THREE.Group {
  const g = new THREE.Group();
  add(g, bx(50, 9, 19), new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.1 }), -0.005, 0, 0);
  add(g, bx(18, 4.2, 12), METAL, 0.029, 0, 0);
  add(g, bx(16, 1.6, 9), BLUE, 0.03, 0, 0).position.y = -0.3 * MM;
  return g;
}
