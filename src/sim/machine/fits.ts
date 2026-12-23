/**
 * "Does this part fit that PC?" answered for people without technical knowledge.
 * Shops and the parts crate use it to hide everything that would not work; the random PC generator uses it to only build PCs that work.
 */
import { getPart } from '../../data/parts';
import type { CaseDef, Category, CoolerDef, CpuDef, GpuDef, MotherboardDef, PartDef, PsuDef, RamDef, StorageDef } from '../parts/types';
import type { Parts } from './layout';
import type { MachineState } from './types';

export interface PcRef {
  case?: CaseDef;
  motherboard?: MotherboardDef;
  cpu?: CpuDef;
  cooler?: CoolerDef;
  gpu?: GpuDef;
  psu?: PsuDef;
  ram?: RamDef;
  storage?: StorageDef;
  /** Front case fans are mounted: no room for a radiator. */
  frontFans?: boolean;
  /** Customer PC: a replacement board must have the same size, so nobody has to move standoffs. */
  sameBoardSize?: boolean;
}

/** Highest power draw under full load, with a little reserve. */
const loadW = (cpu?: CpuDef, gpu?: GpuDef): number => 75 + (cpu?.tdp ?? 0) * 1.4 + (gpu?.tdp ?? 0);

function powerProblem(psu: PsuDef, cpu?: CpuDef, gpu?: GpuDef): string | null {
  if (loadW(cpu, gpu) > psu.watts * 0.92) return 'Needs a stronger power supply';
  const need = (t: string): number => gpu?.power.filter((p) => p === t).length ?? 0;
  if (need('8pin') > psu.connectors.pcie8 || need('6pin') > psu.connectors.pcie6 || need('12vhpwr') > psu.connectors.hpwr12) return 'Power cables do not match';
  return null;
}

const caseBoard = (c: CaseDef, b: MotherboardDef): string | null => (c.formFactors.includes(b.formFactor) ? null : 'Motherboard is too big for the case');
const casePsu = (c: CaseDef, p: PsuDef): string | null => (p.formFactor !== c.psuFormFactor || p.lengthMm > c.maxPsuMm ? 'Power supply has the wrong size for the case' : null);
const caseGpu = (c: CaseDef, g: GpuDef): string | null => (g.lengthMm > c.maxGpuMm ? 'Graphics card is too long for the case' : null);
const caseDrive = (c: CaseDef, s: StorageDef): string | null => ((s.kind === 'hdd35' && c.bays35 === 0) || (s.kind === 'ssd25' && c.bays35 + c.bays25 === 0) ? 'No space for this drive in the case' : null);
const boardCpu = (b: MotherboardDef, c: CpuDef): string | null => (c.socket !== b.socket || c.biosGen > b.biosGen ? 'Processor and motherboard do not match' : null);
const boardRam = (b: MotherboardDef, r: RamDef): string | null => (r.type !== b.ramType || r.mts > b.maxRamMts ? 'Memory and motherboard do not match' : null);
const boardCooler = (b: MotherboardDef, c: CoolerDef): string | null => (c.sockets.includes(b.socket) ? null : 'Cooler does not fit this processor');
const coolerCpu = (c: CoolerDef, cpu: CpuDef): string | null => (c.tdpRating < cpu.tdp ? 'Cooler is too weak for the processor' : null);
function caseCooler(c: CaseDef, k: CoolerDef, frontFans?: boolean): string | null {
  if (k.kind !== 'aio') return k.heightMm > c.maxCoolerMm ? 'Cooler is too tall for the case' : null;
  return !c.radSupport.includes(k.radiatorMm ?? 0) || frontFans ? 'No space for this water cooler' : null;
}

/** Runs a check only when the other part is known. */
const on = <T>(other: T | undefined, check: (o: T) => string | null): string | null => (other ? check(other) : null);

/** Why `d` would not work in this PC, in plain words. null = it fits. */
export function unfitReason(d: PartDef, pc: PcRef): string | null {
  switch (d.category) {
    case 'case':
      return on(pc.motherboard, (b) => caseBoard(d, b)) ?? on(pc.gpu, (g) => caseGpu(d, g)) ?? on(pc.psu, (p) => casePsu(d, p)) ?? on(pc.cooler, (k) => caseCooler(d, k)) ?? on(pc.storage, (s) => caseDrive(d, s));
    case 'motherboard':
      if (pc.sameBoardSize && pc.motherboard && pc.motherboard.formFactor !== d.formFactor) return 'Different size than the old motherboard';
      return on(pc.case, (c) => caseBoard(c, d)) ?? on(pc.cpu, (c) => boardCpu(d, c)) ?? on(pc.ram, (r) => boardRam(d, r)) ?? on(pc.cooler, (k) => boardCooler(d, k));
    case 'cpu':
      return on(pc.motherboard, (b) => boardCpu(b, d)) ?? on(pc.cooler, (k) => coolerCpu(k, d)) ?? on(pc.psu, (p) => powerProblem(p, d, pc.gpu));
    case 'cooler':
      return on(pc.motherboard, (b) => boardCooler(b, d)) ?? on(pc.cpu, (c) => coolerCpu(d, c)) ?? on(pc.case, (c) => caseCooler(c, d, pc.frontFans));
    case 'ram':
      return on(pc.motherboard, (b) => boardRam(b, d));
    case 'gpu':
      return on(pc.case, (c) => caseGpu(c, d)) ?? on(pc.psu, (p) => powerProblem(p, pc.cpu, d));
    case 'psu': {
      const weak = pc.cpu || pc.gpu ? powerProblem(d, pc.cpu, pc.gpu) : null;
      return on(pc.case, (c) => casePsu(c, d)) ?? (weak === 'Needs a stronger power supply' ? 'Too weak for this PC' : weak);
    }
    case 'storage':
      return on(pc.case, (c) => caseDrive(c, d));
    default:
      return null;
  }
}

/**
 * Everything known about the PC on the workbench. Mounted parts win; parts the customer's PC came with fill the gaps,
 * so the answer stays right while half the PC is lying on the desk. null = no PC there.
 */
export function pcRef(m: MachineState, parts: Parts, customerUids: readonly string[] = []): PcRef | null {
  if (!m.caseUid) return null;
  const ref: PcRef = {};
  const fill = (uid: string | null | undefined): void => {
    const inst = uid ? parts[uid] : undefined;
    if (!inst) return;
    const d = getPart(inst.defId);
    const slots = ref as Partial<Record<Category, PartDef>>;
    if (d.category !== 'fan' && d.category !== 'paste') slots[d.category] ??= d;
  };
  fill(m.caseUid);
  Object.values(m.mounts).forEach(fill);
  customerUids.forEach(fill);
  ref.frontFans = Object.keys(m.mounts).some((s) => s.startsWith('fan-front'));
  ref.sameBoardSize = customerUids.length > 0;
  return ref;
}

/** Is this the very model that is (or was) built into the PC? */
export const isSameModel = (d: PartDef, pc: PcRef): boolean => (pc as Partial<Record<Category, PartDef>>)[d.category]?.id === d.id;
