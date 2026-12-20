import type { CoolerDef } from '../../sim/parts/types';

const c = (d: Omit<CoolerDef, 'category' | 'name'> & { tier?: CoolerDef['tier'] }): CoolerDef => ({ category: 'cooler', name: `${d.brand} ${d.model}`, ...d, tier: d.tier ?? 2 });

export const COOLERS: CoolerDef[] = [
  c({ id: 'cooler-amd-wraith-stealth', brand: 'AMD', model: 'Wraith Stealth', price: 0, size: [0.09, 0.054, 0.09], weight: 0.3, kind: 'stock', sockets: ['AM4'], heightMm: 54, tdpRating: 65, tier: 1 }),
  c({ id: 'cooler-coolermaster-hyper-212', brand: 'Cooler Master', model: 'Hyper 212 Black', price: 40, size: [0.12, 0.159, 0.08], weight: 0.7, kind: 'tower', sockets: ['AM4', 'AM5', 'LGA1700'], heightMm: 159, tdpRating: 150, tier: 2 }),
  c({ id: 'cooler-noctua-nh-l9x65', brand: 'Noctua', model: 'NH-L9x65', price: 60, size: [0.095, 0.065, 0.095], weight: 0.5, kind: 'lowprofile', sockets: ['AM4', 'AM5', 'LGA1700'], heightMm: 65, tdpRating: 95, tier: 4 }),
  c({ id: 'cooler-arctic-lf2-240', brand: 'Arctic', model: 'Liquid Freezer II 240', price: 110, size: [0.3, 0.055, 0.12], weight: 1.6, kind: 'aio', sockets: ['AM4', 'AM5', 'LGA1700'], heightMm: 55, tdpRating: 300, radiatorMm: 240, tier: 4 }),
  c({ id: 'cooler-intel-laminar-rm1', brand: 'Intel', model: 'Laminar RM1', price: 0, size: [0.09, 0.05, 0.09], weight: 0.3, kind: 'stock', sockets: ['LGA1700'], heightMm: 50, tdpRating: 65, tier: 1 }),
  c({ id: 'cooler-arctic-freezer-34-esports-duo', brand: 'Arctic', model: 'Freezer 34 eSports DUO', price: 40, size: [0.12, 0.157, 0.1], weight: 0.8, kind: 'tower', sockets: ['AM4','AM5','LGA1700'], heightMm: 157, tdpRating: 180, tier: 2 }),
  c({ id: 'cooler-noctua-nh-d15', brand: 'Noctua', model: 'NH-D15', price: 110, size: [0.15, 0.165, 0.161], weight: 1.3, kind: 'tower', sockets: ['AM4','AM5','LGA1700'], heightMm: 165, tdpRating: 250, tier: 5 }),
  c({ id: 'cooler-bequiet-pure-rock-2', brand: 'be quiet!', model: 'Pure Rock 2', price: 45, size: [0.087, 0.155, 0.121], weight: 0.6, kind: 'tower', sockets: ['AM4','AM5','LGA1700'], heightMm: 155, tdpRating: 150, tier: 2 }),
  c({ id: 'cooler-thermalright-peerless-assassin-120', brand: 'Thermalright', model: 'Peerless Assassin 120 SE', price: 38, size: [0.125, 0.155, 0.1], weight: 0.9, kind: 'tower', sockets: ['AM4','AM5','LGA1700'], heightMm: 155, tdpRating: 200, tier: 3 }),
  c({ id: 'cooler-deepcool-ak400', brand: 'DeepCool', model: 'AK400', price: 30, size: [0.12, 0.155, 0.1], weight: 0.7, kind: 'tower', sockets: ['AM4','AM5','LGA1700'], heightMm: 155, tdpRating: 180, tier: 2 }),
  c({ id: 'cooler-corsair-h100i-elite-240', brand: 'Corsair', model: 'iCUE H100i ELITE CAPELLIX 240', price: 150, size: [0.28, 0.055, 0.12], weight: 1.7, kind: 'aio', sockets: ['AM4','AM5','LGA1700'], heightMm: 55, tdpRating: 300, radiatorMm: 240, tier: 4 }),
  c({ id: 'cooler-nzxt-kraken-360', brand: 'NZXT', model: 'Kraken 360', price: 190, size: [0.397, 0.055, 0.12], weight: 2.0, kind: 'aio', sockets: ['AM4','AM5','LGA1700'], heightMm: 55, tdpRating: 360, radiatorMm: 360, tier: 5 }),
];
