import type { ItemKindDef } from '../../sim/world/placement';
import type { Category, PartDef } from '../../sim/parts/types';
import { CASES } from './cases';
import { COOLERS } from './coolers';
import { CPUS } from './cpus';
import { GPUS } from './gpus';
import { FANS, PASTES } from './misc';
import { MOTHERBOARDS } from './motherboards';
import { PSUS } from './psus';
import { RAM } from './ram';
import { STORAGE } from './storage';

export const PART_CATALOG: readonly PartDef[] = [...CASES, ...PSUS, ...MOTHERBOARDS, ...CPUS, ...COOLERS, ...RAM, ...GPUS, ...STORAGE, ...FANS, ...PASTES];

export const PARTS: Readonly<Record<string, PartDef>> = Object.fromEntries(PART_CATALOG.map((p) => [p.id, p]));

export const CATEGORY_LABELS: Record<Category, string> = {
  case: 'Cases', psu: 'Power supplies', motherboard: 'Motherboards', cpu: 'CPUs', cooler: 'Coolers', ram: 'Memory', gpu: 'Graphics cards', storage: 'Storage', fan: 'Case fans', paste: 'Thermal paste',
};

export function getPart(id: string): PartDef {
  const p = PARTS[id];
  if (!p) throw new Error(`Unknown part ${id}`);
  return p;
}

const COLORS: Record<Category, number> = { case: 0x2b2e35, psu: 0x1c1d21, motherboard: 0x1b5e3b, cpu: 0xb9bcc4, cooler: 0x8a909a, ram: 0x2a2d33, gpu: 0x23252b, storage: 0x6b7480, fan: 0x2a2d33, paste: 0xe8e8ee };

/** Every catalog part is also a carriable item kind (so it can be picked up, carried and placed). */
export const PART_ITEM_KINDS: Record<string, ItemKindDef> = Object.fromEntries(
  PART_CATALOG.map((p) => [p.id, { id: p.id, name: p.name, label: p.brand, size: p.size, weight: p.weight, twoHanded: p.category === 'case' || p.weight > 7, color: COLORS[p.category] } satisfies ItemKindDef]),
);
