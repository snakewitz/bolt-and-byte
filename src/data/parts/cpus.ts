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
  c({ id: 'cpu-amd-ryzen-5-5500', brand: 'AMD', model: 'Ryzen 5 5500', price: 100, socket: 'AM4', cores: 6, threads: 12, baseGhz: 3.6, boostGhz: 4.2, tdp: 65, igpu: false, biosGen: 2, pins: 'pga', tier: 1 }),
  c({ id: 'cpu-amd-ryzen-5-5600g', brand: 'AMD', model: 'Ryzen 5 5600G', price: 130, socket: 'AM4', cores: 6, threads: 12, baseGhz: 3.9, boostGhz: 4.4, tdp: 65, igpu: true, biosGen: 2, pins: 'pga', tier: 2 }),
  c({ id: 'cpu-amd-ryzen-7-5700x', brand: 'AMD', model: 'Ryzen 7 5700X', price: 190, socket: 'AM4', cores: 8, threads: 16, baseGhz: 3.4, boostGhz: 4.6, tdp: 65, igpu: false, biosGen: 2, pins: 'pga', tier: 3 }),
  c({ id: 'cpu-amd-ryzen-7-5800x3d', brand: 'AMD', model: 'Ryzen 7 5800X3D', price: 330, socket: 'AM4', cores: 8, threads: 16, baseGhz: 3.4, boostGhz: 4.5, tdp: 105, igpu: false, biosGen: 2, pins: 'pga', tier: 4 }),
  c({ id: 'cpu-amd-ryzen-9-5900x', brand: 'AMD', model: 'Ryzen 9 5900X', price: 280, socket: 'AM4', cores: 12, threads: 24, baseGhz: 3.7, boostGhz: 4.8, tdp: 105, igpu: false, biosGen: 2, pins: 'pga', tier: 4 }),
  c({ id: 'cpu-amd-ryzen-5-7600x', brand: 'AMD', model: 'Ryzen 5 7600X', price: 230, socket: 'AM5', cores: 6, threads: 12, baseGhz: 4.7, boostGhz: 5.3, tdp: 105, igpu: true, biosGen: 1, pins: 'pga', tier: 3 }),
  c({ id: 'cpu-amd-ryzen-7-7700x', brand: 'AMD', model: 'Ryzen 7 7700X', price: 320, socket: 'AM5', cores: 8, threads: 16, baseGhz: 4.5, boostGhz: 5.4, tdp: 105, igpu: true, biosGen: 1, pins: 'pga', tier: 4 }),
  c({ id: 'cpu-amd-ryzen-9-7900x', brand: 'AMD', model: 'Ryzen 9 7900X', price: 430, socket: 'AM5', cores: 12, threads: 24, baseGhz: 4.7, boostGhz: 5.6, tdp: 170, igpu: true, biosGen: 1, pins: 'pga', tier: 5 }),
  c({ id: 'cpu-intel-core-i3-12100f', brand: 'Intel', model: 'Core i3-12100F', price: 100, socket: 'LGA1700', cores: 4, threads: 8, baseGhz: 3.3, boostGhz: 4.3, tdp: 58, igpu: false, biosGen: 1, pins: 'lga', tier: 1 }),
  c({ id: 'cpu-intel-core-i5-12400', brand: 'Intel', model: 'Core i5-12400', price: 190, socket: 'LGA1700', cores: 6, threads: 12, baseGhz: 2.5, boostGhz: 4.4, tdp: 65, igpu: true, biosGen: 1, pins: 'lga', tier: 2 }),
  c({ id: 'cpu-intel-core-i5-13600k', brand: 'Intel', model: 'Core i5-13600K', price: 320, socket: 'LGA1700', cores: 14, threads: 20, baseGhz: 3.5, boostGhz: 5.1, tdp: 125, igpu: true, biosGen: 1, pins: 'lga', tier: 4 }),
  c({ id: 'cpu-intel-core-i7-13700k', brand: 'Intel', model: 'Core i7-13700K', price: 400, socket: 'LGA1700', cores: 16, threads: 24, baseGhz: 3.4, boostGhz: 5.4, tdp: 125, igpu: true, biosGen: 1, pins: 'lga', tier: 5 }),
  c({ id: 'cpu-intel-core-i9-12900k', brand: 'Intel', model: 'Core i9-12900K', price: 450, socket: 'LGA1700', cores: 16, threads: 24, baseGhz: 3.2, boostGhz: 5.2, tdp: 125, igpu: true, biosGen: 1, pins: 'lga', tier: 5 }),
  c({ id: 'cpu-intel-core-i9-13900k', brand: 'Intel', model: 'Core i9-13900K', price: 560, socket: 'LGA1700', cores: 24, threads: 32, baseGhz: 3.0, boostGhz: 5.8, tdp: 125, igpu: true, biosGen: 1, pins: 'lga', tier: 5 }),
];
