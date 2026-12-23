import type { ItemKindDef } from '../sim/world/placement';
import { PART_ITEM_KINDS } from './parts';

/** Carriable items that are not PC parts (models: `src/game/models/items.ts`). */
export const ITEM_KINDS: Record<string, ItemKindDef> = {
  'delivery-box': { id: 'delivery-box', name: 'Delivery box', label: 'DELIVERY', size: [0.45, 0.3, 0.35], weight: 3.5, twoHanded: false, color: 0xb5885b },
  'usb-os': { id: 'usb-os', name: 'USB stick: Bolt OS installer', label: 'OS', size: [0.07, 0.014, 0.025], weight: 0.02, twoHanded: false, color: 0x2e7d4f },
  'usb-drivers': { id: 'usb-drivers', name: 'USB stick: Driver pack', label: 'DRV', size: [0.07, 0.014, 0.025], weight: 0.02, twoHanded: false, color: 0x2f6bb0 },
  'usb-memtest': { id: 'usb-memtest', name: 'USB stick: Memory test', label: 'MEM', size: [0.07, 0.014, 0.025], weight: 0.02, twoHanded: false, color: 0xb0562f },
  'pc-tower': { id: 'pc-tower', name: 'PC tower', label: 'PC', size: [0.22, 0.48, 0.46], weight: 9, twoHanded: true, color: 0x2b2e35 },
};

/** Everything that can be carried: the items above + every catalog part. */
export const ALL_ITEM_KINDS: Record<string, ItemKindDef> = { ...ITEM_KINDS, ...PART_ITEM_KINDS };
