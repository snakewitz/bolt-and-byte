import * as THREE from 'three';
import type { StickKind } from '../../sim/rig/wiring';
import { Builder, swatch } from './atlas';
import { card, drawerFront } from './benchModel';
import { stickParts } from './items';
import { plate } from './sockets';

/** The USB drawer. Positions match the hit boxes in rigWorld. */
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
