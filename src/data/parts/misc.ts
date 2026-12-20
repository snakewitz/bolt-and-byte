import type { FanDef, PasteDef } from '../../sim/parts/types';

export const FANS: FanDef[] = [
  { id: 'fan-arctic-p12', category: 'fan', brand: 'Arctic', model: 'P12', name: 'Arctic P12 120mm', price: 8, size: [0.12, 0.12, 0.025], weight: 0.15, tier: 1, mm: 120, rpm: 1800, rgb: false, color: 0x2a2d33 },
  { id: 'fan-noctua-nf-a12x25', category: 'fan', brand: 'Noctua', model: 'NF-A12x25', name: 'Noctua NF-A12x25 120mm', price: 35, size: [0.12, 0.12, 0.025], weight: 0.16, tier: 4, mm: 120, rpm: 2000, rgb: false, color: 0xc9b38a },
];

export const PASTES: PasteDef[] = [
  { id: 'paste-arctic-mx4', category: 'paste', brand: 'Arctic', model: 'MX-4', name: 'Arctic MX-4 thermal paste', price: 7, size: [0.105, 0.02, 0.02], weight: 0.03, tier: 2, uses: 6 },
];
