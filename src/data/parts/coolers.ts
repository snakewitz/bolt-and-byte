import type { CoolerDef } from '../../sim/parts/types';

const c = (d: Omit<CoolerDef, 'category' | 'name'> & { tier?: CoolerDef['tier'] }): CoolerDef => ({ category: 'cooler', name: `${d.brand} ${d.model}`, ...d, tier: d.tier ?? 2 });

export const COOLERS: CoolerDef[] = [
  c({ id: 'cooler-amd-wraith-stealth', brand: 'AMD', model: 'Wraith Stealth', price: 0, size: [0.09, 0.054, 0.09], weight: 0.3, kind: 'stock', sockets: ['AM4'], heightMm: 54, tdpRating: 65, tier: 1 }),
  c({ id: 'cooler-coolermaster-hyper-212', brand: 'Cooler Master', model: 'Hyper 212 Black', price: 40, size: [0.12, 0.159, 0.08], weight: 0.7, kind: 'tower', sockets: ['AM4', 'AM5', 'LGA1700'], heightMm: 159, tdpRating: 150, tier: 2 }),
  c({ id: 'cooler-noctua-nh-l9x65', brand: 'Noctua', model: 'NH-L9x65', price: 60, size: [0.095, 0.065, 0.095], weight: 0.5, kind: 'lowprofile', sockets: ['AM4', 'AM5', 'LGA1700'], heightMm: 65, tdpRating: 95, tier: 4 }),
  c({ id: 'cooler-arctic-lf2-240', brand: 'Arctic', model: 'Liquid Freezer II 240', price: 110, size: [0.3, 0.055, 0.12], weight: 1.6, kind: 'aio', sockets: ['AM4', 'AM5', 'LGA1700'], heightMm: 55, tdpRating: 300, radiatorMm: 240, tier: 4 }),
];
