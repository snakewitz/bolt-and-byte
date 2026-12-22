import * as THREE from 'three';
import type { CableKind, StickKind } from '../../sim/rig/wiring';
import { Builder, swatch } from './atlas';
import { card, drawerFront } from './benchModel';
import { coilParts, stickParts } from './items';
import { plate } from './sockets';

/** Cable shelf with open bins, and the USB drawer. Positions match the hit boxes in rigWorld. */
const BAND: Record<CableKind, string> = { power: '#d9822b', hdmi: '#4b5560', lan: '#2f6fb5' };
const TITLE: Record<CableKind, [string, string]> = { power: ['POWER', 'Schuko \u2013 C13 \u00b7 1.8 m'], hdmi: ['HDMI', '1.5 m'], lan: ['LAN', 'RJ45 \u00b7 3 m'] };

/** Wall shelf board with steel brackets; origin = cabinet group. */
export function cableShelf(): THREE.Mesh {
  const b = new Builder();
  const steel = swatch(0x2b3037, 0.5, 0.4);
  b.box(1.12, 0.03, 0.2, swatch(0xa8743f, 0.55), 0, -0.1, 0.005, 0.003);
  for (const x of [-0.4, 0.4]) {
    b.box(0.025, 0.14, 0.006, steel, x, -0.185, -0.095, 0.001);
    b.box(0.025, 0.006, 0.17, steel, x, -0.118, -0.012, 0.001);
    b.tube([[x, -0.24, -0.094], [x, -0.18, -0.035], [x, -0.12, 0.055]], 0.0032, steel, 8, 8);
  }
  return b.build();
}

/** Molded picking bin (320 x 110 x 170 mm) with three coiled cables standing in it. */
export function cableBinModel(kind: CableKind): THREE.Mesh {
  const b = new Builder();
  const w = 0.32;
  const wall = swatch(kind === 'power' ? 0xc96f1f : kind === 'hdmi' ? 0x5a6572 : 0x2b62a3, 0.45);
  const side = (): THREE.BufferGeometry => {
    const s = new THREE.Shape([[-0.085, 0], [0.076, 0], [0.085, 0.052], [0.03, 0.085], [-0.03, 0.11], [-0.085, 0.11]].map(([x, y]) => new THREE.Vector2(x, y)));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 1 });
    g.clearGroups();
    g.setIndex(Array.from({ length: g.getAttribute('position').count }, (_, i) => i));
    return g.translate(0, 0, -0.0015);
  };
  for (const s of [-1, 1]) {
    b.add(side(), wall, (s * (w - 0.005)) / 2, 0, 0, 0, -Math.PI / 2);
    b.box(0.008, 0.005, 0.055, wall, (s * (w - 0.002)) / 2, 0.109, -0.058, 0.002); // stacking rim
  }
  b.box(w - 0.004, 0.004, 0.166, wall, 0, 0.002, 0, 0.001);
  b.box(w - 0.004, 0.11, 0.004, wall, 0, 0.055, -0.083, 0.001);
  b.box(w - 0.004, 0.053, 0.004, wall, 0, 0.026, 0.0795, 0.001, 0.17);
  b.box(w, 0.006, 0.008, wall, 0, 0.052, 0.084, 0.0028);
  const [t, sub] = TITLE[kind];
  b.label(`bin-${kind}`, 256, 60, card(t, sub, BAND[kind]), 0.17, 0.04, 0, 0.0255, 0.0826, 0.17);
  for (let i = 0; i < 3; i++) b.merge(coilParts(kind, 0.4), (i - 1) * 0.1, 0.078 + (i % 2) * 0.004, -0.03 + (i % 2) * 0.034, 1.12, (i - 1) * 0.12, (i - 1) * 0.35);
  const m = b.build(true);
  m.castShadow = false; // the shelf board casts; saves a full pass over the coils
  return m;
}

const POCKET_X = [-0.16, 0, 0.16];
const FOAM_Y = -0.05;

/** Drawer box: front with label, steel sides, foam insert with cut-out pockets. Origin = center of the front, front plane at z = 0.025. */
export function drawerModel(sticks: readonly { kind: StickKind; label: string }[]): THREE.Mesh {
  const b = new Builder();
  const steel = swatch(0x8f969f, 0.4, 0.7);
  drawerFront(b, 0.5, 0.2, 0, 0, 0.025, 'usb-drawer', 'USB STICKS', 'installer \u00b7 drivers \u00b7 memory test');
  b.box(0.5, 0.006, 0.4, steel, 0, -0.084, -0.19, 0.001);
  for (const s of [-1, 1]) b.box(0.004, 0.105, 0.4, steel, s * 0.243, -0.034, -0.19, 0.001);
  b.box(0.486, 0.105, 0.004, steel, 0, -0.034, -0.388, 0.001);
  // two-tone foam: orange floor shows through the pockets
  b.box(0.48, 0.004, 0.375, swatch(0xe8892c, 0.9), 0, -0.0615, -0.194, 0);
  const holes: THREE.Path[] = [];
  for (const x of POCKET_X) for (const z of [-0.155, -0.215]) {
    const p = new THREE.Path();
    const cy = -(z + 0.194);
    const hw = 0.041;
    const hh = 0.0145;
    p.moveTo(x - hw, cy - hh).lineTo(x - hw, cy + hh);
    p.lineTo(x - 0.011, cy + hh).absarc(x, cy + hh, 0.011, Math.PI, 0, true); // thumb notch
    p.lineTo(x + hw, cy + hh).lineTo(x + hw, cy - hh).lineTo(x - hw, cy - hh);
    holes.push(p);
  }
  b.add(plate(0.48, 0.375, 0.004, 0.025, holes, 0.0008), swatch(0x24262b, 0.98), 0, FOAM_Y, -0.194, -Math.PI / 2);
  sticks.forEach((s, i) => {
    const color = { os: '#2e7d4f', drivers: '#2f6bb0', memtest: '#b0562f' }[s.kind];
    b.label(`usb-card-${s.kind}`, 224, 72, card(s.label, 'plug into the front USB port', color), 0.13, 0.042, POCKET_X[i]!, FOAM_Y + 0.0006, -0.1, -Math.PI / 2);
  });
  return b.build();
}

/** The two sticks of one kind in their pockets; origin = the dispenser's hit box (x = pocket center, y = -0.065, z = -0.19). */
export function pocketSticks(kind: StickKind): THREE.Mesh {
  const b = new Builder();
  for (const z of [0.035, -0.025]) b.merge(stickParts(`usb-${kind}`), 0, 0.0105, z);
  return b.build(true);
}
