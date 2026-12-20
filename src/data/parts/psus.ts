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
  p({ id: 'psu-corsair-rm750x', brand: 'Corsair', model: 'RM750x', price: 130, weight: 1.9, watts: 750, formFactor: 'atx', modular: true, efficiency: '80+ Gold', lengthMm: 160, connectors: { atx24: 1, eps8: 2, pcie8: 4, pcie6: 0, hpwr12: 1, sata: 8 }, tier: 4 }),
  p({ id: 'psu-corsair-sf750', brand: 'Corsair', model: 'SF750', price: 170, weight: 1.2, watts: 750, formFactor: 'sfx', modular: true, efficiency: '80+ Platinum', lengthMm: 100, connectors: { atx24: 1, eps8: 1, pcie8: 3, pcie6: 0, hpwr12: 0, sata: 6 }, tier: 5 }),
  p({ id: 'psu-seasonic-focus-gx-650', brand: 'Seasonic', model: 'Focus GX-650', price: 110, weight: 1.7, watts: 650, formFactor: 'atx', modular: true, efficiency: '80+ Gold', lengthMm: 140, connectors: { atx24: 1, eps8: 1, pcie8: 2, pcie6: 0, hpwr12: 0, sata: 8 }, tier: 3 }),
  p({ id: 'psu-bequiet-system-power-10-550', brand: 'be quiet!', model: 'System Power 10 550W', price: 60, weight: 1.6, watts: 550, formFactor: 'atx', modular: false, efficiency: '80+ Bronze', lengthMm: 140, connectors: { atx24: 1, eps8: 1, pcie8: 2, pcie6: 0, hpwr12: 0, sata: 5 }, tier: 2 }),
  p({ id: 'psu-corsair-rm850x', brand: 'Corsair', model: 'RM850x', price: 150, weight: 1.9, watts: 850, formFactor: 'atx', modular: true, efficiency: '80+ Gold', lengthMm: 160, connectors: { atx24: 1, eps8: 2, pcie8: 4, pcie6: 0, hpwr12: 1, sata: 10 }, tier: 4 }),
  p({ id: 'psu-thermaltake-toughpower-gf1-850', brand: 'Thermaltake', model: 'Toughpower GF1 850W', price: 125, weight: 1.8, watts: 850, formFactor: 'atx', modular: true, efficiency: '80+ Gold', lengthMm: 160, connectors: { atx24: 1, eps8: 2, pcie8: 4, pcie6: 0, hpwr12: 1, sata: 10 }, tier: 4 }),
  p({ id: 'psu-coolermaster-v850-sfx-gold', brand: 'Cooler Master', model: 'V850 SFX Gold', price: 190, weight: 1.2, watts: 850, formFactor: 'sfx', modular: true, efficiency: '80+ Gold', lengthMm: 100, connectors: { atx24: 1, eps8: 1, pcie8: 3, pcie6: 0, hpwr12: 1, sata: 6 }, tier: 5 }),
  p({ id: 'psu-corsair-cx550', brand: 'Corsair', model: 'CX550', price: 55, weight: 1.7, watts: 550, formFactor: 'atx', modular: false, efficiency: '80+ Bronze', lengthMm: 140, connectors: { atx24: 1, eps8: 1, pcie8: 2, pcie6: 0, hpwr12: 0, sata: 5 }, tier: 1 }),
  p({ id: 'psu-evga-500-w1', brand: 'EVGA', model: '500 W1', price: 38, weight: 1.5, watts: 500, formFactor: 'atx', modular: false, efficiency: '80+ White', lengthMm: 140, connectors: { atx24: 1, eps8: 1, pcie8: 1, pcie6: 0, hpwr12: 0, sata: 4 }, tier: 1 }),
];
