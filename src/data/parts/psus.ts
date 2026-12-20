import type { PsuDef } from '../../sim/parts/types';

const p = (d: Omit<PsuDef, 'category' | 'name' | 'size'> & { tier?: PsuDef['tier'] }): PsuDef => ({
  category: 'psu',
  name: `${d.brand} ${d.model}`,
  size: d.formFactor === 'sfx' ? [0.125, 0.063, d.lengthMm / 1000] : [0.15, 0.086, d.lengthMm / 1000],
  ...d,
  tier: d.tier ?? 2,
});

export const PSUS: PsuDef[] = [
  p({ id: 'psu-corsair-cv450', brand: 'Corsair', model: 'CV450', price: 45, weight: 1.6, watts: 450, formFactor: 'atx', modular: false, efficiency: '80+ Bronze', lengthMm: 125, connectors: { atx24: 1, eps8: 1, pcie8: 1, pcie6: 0, hpwr12: 0, sata: 4 }, tier: 1 }),
  p({ id: 'psu-evga-600-w1', brand: 'EVGA', model: '600 W1', price: 50, weight: 1.8, watts: 600, formFactor: 'atx', modular: false, efficiency: '80+ White', lengthMm: 140, connectors: { atx24: 1, eps8: 1, pcie8: 2, pcie6: 0, hpwr12: 0, sata: 6 }, tier: 1 }),
  p({ id: 'psu-corsair-rm750x', brand: 'Corsair', model: 'RM750x', price: 130, weight: 1.9, watts: 750, formFactor: 'atx', modular: true, efficiency: '80+ Gold', lengthMm: 160, connectors: { atx24: 1, eps8: 2, pcie8: 4, pcie6: 0, hpwr12: 0, sata: 8 }, tier: 4 }),
  p({ id: 'psu-corsair-sf750', brand: 'Corsair', model: 'SF750', price: 170, weight: 1.2, watts: 750, formFactor: 'sfx', modular: true, efficiency: '80+ Platinum', lengthMm: 100, connectors: { atx24: 1, eps8: 1, pcie8: 3, pcie6: 0, hpwr12: 0, sata: 6 }, tier: 5 }),
];
