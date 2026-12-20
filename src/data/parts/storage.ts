import type { StorageDef } from '../../sim/parts/types';

const s = (d: Omit<StorageDef, 'category' | 'name'> & { tier?: StorageDef['tier'] }): StorageDef => ({ category: 'storage', name: `${d.brand} ${d.model}`, ...d, tier: d.tier ?? 2 });

export const STORAGE: StorageDef[] = [
  s({ id: 'sto-wd-blue-1tb-hdd', brand: 'WD', model: 'Blue 1TB HDD', price: 40, size: [0.147, 0.026, 0.102], weight: 0.4, kind: 'hdd35', gb: 1000, rpm: 7200, tier: 1 }),
  s({ id: 'sto-seagate-barracuda-2tb', brand: 'Seagate', model: 'BarraCuda 2TB', price: 55, size: [0.147, 0.026, 0.102], weight: 0.45, kind: 'hdd35', gb: 2000, rpm: 7200, tier: 1 }),
  s({ id: 'sto-crucial-mx500-500', brand: 'Crucial', model: 'MX500 500GB SATA SSD', price: 45, size: [0.1, 0.007, 0.07], weight: 0.06, kind: 'ssd25', gb: 500, tier: 2 }),
  s({ id: 'sto-samsung-970-evo-plus-1tb', brand: 'Samsung', model: '970 EVO Plus 1TB NVMe', price: 85, size: [0.08, 0.0035, 0.022], weight: 0.008, kind: 'm2-nvme', gb: 1000, tier: 4 }),
  s({ id: 'sto-wd-blue-sn570-500', brand: 'WD', model: 'Blue SN570 500GB NVMe', price: 40, size: [0.08, 0.0035, 0.022], weight: 0.008, kind: 'm2-nvme', gb: 500, tier: 2 }),
  s({ id: 'sto-kingston-nv2-1tb', brand: 'Kingston', model: 'NV2 1TB NVMe', price: 55, size: [0.08, 0.003, 0.022], weight: 0.01, kind: 'm2-nvme', gb: 1000, tier: 1 }),
  s({ id: 'sto-samsung-980-pro-1tb', brand: 'Samsung', model: '980 PRO 1TB NVMe', price: 110, size: [0.08, 0.003, 0.022], weight: 0.01, kind: 'm2-nvme', gb: 1000, tier: 4 }),
  s({ id: 'sto-wd-black-sn850x-1tb', brand: 'WD', model: 'Black SN850X 1TB NVMe', price: 120, size: [0.08, 0.003, 0.022], weight: 0.01, kind: 'm2-nvme', gb: 1000, tier: 4 }),
  s({ id: 'sto-crucial-p3-500', brand: 'Crucial', model: 'P3 500GB NVMe', price: 35, size: [0.08, 0.003, 0.022], weight: 0.01, kind: 'm2-nvme', gb: 500, tier: 1 }),
  s({ id: 'sto-seagate-firecuda-530-2tb', brand: 'Seagate', model: 'FireCuda 530 2TB NVMe', price: 230, size: [0.08, 0.003, 0.022], weight: 0.01, kind: 'm2-nvme', gb: 2000, tier: 5 }),
  s({ id: 'sto-wd-blue-m2-sata-500', brand: 'WD', model: 'Blue 3D NAND 500GB M.2 SATA', price: 50, size: [0.08, 0.003, 0.022], weight: 0.01, kind: 'm2-sata', gb: 500, tier: 2 }),
  s({ id: 'sto-kingston-a400-240', brand: 'Kingston', model: 'A400 240GB SATA SSD', price: 22, size: [0.1, 0.007, 0.07], weight: 0.04, kind: 'ssd25', gb: 240, tier: 1 }),
  s({ id: 'sto-samsung-870-evo-1tb', brand: 'Samsung', model: '870 EVO 1TB SATA SSD', price: 90, size: [0.1, 0.007, 0.07], weight: 0.05, kind: 'ssd25', gb: 1000, tier: 3 }),
  s({ id: 'sto-toshiba-p300-2tb', brand: 'Toshiba', model: 'P300 2TB HDD', price: 58, size: [0.147, 0.026, 0.102], weight: 0.45, kind: 'hdd35', gb: 2000, rpm: 7200, tier: 1 }),
];
