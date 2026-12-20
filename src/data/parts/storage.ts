import type { StorageDef } from '../../sim/parts/types';

const s = (d: Omit<StorageDef, 'category' | 'name'> & { tier?: StorageDef['tier'] }): StorageDef => ({ category: 'storage', name: `${d.brand} ${d.model}`, ...d, tier: d.tier ?? 2 });

export const STORAGE: StorageDef[] = [
  s({ id: 'sto-wd-blue-1tb-hdd', brand: 'WD', model: 'Blue 1TB HDD', price: 40, size: [0.147, 0.026, 0.102], weight: 0.4, kind: 'hdd35', gb: 1000, rpm: 7200, tier: 1 }),
  s({ id: 'sto-seagate-barracuda-2tb', brand: 'Seagate', model: 'BarraCuda 2TB', price: 55, size: [0.147, 0.026, 0.102], weight: 0.45, kind: 'hdd35', gb: 2000, rpm: 7200, tier: 1 }),
  s({ id: 'sto-crucial-mx500-500', brand: 'Crucial', model: 'MX500 500GB SATA SSD', price: 45, size: [0.1, 0.007, 0.07], weight: 0.06, kind: 'ssd25', gb: 500, tier: 2 }),
  s({ id: 'sto-samsung-970-evo-plus-1tb', brand: 'Samsung', model: '970 EVO Plus 1TB NVMe', price: 85, size: [0.08, 0.0035, 0.022], weight: 0.008, kind: 'm2-nvme', gb: 1000, tier: 4 }),
  s({ id: 'sto-wd-blue-sn570-500', brand: 'WD', model: 'Blue SN570 500GB NVMe', price: 40, size: [0.08, 0.0035, 0.022], weight: 0.008, kind: 'm2-nvme', gb: 500, tier: 2 }),
];
