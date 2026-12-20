import type { FanDef, PasteDef } from '../../sim/parts/types';

export const FANS: FanDef[] = [
  { id: 'fan-arctic-p12', category: 'fan', brand: 'Arctic', model: 'P12', name: 'Arctic P12 120mm', price: 8, size: [0.12, 0.12, 0.025], weight: 0.15, tier: 1, mm: 120, rpm: 1800, rgb: false, color: 0x2a2d33 },
  { id: 'fan-noctua-nf-a12x25', category: 'fan', brand: 'Noctua', model: 'NF-A12x25', name: 'Noctua NF-A12x25 120mm', price: 35, size: [0.12, 0.12, 0.025], weight: 0.16, tier: 4, mm: 120, rpm: 2000, rgb: false, color: 0xc9b38a },
  { id: 'fan-corsair-ll120', category: 'fan', brand: 'Corsair', model: 'LL120 RGB', name: 'Corsair LL120 RGB', price: 25, size: [0.12, 0.12, 0.025], weight: 0.2, tier: 3, mm: 120, rpm: 1500, rgb: true, color: 0x2a2d33 },
  { id: 'fan-bequiet-silent-wings-4', category: 'fan', brand: 'be quiet!', model: 'Silent Wings 4 140mm', name: 'be quiet! Silent Wings 4 140mm', price: 30, size: [0.14, 0.14, 0.025], weight: 0.2, tier: 4, mm: 140, rpm: 1600, rgb: false, color: 0x1c1c1f },
  { id: 'fan-coolermaster-sickleflow-120', category: 'fan', brand: 'Cooler Master', model: 'SickleFlow 120 ARGB', name: 'Cooler Master SickleFlow 120 ARGB', price: 15, size: [0.12, 0.12, 0.025], weight: 0.15, tier: 2, mm: 120, rpm: 1800, rgb: true, color: 0x2a2d33 },
  { id: 'fan-noctua-nf-p14', category: 'fan', brand: 'Noctua', model: 'NF-P14 redux', name: 'Noctua NF-P14 redux', price: 18, size: [0.14, 0.14, 0.025], weight: 0.18, tier: 2, mm: 140, rpm: 1500, rgb: false, color: 0xc9b38a },
];

export const PASTES: PasteDef[] = [
  { id: 'paste-arctic-mx4', category: 'paste', brand: 'Arctic', model: 'MX-4', name: 'Arctic MX-4 thermal paste', price: 7, size: [0.105, 0.02, 0.02], weight: 0.03, tier: 2, uses: 6 },
  { id: 'paste-noctua-nt-h1', category: 'paste', brand: 'Noctua', model: 'NT-H1', name: 'Noctua NT-H1 thermal paste', price: 9, size: [0.105, 0.02, 0.02], weight: 0.03, tier: 3, uses: 6 },
  { id: 'paste-thermal-grizzly-kryonaut', category: 'paste', brand: 'Thermal Grizzly', model: 'Kryonaut', name: 'Thermal Grizzly Kryonaut thermal paste', price: 12, size: [0.105, 0.02, 0.02], weight: 0.03, tier: 5, uses: 4 },
];
