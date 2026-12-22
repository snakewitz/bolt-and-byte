import * as THREE from 'three';
import { ITEM_KINDS } from '../../data/items';
import type { CableKind } from '../../sim/rig/wiring';
import { cardboard } from '../surfaces';
import { softBox } from '../geo';
import { Builder, swatch } from './atlas';
import { cloneModel } from './kit';
import { PLUG_EXIT, plugParts } from './plugs';
import type { PlugType } from './ports';
import { buildTower } from './towerItem';

/** Models of the carried items that are not PC parts. Origin = center of the item's `size` box. */
type G2 = CanvasRenderingContext2D;
const text = (g: G2, t: string, x: number, y: number, px: number, color = '#15171b', align: CanvasTextAlign = 'left', weight = 'bold'): void => {
  g.fillStyle = color;
  g.font = `${weight} ${px}px system-ui, sans-serif`;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(t, x, y);
};
export function barcode(g: G2, x: number, y: number, w: number, h: number, seed = 7): void {
  g.fillStyle = '#111';
  let a = seed;
  for (let i = x; i < x + w; ) {
    a = (a * 1103515245 + 12345) & 0x7fffffff;
    const bar = 1 + ((a >> 8) % 3);
    g.fillRect(i, y, Math.min(bar, x + w - i), h);
    i += bar + 1 + ((a >> 12) % 3);
  }
}

// ---------- parcel ----------
function parcel(): THREE.Object3D {
  const [w, h, d] = ITEM_KINDS['delivery-box']!.size;
  const g = new THREE.Group();
  const t = 0.004;
  const card = (gw: number, gh: number, gd: number, x: number, y: number, z: number, rz = 0, rx = 0): THREE.BufferGeometry => softBox(gw, gh, gd, { r: 0.0018, tile: 0.9 }).rotateZ(rz).rotateX(rx).translate(x, y, z);
  const b = new Builder();
  const mats = cardboard(0xb98f5e).clone(); // plain kraft paper: no wood grain
  mats.map = null;
  const body = new THREE.Mesh(card(w - 0.004, h - t * 2, d - 0.004, 0, 0, 0), mats);
  // outer flaps meet in the middle of the top and bottom; a tiny lift keeps the seam visible
  const flapD = d / 2 - 0.0012;
  const flaps = new THREE.Group();
  for (const s of [-1, 1]) {
    flaps.add(new THREE.Mesh(card(w - 0.002, t, flapD, 0, h / 2 - t * 0.75, (s * d) / 4, 0, s * -0.006), mats));
    flaps.add(new THREE.Mesh(card(w - 0.002, t, flapD, 0, -h / 2 + t / 2, (s * d) / 4), mats));
  }
  g.add(body, flaps);
  // packing tape over the seam and down both ends, printed with the carrier's name
  const tape = (p: G2, pw: number, ph: number): void => {
    p.fillStyle = '#d8c08c';
    p.fillRect(0, 0, pw, ph);
    p.fillStyle = 'rgba(255,255,255,0.25)';
    p.fillRect(0, 3, pw, 5);
    for (let i = 0; i < 4; i++) text(p, 'PARTPORT', 8 + i * 96, ph / 2 + 1, 14, '#a8462a');
  };
  const top = h / 2 + 0.0004;
  b.label('parcel-tape', 384, 36, tape, w, 0.05, 0, top, 0, -Math.PI / 2);
  const end = swatch(0xd6bd88, 0.35);
  for (const s of [-1, 1]) {
    b.box(0.0006, 0.07, 0.05, end, s * (w / 2 - 0.0016), h / 2 - 0.035, 0, 0);
    b.box(0.0006, 0.07, 0.05, end, s * (w / 2 - 0.0016), -h / 2 + 0.035, 0, 0);
    // die-cut hand holes
    b.box(0.0006, 0.026, 0.085, swatch(0x3a2a19, 0.95), s * (w / 2 - 0.0016), 0.03, 0, 0);
  }
  const label = (p: G2, pw: number, ph: number): void => {
    p.fillStyle = '#fbfbf8';
    p.fillRect(0, 0, pw, ph);
    p.strokeStyle = '#15171b';
    p.lineWidth = 2;
    p.strokeRect(4, 4, pw - 8, ph - 8);
    p.fillStyle = '#d6452b';
    p.fillRect(4, 4, pw - 8, 30);
    text(p, 'PartPort  EXPRESS', 12, 20, 18, '#fff');
    text(p, 'TO', 12, 48, 10);
    text(p, 'Bolt & Byte', 12, 64, 17);
    text(p, 'PC Repair Workshop', 12, 82, 12, '#15171b', 'left', 'normal');
    text(p, '3.5 kg', pw - 12, 64, 15, '#15171b', 'right');
    text(p, '1 / 1', pw - 12, 82, 12, '#15171b', 'right');
    p.fillRect(4, 94, pw - 8, 2);
    barcode(p, 16, 104, pw - 32, 42);
    text(p, 'PP 4815 1623 42', pw / 2, 156, 12, '#15171b', 'center');
  };
  b.label('parcel-ship', 224, 168, label, 0.16, 0.12, -0.115, top, 0.098, -Math.PI / 2);
  b.label('parcel-ship', 224, 168, label, 0.18, 0.135, -0.09, 0.01, d / 2 - 0.0014);
  const care = (p: G2, pw: number, ph: number): void => {
    p.fillStyle = '#b98f5e';
    p.fillRect(0, 0, pw, ph);
    p.strokeStyle = p.fillStyle = '#2b1d10';
    p.lineWidth = 5;
    for (const x of [22, 46]) {
      p.fillRect(x - 3, 26, 6, 36);
      p.beginPath();
      p.moveTo(x - 11, 28);
      p.lineTo(x, 12);
      p.lineTo(x + 11, 28);
      p.fill();
    }
    p.fillRect(10, 66, 48, 5);
    // wine glass
    p.beginPath();
    p.moveTo(86, 12);
    p.lineTo(114, 12);
    p.quadraticCurveTo(114, 42, 100, 42);
    p.quadraticCurveTo(86, 42, 86, 12);
    p.fill();
    p.fillRect(98, 40, 4, 24);
    p.fillRect(88, 64, 24, 6);
  };
  b.label('parcel-care', 128, 80, care, 0.096, 0.06, 0.14, -0.075, d / 2 - 0.0014);
  b.label('parcel-care', 128, 80, care, 0.096, 0.06, -0.13, 0.085, -d / 2 + 0.0014, 0, Math.PI);
  const print = b.build();
  print.castShadow = false;
  g.add(print);
  g.traverse((o) => ((o as THREE.Mesh).isMesh ? (o.receiveShadow = true) : 0));
  body.castShadow = true;
  return g;
}

// ---------- coiled cables ----------
function coil(size: readonly [number, number, number], a: PlugType, z: PlugType, color: number, r: number, turns: number, detail = 1): Builder {
  const b = new Builder();
  const jacket = swatch(color, 0.5);
  const [w, h] = size;
  const R = w / 2 - r * 1.6;
  const floor = -h / 2 + r;
  // one continuous wound line: radius and height wander a little from turn to turn, like a hand-coiled cable
  const n = turns * 14;
  const pts: [number, number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / 14;
    const ang = t * Math.PI * 2;
    const layer = Math.floor(t);
    const lane = layer % 2;
    const wob = Math.sin(layer * 2.3 + ang) * r * 0.35;
    const rr = R - lane * r * 2 - r * 0.6 + wob;
    pts.push([Math.cos(ang) * rr, floor + Math.floor(layer / 2) * r * 1.75 + (t - layer) * r * 0.5, Math.sin(ang) * rr * 0.97]);
  }
  // both ends leave the coil through the middle, so the plugs lie side by side and are easy to see
  const top = floor + (Math.ceil(turns / 2) - 1) * r * 1.75;
  const lie = Math.max(-h / 2 + 0.0105, Math.min(top, h / 2 - 0.012));
  const gap = a === 'mains' ? 0.0195 : 0.0135;
  const za = -R * 0.28;
  b.tube(pts, r, jacket, Math.round(turns * 40 * detail), detail < 1 ? 6 : 8);
  for (const [t, side] of [[a, -1], [z, 1]] as const) {
    const y = t === 'mains' ? -h / 2 + 0.0205 : lie;
    const ze = za - PLUG_EXIT[t];
    b.merge(plugParts(t, color), side * gap, y, za, 0, Math.PI, 0);
    b.tube([[side * gap, y, ze + 0.004], [side * gap, y, ze - 0.003], [side * (gap + 0.01), top, -R + r], [side * (gap + 0.034), top, -R * 0.72]], r, jacket, 14, 8);
  }
  // velcro tie around the bundle
  const velcro = swatch(0xd9822b, 0.95);
  const th = Math.ceil(turns / 2) * r * 1.9 + r * 0.8;
  for (const ang of [Math.PI * 0.5, Math.PI * 0.02]) {
    const strap = new THREE.TorusGeometry(1, 0.13, 6, 24);
    strap.scale(r * 3.1, th / 2 + r * 0.3, 0.05);
    strap.rotateY(-ang);
    const cy = Math.min(floor - r + th / 2 + 0.0012, h / 2);
    const cr = R - r * 1.6;
    b.add(strap, velcro, Math.cos(ang) * cr, cy, Math.sin(ang) * cr);
  }
  return b;
}

/** A coiled cable lying flat, fitting its item size. `detail` < 1 for the ones stacked in the bins. */
export function coilParts(kind: CableKind, detail = 1): Builder {
  const size = ITEM_KINDS[`cable-${kind}`]!.size;
  if (kind === 'power') return coil(size, 'mains', 'c13', 0x1b1b1f, 0.0042, 4, detail);
  if (kind === 'hdmi') return coil(size, 'hdmi', 'hdmi', 0x32353e, 0.0034, 5, detail);
  return coil(size, 'rj45', 'rj45', 0x2f6fb5, 0.0029, 6, detail);
}

// ---------- USB sticks ----------
const STICK: Record<string, { color: number; title: string; sub: string }> = {
  'usb-os': { color: 0x2e7d4f, title: 'BOLT OS', sub: 'INSTALLER' },
  'usb-drivers': { color: 0x2f6bb0, title: 'DRIVERS', sub: 'DRIVER PACK' },
  'usb-memtest': { color: 0xb0562f, title: 'MEMTEST', sub: 'MEMORY TEST' },
};
/** Plug toward +x. Length 70 mm like the item size. */
export function stickParts(kind: string): Builder {
  const s = STICK[kind]!;
  const b = new Builder();
  const shell = swatch(s.color, 0.42);
  const metal = swatch(0xc9cdd4, 0.25, 0.95);
  const dark = swatch(0x0a0b0d, 0.7);
  b.box(0.046, 0.0095, 0.0205, shell, -0.0065, 0, 0, 0.0032);
  b.box(0.0014, 0.0098, 0.0208, swatch(0x1b1d22, 0.6), 0.0125, 0, 0, 0.0004);
  // metal sleeve with the two latch windows, the contact tongue visible at the open end
  b.box(0.0185, 0.0045, 0.0121, metal, 0.02455, 0, 0, 0.0004);
  b.box(0.0004, 0.0034, 0.0108, dark, 0.0338, 0, 0, 0);
  b.box(0.0005, 0.0014, 0.0098, swatch(0x2a5fb0, 0.5), 0.0339, 0.0008, 0, 0);
  for (const z of [-0.0028, 0.0028]) for (const y of [-0.0023, 0.0023]) b.box(0.0026, 0.0003, 0.0024, dark, 0.026, y, z, 0);
  // key loop
  b.add(new THREE.TorusGeometry(0.0042, 0.0011, 8, 20, Math.PI * 1.3), metal, -0.0298, 0, 0, Math.PI / 2, 0, Math.PI * 0.35);
  b.box(0.0012, 0.0052, 0.013, dark, -0.0225, 0.0024, 0, 0);
  const col = `#${s.color.toString(16).padStart(6, '0')}`;
  b.label(`stick-${kind}`, 160, 72, (g, w, h) => {
    g.fillStyle = '#f4f3ee';
    g.fillRect(0, 0, w, h);
    g.fillStyle = col;
    g.fillRect(0, 0, w, 10);
    text(g, s.title, w / 2, 34, 29, '#15171b', 'center');
    text(g, s.sub, w / 2, 58, 15, col, 'center');
  }, 0.031, 0.014, -0.0062, 0.00482, 0, -Math.PI / 2);
  return b;
}

const templates = new Map<string, THREE.Object3D>();
function make(kind: string): THREE.Object3D | null {
  const size = ITEM_KINDS[kind]?.size;
  switch (kind) {
    case 'delivery-box': return parcel();
    case 'cable-power': return coilParts('power').build();
    case 'cable-hdmi': return coilParts('hdmi').build();
    case 'cable-lan': return coilParts('lan').build();
    case 'usb-os':
    case 'usb-drivers':
    case 'usb-memtest': return stickParts(kind).build();
    case 'pc-tower': return buildTower(size!);
    default: return null;
  }
}

/** A fresh instance (own materials, shared geometry), or null when the kind is a PC part. */
export function itemModel(kind: string): THREE.Object3D | null {
  let t = templates.get(kind);
  if (!t) {
    const m = make(kind);
    if (!m) return null;
    templates.set(kind, (t = m));
  }
  return cloneModel(t);
}
