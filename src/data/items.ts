import type { ItemKindDef } from '../sim/world/placement';
import { PART_ITEM_KINDS } from './parts';

/** Placeholder carriable items for Phase 1 (real parts arrive in Phase 2). */
export const ITEM_KINDS: Record<string, ItemKindDef> = {
  'parts-box-s': { id: 'parts-box-s', name: 'Small parts box', label: 'PARTS', size: [0.2, 0.1, 0.16], weight: 0.4, twoHanded: false, color: 0x6b7f95 },
  'parts-box-m': { id: 'parts-box-m', name: 'Parts box', label: 'PARTS', size: [0.34, 0.2, 0.26], weight: 1.2, twoHanded: false, color: 0xa0a66b },
  'tool-case': { id: 'tool-case', name: 'Tool case', label: 'TOOLS', size: [0.4, 0.12, 0.3], weight: 2.5, twoHanded: false, color: 0xc0392b },
  'delivery-box': { id: 'delivery-box', name: 'Delivery box', label: 'DELIVERY', size: [0.45, 0.3, 0.35], weight: 3.5, twoHanded: false, color: 0xb5885b },
  'pc-tower': { id: 'pc-tower', name: 'PC tower', label: 'PC', size: [0.22, 0.48, 0.46], weight: 9, twoHanded: true, color: 0x2b2e35 },
};

/** Placeholder boxes + every catalog part. */
export const ALL_ITEM_KINDS: Record<string, ItemKindDef> = { ...ITEM_KINDS, ...PART_ITEM_KINDS };
