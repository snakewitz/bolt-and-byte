import type { FormFactor, MotherboardDef } from '../../sim/parts/types';

const dims: Record<FormFactor, readonly [number, number, number]> = { atx: [0.244, 0.02, 0.305], matx: [0.244, 0.02, 0.244], itx: [0.17, 0.02, 0.17] };
const m = (d: Omit<MotherboardDef, 'category' | 'name' | 'size' | 'weight'> & { tier?: MotherboardDef['tier'] }): MotherboardDef => ({
  category: 'motherboard',
  name: `${d.brand} ${d.model}`,
  size: dims[d.formFactor],
  weight: d.formFactor === 'atx' ? 0.9 : 0.6,
  ...d,
  tier: d.tier ?? 2,
});

export const MOTHERBOARDS: MotherboardDef[] = [
  m({ id: 'mb-asus-prime-b450m-a', brand: 'ASUS', model: 'PRIME B450M-A', price: 75, socket: 'AM4', chipset: 'B450', formFactor: 'matx', ramType: 'DDR4', dimmSlots: 4, maxRamMts: 3600, biosGen: 1, m2Slots: 1, sataPorts: 6, pcbColor: 0x1b1c1f, accent: 0x9aa0a8, tier: 1 }),
  m({ id: 'mb-gigabyte-b550-aorus-elite', brand: 'Gigabyte', model: 'B550 AORUS ELITE', price: 125, socket: 'AM4', chipset: 'B550', formFactor: 'atx', ramType: 'DDR4', dimmSlots: 4, maxRamMts: 4400, biosGen: 2, m2Slots: 2, sataPorts: 6, pcbColor: 0x15171c, accent: 0xff7a00, tier: 3 }),
  m({ id: 'mb-msi-pro-b650-p-wifi', brand: 'MSI', model: 'PRO B650-P WIFI', price: 160, socket: 'AM5', chipset: 'B650', formFactor: 'atx', ramType: 'DDR5', dimmSlots: 4, maxRamMts: 6400, biosGen: 1, m2Slots: 2, sataPorts: 4, pcbColor: 0x16181d, accent: 0x3a7bd5, tier: 3 }),
  m({ id: 'mb-asus-prime-b660m-a-d4', brand: 'ASUS', model: 'PRIME B660M-A D4', price: 120, socket: 'LGA1700', chipset: 'B660', formFactor: 'matx', ramType: 'DDR4', dimmSlots: 4, maxRamMts: 4000, biosGen: 1, m2Slots: 2, sataPorts: 4, pcbColor: 0x1b1c1f, accent: 0x9aa0a8, tier: 2 }),
  m({ id: 'mb-msi-pro-z690-a-wifi', brand: 'MSI', model: 'PRO Z690-A WIFI', price: 220, socket: 'LGA1700', chipset: 'Z690', formFactor: 'atx', ramType: 'DDR5', dimmSlots: 4, maxRamMts: 6400, biosGen: 1, m2Slots: 2, sataPorts: 6, pcbColor: 0x14161a, accent: 0x3a7bd5, tier: 4 }),
  m({ id: 'mb-asrock-b550-phantom-itx-ax', brand: 'ASRock', model: 'B550 Phantom Gaming-ITX/ax', price: 190, socket: 'AM4', chipset: 'B550', formFactor: 'itx', ramType: 'DDR4', dimmSlots: 2, maxRamMts: 4400, biosGen: 2, m2Slots: 2, sataPorts: 4, pcbColor: 0x18191d, accent: 0xd8232a, tier: 4 }),
];
