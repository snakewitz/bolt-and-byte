import * as THREE from 'three';
import { Builder, swatch } from './atlas';

/** Wall and desk sockets, power strip and network outlet. Socket local +z = outward, origin 2 mm in front of the plate. */
const WHITE = 0xe9e7e1;

function indexed(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.clearGroups();
  if (!g.index) g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
  return g;
}

/** Rounded plate with holes, front face at z = 0, going back by `depth`. */
export function plate(w: number, h: number, r: number, depth: number, holes: THREE.Path[], bevel = 0.0015): THREE.BufferGeometry {
  const x = w / 2 - bevel;
  const y = h / 2 - bevel;
  const s = new THREE.Shape();
  s.moveTo(-x + r, -y);
  s.lineTo(x - r, -y).absarc(x - r, -y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x, y - r).absarc(x - r, y - r, r, 0, Math.PI / 2, false);
  s.lineTo(-x + r, y).absarc(-x + r, y - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(-x, -y + r).absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5, false);
  s.holes = holes;
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 24 });
  return indexed(g.translate(0, 0, -depth + bevel));
}
const ring = (x: number, y: number, r: number): THREE.Path => new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true);

/** The inside of a tube (faces toward the axis), axis along z, open end at z = 0. */
function well(r: number, depth: number): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(r, r, depth, 32, 1, true).rotateX(Math.PI / 2).translate(0, 0, -depth / 2);
  const i = g.index!;
  for (let k = 0; k < i.count; k += 3) {
    const a = i.getX(k);
    i.setX(k, i.getX(k + 1));
    i.setX(k + 1, a);
  }
  const n = g.getAttribute('normal');
  for (let k = 0; k < n.count; k++) n.setXYZ(k, -n.getX(k), -n.getY(k), -n.getZ(k));
  return g;
}

/** Recessed Schuko insert; needs a hole of radius 0.0205 in the plate. */
function schuko(b: Builder, white: number): void {
  const w = swatch(white, 0.4);
  b.add(well(0.0205, 0.0185), w, 0, 0, -0.0015);
  b.cyl(0.0205, 0.0205, 0.001, w, 0, 0, -0.0195, 'z', 32);
  for (const x of [-0.0095, 0.0095]) {
    b.cyl(0.0032, 0.0032, 0.001, swatch(0x08090a, 0.9), x, 0, -0.0187, 'z', 16);
    b.add(new THREE.TorusGeometry(0.0034, 0.0005, 6, 18), swatch(0xcfccc4, 0.4), x, 0, -0.0189);
  }
  for (const s of [-1, 1]) {
    b.box(0.006, 0.0012, 0.017, swatch(0xc9cdd4, 0.25, 0.95), 0, s * 0.0196, -0.0105, 0.0003);
    b.box(0.0035, 0.008, 0.017, w, s * 0.0195, 0, -0.0105, 0.0008); // keying ribs
  }
}

/** One mesh per socket with its own material, so only the targeted socket lights up. */
export function socketMesh(type: 'schuko' | 'rj45' | 'hdmi' | 'usb'): THREE.Mesh {
  const b = new Builder();
  const dark = swatch(0x060708, 0.9);
  const metal = swatch(0xc4c8cf, 0.28, 0.95);
  const gold = swatch(0xe0b04a, 0.3, 0.9);
  if (type === 'schuko') schuko(b, WHITE);
  else if (type === 'rj45') {
    b.box(0.0185, 0.0185, 0.003, swatch(0xf4f3ee, 0.4), 0, 0, -0.0015, 0.0008);
    b.box(0.0122, 0.0092, 0.0004, dark, 0, 0, 0.0002, 0);
    b.box(0.0045, 0.0022, 0.0004, dark, 0, 0.0056, 0.0002, 0);
    for (let i = 0; i < 8; i++) b.box(0.0005, 0.0026, 0.0004, gold, -0.0036 + i * 0.00103, -0.0031, 0.0005, 0);
  } else {
    const [w, h] = type === 'hdmi' ? [0.015, 0.0056] : [0.0142, 0.0068];
    b.box(w + 0.0014, h + 0.0014, 0.003, metal, 0, 0, 0, 0.0005);
    b.box(w - 0.0006, h - 0.0006, 0.0004, dark, 0, 0, 0.0015, 0);
    if (type === 'hdmi') b.box(0.0098, 0.0012, 0.0004, gold, 0, -0.0003, 0.0018, 0);
    else b.box(0.0115, 0.0017, 0.0004, swatch(0x2a5fb0, 0.5), 0, 0.001, 0.0018, 0);
  }
  return b.build(true);
}

const small = (t: string, bg: string, fg: string) => (g: CanvasRenderingContext2D, w: number, h: number): void => {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `bold ${Math.round(h * 0.62)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, w / 2, h / 2 + 1, w - 6);
};

/** Three-way strip (420 x 70 x 40 mm) with sockets at x = -0.13, 0, 0.13 and a lit switch at the right end. */
export function buildStrip(): THREE.Mesh {
  const b = new Builder();
  const white = swatch(WHITE, 0.4);
  b.add(plate(0.42, 0.07, 0.016, 0.02, [-0.13, 0, 0.13].map((x) => ring(x, 0, 0.0205))), white, 0, 0, 0.02);
  b.box(0.416, 0.066, 0.022, swatch(0xd4d1c9, 0.5), 0, 0, -0.009, 0.004);
  // switch frame; rocker tilted to "on"
  b.box(0.026, 0.034, 0.002, swatch(0x17181c, 0.5), 0.181, 0, 0.0205, 0.0008);
  b.label('strip-info', 256, 28, small('VOLT-LINK  3-way  230 V~  16 A  max. 3500 W', '#e9e7e1', '#4a4d54'), 0.1, 0.011, -0.065, -0.0275, 0.0203);
  return b.build();
}

/** The glowing rocker of the strip (unlit material, always on). */
export function stripRocker(): THREE.Mesh {
  const m = new THREE.Mesh(plate(0.02, 0.028, 0.002, 0.005, [], 0.001), new THREE.MeshStandardMaterial({ color: 0x8a1208, emissive: 0xff3a1c, emissiveIntensity: 0.9, roughness: 0.25 }));
  m.position.set(0.181, 0, 0.024);
  m.rotation.x = -0.1;
  return m;
}

/** Flush wall frame, 80 mm; `kind` decides the insert. Front face at z = 0.01. */
export function wallPlate(kind: 'power' | 'lan'): THREE.Mesh {
  const b = new Builder();
  const white = swatch(WHITE, 0.4);
  b.add(plate(0.082, 0.082, 0.006, 0.02, [ring(0, 0, kind === 'power' ? 0.0205 : 0.012)]), white, 0, 0, 0.01);
  b.box(0.076, 0.076, 0.002, swatch(0xb9b6ae, 0.6), 0, 0, -0.01, 0);
  if (kind === 'power') {
    const s = new Builder();
    schuko(s, WHITE);
    b.merge(s, 0, 0, 0.012);
  } else {
    b.box(0.03, 0.028, 0.008, swatch(0xf4f3ee, 0.4), 0, 0, 0.0065, 0.0012);
    b.label('wall-lan', 128, 32, small('NETWORK', '#e9e7e1', '#3f434b'), 0.034, 0.0085, 0, 0.026, 0.0103);
    b.box(0.003, 0.0018, 0.001, swatch(0x39d86a, 0.3), -0.02, 0.0, 0.0102, 0);
  }
  return b.build();
}

