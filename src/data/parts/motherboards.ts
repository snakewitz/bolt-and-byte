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
  m({ id: 'mb-msi-b450-tomahawk-max-ii', brand: 'MSI', model: 'B450 TOMAHAWK MAX II', price: 105, socket: 'AM4', chipset: 'B450', formFactor: 'atx', ramType: 'DDR4', dimmSlots: 4, maxRamMts: 4133, biosGen: 1, m2Slots: 2, sataPorts: 6, pcbColor: 0x17181c, accent: 0x2b9348, tier: 2 }),
  m({ id: 'mb-asrock-a520m-hdv', brand: 'ASRock', model: 'A520M-HDV', price: 60, socket: 'AM4', chipset: 'A520', formFactor: 'matx', ramType: 'DDR4', dimmSlots: 2, maxRamMts: 3200, biosGen: 2, m2Slots: 1, sataPorts: 4, pcbColor: 0x1d1d20, accent: 0x9aa0a8, tier: 1 }),
  m({ id: 'mb-gigabyte-b650m-ds3h', brand: 'Gigabyte', model: 'B650M DS3H', price: 140, socket: 'AM5', chipset: 'B650', formFactor: 'matx', ramType: 'DDR5', dimmSlots: 4, maxRamMts: 6400, biosGen: 1, m2Slots: 2, sataPorts: 4, pcbColor: 0x181a1f, accent: 0x3a7bd5, tier: 2 }),
  m({ id: 'mb-asus-rog-strix-x670e-e', brand: 'ASUS', model: 'ROG STRIX X670E-E GAMING WIFI', price: 480, socket: 'AM5', chipset: 'X670E', formFactor: 'atx', ramType: 'DDR5', dimmSlots: 4, maxRamMts: 6600, biosGen: 1, m2Slots: 4, sataPorts: 6, pcbColor: 0x121316, accent: 0xd8232a, tier: 5 }),
  m({ id: 'mb-gigabyte-b760m-ds3h-ddr4', brand: 'Gigabyte', model: 'B760M DS3H DDR4', price: 100, socket: 'LGA1700', chipset: 'B760', formFactor: 'matx', ramType: 'DDR4', dimmSlots: 4, maxRamMts: 5333, biosGen: 1, m2Slots: 2, sataPorts: 4, pcbColor: 0x1b1c20, accent: 0x3a7bd5, tier: 2 }),
  m({ id: 'mb-asrock-z790-pg-lightning', brand: 'ASRock', model: 'Z790 PG Lightning', price: 190, socket: 'LGA1700', chipset: 'Z790', formFactor: 'atx', ramType: 'DDR5', dimmSlots: 4, maxRamMts: 6800, biosGen: 1, m2Slots: 3, sataPorts: 8, pcbColor: 0x15161a, accent: 0xd8232a, tier: 4 }),
  m({ id: 'mb-msi-mag-b660m-mortar-wifi-ddr4', brand: 'MSI', model: 'MAG B660M MORTAR WIFI DDR4', price: 150, socket: 'LGA1700', chipset: 'B660', formFactor: 'matx', ramType: 'DDR4', dimmSlots: 4, maxRamMts: 5200, biosGen: 1, m2Slots: 3, sataPorts: 4, pcbColor: 0x16171b, accent: 0x7a7f88, tier: 3 }),
  m({ id: 'mb-asus-rog-strix-b760-i-wifi', brand: 'ASUS', model: 'ROG STRIX B760-I GAMING WIFI', price: 230, socket: 'LGA1700', chipset: 'B760', formFactor: 'itx', ramType: 'DDR5', dimmSlots: 2, maxRamMts: 7600, biosGen: 1, m2Slots: 2, sataPorts: 4, pcbColor: 0x131417, accent: 0xd8232a, tier: 4 }),
];
