import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { softBox } from '../geo';
import type { CaseDef } from '../../sim/parts/types';
import { atlas, Builder, swatch } from './atlas';
import { rect, round, sheet } from './sheet';

export const PANEL_T = 0.012;
/** Bottom edge of the outer skins above the feet. */
export const SKIRT = 0.007;
export const hasGlass = (d: CaseDef): boolean => d.style !== 'solid';

const geoCache = new Map<string, THREE.BufferGeometry>();
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0x14171b, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.38, clearcoat: 1 });

/**
 * Left side panel, local x: -6 mm = outer skin, +6 mm = inner lip. A folded steel pan (hems, stiffening beads, hooks for the
 * chassis slots, two screw tabs that wrap onto the rear wall), or a tempered glass pane with a dark printed border.
 */
function panelGeometry(d: CaseDef): THREE.BufferGeometry {
  const [, h, dd] = d.size;
  const b = new Builder();
  const glass = hasGlass(d);
  const skin = swatch(glass ? 0x15171a : d.color, 0.42, glass ? 0.4 : 0.25);
  const inside = swatch(glass ? 0x1c1f23 : d.color === 0xe9e9ec ? 0x8e949c : 0x3a3e45, 0.5, 0.6);
  const dark = swatch(0x0a0b0d, 0.8);
  const y0 = -h / 2 + SKIRT;
  const y1 = h / 2 - 0.0004;
  const z0 = -dd / 2;
  const z1 = dd / 2 - 0.0195; // the front fascia starts here
  const [cy, H, cz, D] = [(y0 + y1) / 2, y1 - y0, (z0 + z1) / 2, z1 - z0];
  const o = -PANEL_T / 2;
  if (glass) {
    // printed border (seen through the glass), steel carrier rails on top and bottom
    sheet(b, dark, 'x-', o + 0.0045, [z0, y0, z1, y1], [rect(cz, cy, D - 0.036, H - 0.05, 0.006)], 0.0004);
    for (const s of [-1, 1]) b.box(0.004, 0.016, D - 0.03, inside, o + 0.007, cy + s * (H / 2 - 0.012), cz, 0.0006);
    b.box(0.0088, 0.0012, D, skin, o + 0.0074, y1 - 0.0008, cz, 0.0003).box(0.0088, 0.0012, D, skin, o + 0.0074, y0 + 0.0008, cz, 0.0003);
    b.box(0.0088, H, 0.0012, skin, o + 0.0074, cy, z0 + 0.0008, 0.0003).box(0.0088, H, 0.0012, skin, o + 0.0074, cy, z1 - 0.0008, 0.0003);
  } else {
    b.box(0.0016, H, D, skin, o + 0.0008, cy, cz, 0.0007);
    b.box(0.0004, H - 0.006, D - 0.006, inside, o + 0.0018, cy, cz, 0); // unpainted inner side
    // hems on all four edges and the folded-over inner lip
    for (const s of [-1, 1]) {
      b.box(0.0108, 0.0012, D, skin, o + 0.0058, cy + s * (H / 2 - 0.0007), cz, 0.0003);
      b.box(0.0108, H, 0.0012, skin, o + 0.0058, cy, cz + s * (D / 2 - 0.0007), 0.0003);
      b.box(0.0011, 0.01, D - 0.002, inside, o + 0.0106, cy + s * (H / 2 - 0.0056), cz, 0.0003);
      b.box(0.0011, H - 0.02, 0.01, inside, o + 0.0106, cy, cz + s * (D / 2 - 0.0056), 0.0003);
      b.box(0.0046, 0.013, D - 0.07, inside, o + 0.0026, cy + s * H * 0.2, cz, 0.0021); // stiffening beads
    }
    for (const k of [-1, 1]) b.box(0.0046, H * 0.4 - 0.012, 0.013, inside, o + 0.0026, cy, cz + k * D * 0.17, 0.0021);
    // finger grip pressed into the outside near the rear edge
    b.box(0.0006, 0.09, 0.012, swatch(0x000000 | (d.color === 0xe9e9ec ? 0xb9bcc2 : 0x101114), 0.6), o + 0.0001, cy, z0 + 0.018, 0.0002);
  }
  // hooks that slide into the slots of the chassis
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const z = z0 + D * (0.14 + i * 0.24);
    b.box(0.0065, 0.0014, 0.014, inside, o + 0.0138, cy + s * (H / 2 - 0.0095), z, 0.0003);
    b.box(0.0014, 0.006, 0.014, inside, o + 0.0166, cy + s * (H / 2 - 0.0125), z, 0.0003);
  }
  // screw tabs on the rear wall (see thumb-0 / thumb-1 in layout.ts); z- plane: u = -x
  for (const y of [h / 2 - 0.018, -h / 2 + 0.2 * h]) {
    const u = -(o + 0.016);
    sheet(b, skin, 'z-', z0 - 0.0012, [-(o + 0.026), y - 0.0095, -o, y + 0.0095], [round(u, y, 0.0022)], 0.0012, 0.0015);
  }
  const metal = b.build().geometry;
  if (!glass) return metal;
  const pane = softBox(0.004, H, D, { r: 0.001 }).translate(o + 0.002, cy, cz);
  const all = mergeGeometries([metal, pane], true);
  metal.dispose();
  pane.dispose();
  return all;
}

const backCache = new Map<string, THREE.BufferGeometry>();
/** Right side panel behind the motherboard tray: plain folded steel. Local x: +1.8 mm = outside. No screws, it just clicks off. */
export function buildBackPanel(d: CaseDef): THREE.Mesh {
  let g = backCache.get(d.id);
  if (!g) {
    const [, h, dd] = d.size;
    const b = new Builder();
    const skin = swatch(d.color, 0.42, 0.25);
    const inside = swatch(d.color === 0xe9e9ec ? 0x8e949c : 0x3a3e45, 0.5, 0.6);
    const z0 = -dd / 2 + 0.0005;
    const z1 = dd / 2 - 0.02;
    const [H, D, cy, cz] = [h - SKIRT - 0.0004, z1 - z0, SKIRT / 2, (z0 + z1) / 2];
    b.box(0.0018, H, D, skin, 0.0009, cy, cz, 0.0008);
    b.box(0.0004, H - 0.006, D - 0.006, inside, -0.0002, cy, cz, 0);
    for (const s of [-1, 1]) {
      b.box(0.0012, 0.008, D - 0.01, inside, -0.0008, cy + s * (H / 2 - 0.006), cz, 0.0003);
      b.box(0.0012, H - 0.02, 0.008, inside, -0.0008, cy, cz + s * (D / 2 - 0.006), 0.0003);
    }
    b.box(0.0006, 0.09, 0.012, swatch(d.color === 0xe9e9ec ? 0xb9bcc2 : 0x101114, 0.6), 0.0018, cy, z0 + 0.018, 0.0002); // finger grip
    backCache.set(d.id, (g = b.build().geometry));
  }
  const m = new THREE.Mesh(g, atlas().material);
  m.castShadow = m.receiveShadow = true;
  m.userData['shell'] = true;
  return m;
}

export function buildPanel(d: CaseDef): THREE.Mesh {
  let g = geoCache.get(d.id);
  if (!g) geoCache.set(d.id, (g = panelGeometry(d)));
  const glass = hasGlass(d);
  const m = new THREE.Mesh<THREE.BufferGeometry, THREE.Material | THREE.Material[]>(g, glass ? [atlas().material, glassMat] : atlas().material);
  m.castShadow = !glass;
  m.receiveShadow = true;
  m.userData['shell'] = true;
  return m as THREE.Mesh;
}
