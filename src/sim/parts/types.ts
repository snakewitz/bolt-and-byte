/** Part definitions (data) and instances (state). Sizes are meters in the part's "native" (lying flat) pose. */
export type Category = 'case' | 'psu' | 'motherboard' | 'cpu' | 'cooler' | 'ram' | 'gpu' | 'storage' | 'fan' | 'paste';
export type FormFactor = 'atx' | 'matx' | 'itx';
export type Socket = 'AM4' | 'AM5' | 'LGA1700';
export type RamType = 'DDR4' | 'DDR5';
export type StorageKind = 'hdd35' | 'ssd25' | 'm2-nvme' | 'm2-sata';

interface Base {
  id: string;
  category: Category;
  brand: string;
  model: string;
  /** Shown in prompts and the catalog. */
  name: string;
  price: number;
  /** width (x), height (y), depth (z) in meters, native pose */
  size: readonly [number, number, number];
  weight: number;
  tier: 1 | 2 | 3 | 4 | 5;
}

export interface CaseDef extends Base {
  category: 'case';
  formFactors: FormFactor[];
  psuFormFactor: 'atx' | 'sfx';
  maxGpuMm: number;
  maxCoolerMm: number;
  maxPsuMm: number;
  /** Supported AIO radiator sizes (mm). */
  radSupport: number[];
  bays35: number;
  bays25: number;
  /** Fan mount slot ids this case offers. */
  fanMounts: string[];
  /** Distance from the case top to the top edge of the motherboard (mm). */
  topGapMm: number;
  /** Standoff layout the case ships with. */
  standoffs: FormFactor;
  color: number;
  style: 'mesh' | 'solid' | 'cube';
}

export interface PsuDef extends Base {
  category: 'psu';
  watts: number;
  formFactor: 'atx' | 'sfx';
  modular: boolean;
  efficiency: '80+ White' | '80+ Bronze' | '80+ Gold' | '80+ Platinum';
  lengthMm: number;
  /** Cable connectors it can provide. */
  connectors: { atx24: number; eps8: number; pcie8: number; pcie6: number; hpwr12: number; sata: number };
}

export interface MotherboardDef extends Base {
  category: 'motherboard';
  socket: Socket;
  chipset: string;
  formFactor: FormFactor;
  ramType: RamType;
  dimmSlots: 2 | 4;
  maxRamMts: number;
  /** BIOS "generation" it ships with; a CPU that needs a higher one requires a BIOS update. */
  biosGen: number;
  m2Slots: number;
  /** Which M.2 kinds each slot takes: both slots accept NVMe; the first also takes SATA M.2. */
  sataPorts: number;
  pcbColor: number;
  accent: number;
}

export interface CpuDef extends Base {
  category: 'cpu';
  socket: Socket;
  cores: number;
  threads: number;
  baseGhz: number;
  boostGhz: number;
  tdp: number;
  igpu: boolean;
  /** Needs this BIOS generation on the motherboard. */
  biosGen: number;
  pins: 'pga' | 'lga';
}

export interface CoolerDef extends Base {
  category: 'cooler';
  kind: 'stock' | 'tower' | 'lowprofile' | 'aio';
  sockets: Socket[];
  heightMm: number;
  tdpRating: number;
  radiatorMm?: number;
}

export interface RamDef extends Base {
  category: 'ram';
  type: RamType;
  gb: number;
  mts: number;
  cl: number;
  rgb: boolean;
  /** Heat spreader color. */
  color: number;
}

export interface GpuDef extends Base {
  category: 'gpu';
  chip: string;
  vendor: 'NVIDIA' | 'AMD' | 'Intel';
  vramGb: number;
  lengthMm: number;
  slotWidth: 2 | 3;
  tdp: number;
  /** e.g. ['8pin'], ['8pin','8pin'], ['12vhpwr'], [] */
  power: ('6pin' | '8pin' | '12vhpwr')[];
  fans: 1 | 2 | 3;
  color: number;
  accent: number;
}

export interface StorageDef extends Base {
  category: 'storage';
  kind: StorageKind;
  gb: number;
  rpm?: number;
}

export interface FanDef extends Base {
  category: 'fan';
  mm: 120 | 140;
  rpm: number;
  rgb: boolean;
  color: number;
}

export interface PasteDef extends Base {
  category: 'paste';
  uses: number;
}

export type PartDef = CaseDef | PsuDef | MotherboardDef | CpuDef | CoolerDef | RamDef | GpuDef | StorageDef | FanDef | PasteDef;

/** What is installed on a drive. */
export interface DriveSw {
  os: 'none' | 'ok' | 'corrupt';
  drivers: { chipset: boolean; gpu: boolean; lan: boolean };
  malware: boolean;
  /** No free space left. */
  full?: boolean;
}

export interface PartInstance {
  uid: string;
  defId: string;
  /** 0..1 */
  condition: number;
  dust: number;
  /** Hidden defect id (see data/faults.ts), if any. */
  fault?: string;
  serial: string;
  origin: 'new' | 'used' | 'customer';
  /** Coffee stains left to wipe away (motherboards only). */
  stains?: number;
  /** Remaining uses for consumables (thermal paste). */
  uses?: number;
  /** Drives only: installed operating system and drivers (undefined = healthy default). */
  sw?: DriveSw;
}
