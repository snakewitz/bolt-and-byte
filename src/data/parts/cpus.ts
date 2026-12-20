import type { CpuDef } from '../../sim/parts/types';

const c = (d: Omit<CpuDef, 'category' | 'name' | 'size' | 'weight'> & { tier?: CpuDef['tier'] }): CpuDef => ({
  category: 'cpu',
  name: `${d.brand} ${d.model}`,
  size: d.socket === 'LGA1700' ? [0.045, 0.006, 0.0375] : [0.04, 0.006, 0.04],
  weight: 0.03,
  ...d,
  tier: d.tier ?? 2,
});

export const CPUS: CpuDef[] = [
  c({ id: 'cpu-amd-ryzen-5-3600', brand: 'AMD', model: 'Ryzen 5 3600', price: 100, socket: 'AM4', cores: 6, threads: 12, baseGhz: 3.6, boostGhz: 4.2, tdp: 65, igpu: false, biosGen: 1, pins: 'pga', tier: 1 }),
  c({ id: 'cpu-amd-ryzen-5-5600', brand: 'AMD', model: 'Ryzen 5 5600', price: 140, socket: 'AM4', cores: 6, threads: 12, baseGhz: 3.5, boostGhz: 4.4, tdp: 65, igpu: false, biosGen: 2, pins: 'pga', tier: 2 }),
  c({ id: 'cpu-amd-ryzen-5-7600', brand: 'AMD', model: 'Ryzen 5 7600', price: 210, socket: 'AM5', cores: 6, threads: 12, baseGhz: 3.8, boostGhz: 5.1, tdp: 65, igpu: true, biosGen: 1, pins: 'lga', tier: 3 }),
  c({ id: 'cpu-intel-core-i5-12400f', brand: 'Intel', model: 'Core i5-12400F', price: 130, socket: 'LGA1700', cores: 6, threads: 12, baseGhz: 2.5, boostGhz: 4.4, tdp: 65, igpu: false, biosGen: 1, pins: 'lga', tier: 2 }),
  c({ id: 'cpu-intel-core-i5-12600k', brand: 'Intel', model: 'Core i5-12600K', price: 230, socket: 'LGA1700', cores: 10, threads: 16, baseGhz: 3.7, boostGhz: 4.9, tdp: 125, igpu: true, biosGen: 1, pins: 'lga', tier: 3 }),
  c({ id: 'cpu-intel-core-i7-12700k', brand: 'Intel', model: 'Core i7-12700K', price: 310, socket: 'LGA1700', cores: 12, threads: 20, baseGhz: 3.6, boostGhz: 5.0, tdp: 125, igpu: true, biosGen: 1, pins: 'lga', tier: 4 }),
];
