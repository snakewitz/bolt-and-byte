import type { RamDef } from '../../sim/parts/types';

const r = (d: Omit<RamDef, 'category' | 'name' | 'size' | 'weight'> & { h: number; tier?: RamDef['tier'] }): RamDef => {
  const { h, ...rest } = d;
  return { category: 'ram', name: `${d.brand} ${d.model} ${d.gb}GB ${d.type}-${d.mts}`, size: [0.133, 0.008, h], weight: 0.04, ...rest, tier: d.tier ?? 2 };
};

export const RAM: RamDef[] = [
  r({ id: 'ram-corsair-vengeance-lpx-8-3200', brand: 'Corsair', model: 'Vengeance LPX', price: 28, type: 'DDR4', gb: 8, mts: 3200, cl: 16, rgb: false, color: 0x1c1c1f, h: 0.031, tier: 1 }),
  r({ id: 'ram-gskill-ripjaws-v-8-3600', brand: 'G.Skill', model: 'Ripjaws V', price: 32, type: 'DDR4', gb: 8, mts: 3600, cl: 16, rgb: false, color: 0xb3262d, h: 0.042, tier: 2 }),
  r({ id: 'ram-kingston-fury-beast-16-3200', brand: 'Kingston', model: 'FURY Beast', price: 48, type: 'DDR4', gb: 16, mts: 3200, cl: 16, rgb: false, color: 0x232326, h: 0.034, tier: 2 }),
  r({ id: 'ram-corsair-vengeance-ddr5-16-5600', brand: 'Corsair', model: 'Vengeance', price: 75, type: 'DDR5', gb: 16, mts: 5600, cl: 36, rgb: false, color: 0x1c1c1f, h: 0.035, tier: 3 }),
  r({ id: 'ram-gskill-trident-z5-rgb-16-6000', brand: 'G.Skill', model: 'Trident Z5 RGB', price: 105, type: 'DDR5', gb: 16, mts: 6000, cl: 30, rgb: true, color: 0xb9bcc4, h: 0.044, tier: 5 }),
  r({ id: 'ram-kingston-fury-beast-ddr5-8-5200', brand: 'Kingston', model: 'FURY Beast', price: 40, type: 'DDR5', gb: 8, mts: 5200, cl: 40, rgb: false, color: 0x232326, h: 0.034, tier: 2 }),
];
