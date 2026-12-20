import type { ItemState } from '../sim/world/placement';
import { ITEM_KINDS } from './items';

/** Shared constants between the 3D shop and the sim (surface heights, shelf geometry). */
export const SURFACE_Y = { counter: 1.01, bench: 0.93, test: 0.93, desk: 0.83, tray: 0.95 } as const;
export const SHELF = { x: 3.75, zs: [-1.4, -0.1, 1.2] as const, levelY: [0.15, 0.6, 1.05, 1.5] as const };

function at(id: string, kind: string, x: number, surfaceY: number, z: number, rotY = 0): ItemState {
  const k = ITEM_KINDS[kind];
  if (!k) throw new Error(`Unknown item kind ${kind}`);
  return { id, kind, x, y: surfaceY + k.size[1] / 2, z, rotY };
}

export function initialItems(): ItemState[] {
  const [s0, s1] = SHELF.zs;
  const [l0, l1, l2] = SHELF.levelY;
  return [
    at('i-s1', 'parts-box-s', SHELF.x, l1, s0 - 0.25),
    at('i-s2', 'parts-box-s', SHELF.x, l1, s0 + 0.1),
    at('i-s3', 'parts-box-s', SHELF.x, l2, s0),
    at('i-m1', 'parts-box-m', SHELF.x, l0, s1),
    at('i-m2', 'parts-box-m', SHELF.x, l2, s1 + 0.1),
    at('i-tools', 'tool-case', -2.2, SURFACE_Y.counter, 0.8),
    at('i-pc1', 'pc-tower', -1.1, SURFACE_Y.counter, 0.8),
    at('i-pc2', 'pc-tower', -3.2, SURFACE_Y.test, -3.0),
    at('i-del', 'delivery-box', 0.9, 0, 2.8),
  ];
}
