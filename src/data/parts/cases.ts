import type { CaseDef } from '../../sim/parts/types';

const c = (d: Omit<CaseDef, 'category' | 'name' | 'tier'> & { tier?: CaseDef['tier'] }): CaseDef => ({ category: 'case', name: `${d.brand} ${d.model}`, ...d, tier: d.tier ?? 2 });

export const CASES: CaseDef[] = [
  c({ id: 'case-nzxt-h510', brand: 'NZXT', model: 'H510', price: 80, size: [0.21, 0.428, 0.46], weight: 6.6, formFactors: ['atx', 'matx', 'itx'], psuFormFactor: 'atx', maxGpuMm: 381, maxCoolerMm: 165, maxPsuMm: 200, radSupport: [240, 280], bays35: 2, bays25: 2, fanMounts: ['front-0', 'front-1', 'rear-0'], topGapMm: 38, standoffs: 'atx', color: 0xe9e9ec, style: 'solid' }),
  c({ id: 'case-corsair-4000d-airflow', brand: 'Corsair', model: '4000D Airflow', price: 105, size: [0.23, 0.466, 0.453], weight: 7.2, formFactors: ['atx', 'matx', 'itx'], psuFormFactor: 'atx', maxGpuMm: 360, maxCoolerMm: 170, maxPsuMm: 220, radSupport: [240, 360], bays35: 2, bays25: 2, fanMounts: ['front-0', 'front-1', 'rear-0', 'top-0', 'top-1'], topGapMm: 40, standoffs: 'atx', color: 0x23252b, style: 'mesh', tier: 3 }),
  c({ id: 'case-coolermaster-q300l', brand: 'Cooler Master', model: 'MasterBox Q300L', price: 55, size: [0.23, 0.384, 0.387], weight: 4.2, formFactors: ['matx', 'itx'], psuFormFactor: 'atx', maxGpuMm: 360, maxCoolerMm: 159, maxPsuMm: 180, radSupport: [], bays35: 1, bays25: 2, fanMounts: ['rear-0', 'top-0'], topGapMm: 30, standoffs: 'matx', color: 0x2b2e35, style: 'solid', tier: 1 }),
  c({ id: 'case-coolermaster-nr200p', brand: 'Cooler Master', model: 'NR200P', price: 100, size: [0.185, 0.292, 0.376], weight: 3.1, formFactors: ['itx'], psuFormFactor: 'sfx', maxGpuMm: 330, maxCoolerMm: 155, maxPsuMm: 130, radSupport: [240], bays35: 0, bays25: 2, fanMounts: ['front-0', 'front-1'], topGapMm: 24, standoffs: 'itx', color: 0xf2f2f2, style: 'cube', tier: 3 }),
];
