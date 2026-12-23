/** Software layer: what is installed on a drive, and the tools the fake OS offers. Pure and deterministic. */
import { getPart } from '../../data/parts';
import type { BootResult, Rig } from '../boot/boot';
import { mountedDef, slotsFor, type Parts } from '../machine/layout';
import type { MachineState } from '../machine/types';
import type { CpuDef, DriveSw, GpuDef, PartInstance, RamDef, StorageDef } from '../parts/types';

export type DriverId = keyof DriveSw['drivers'];
export const DRIVER_LABEL: Record<DriverId, string> = { chipset: 'Chipset driver', gpu: 'Graphics driver', lan: 'Network driver' };

export const okSw = (): DriveSw => ({ os: 'ok', drivers: { chipset: true, gpu: true, lan: true }, malware: false });
export const emptySw = (): DriveSw => ({ os: 'none', drivers: { chipset: false, gpu: false, lan: false }, malware: false });

/** The drive the PC boots from (first usable storage slot), or null. */
export function bootDriveOf(m: MachineState, parts: Parts): PartInstance | null {
  for (const s of slotsFor(m, parts)) {
    const uid = m.mounts[s.id];
    const inst = uid ? parts[uid] : undefined;
    if (inst && getPart(inst.defId).category === 'storage') return inst;
  }
  return null;
}

/** Instances without `sw` are treated as healthy (old saves, plain test parts). */
export const swOf = (inst: PartInstance): DriveSw => inst.sw ?? okSw();

export function installOs(inst: PartInstance): void {
  inst.sw = { os: 'ok', drivers: { chipset: false, gpu: false, lan: false }, malware: false };
}

export function installDriver(inst: PartInstance, id: DriverId): void {
  const sw = swOf(inst);
  sw.drivers[id] = true;
  inst.sw = sw;
}

export function cleanMalware(inst: PartInstance): void {
  const sw = swOf(inst);
  sw.malware = false;
  inst.sw = sw;
}

export function cleanUpDisk(inst: PartInstance): void {
  inst.sw = { ...swOf(inst), full: false };
}

/** Programs take ages to open: the drive is full or worn out. */
export function sluggish(m: MachineState, parts: Parts): boolean {
  const d = bootDriveOf(m, parts);
  return !!d && (d.fault === 'drive-worn' || !!swOf(d).full);
}

/** Plain-language list of software problems (empty = healthy). Used by the final check and the tests. */
export function softwareIssues(m: MachineState, parts: Parts): string[] {
  const d = bootDriveOf(m, parts);
  if (!d) return [];
  const sw = swOf(d);
  const out: string[] = [];
  if (d.fault === 'drive-worn') out.push('The drive is worn out');
  if (sw.full) out.push('The drive is full');
  if (sw.os === 'none') out.push('No operating system installed');
  if (sw.os === 'corrupt') out.push('Operating system is corrupted');
  if (sw.os === 'ok') {
    for (const k of Object.keys(sw.drivers) as DriverId[]) if (!sw.drivers[k]) out.push(`${DRIVER_LABEL[k]} missing`);
    if (sw.malware) out.push('Malware found');
  }
  return out;
}

export const softwareHealthy = (m: MachineState, parts: Parts): boolean => softwareIssues(m, parts).length === 0;

export interface Device {
  name: string;
  driver: DriverId | null;
  ok: boolean;
}

export function devices(m: MachineState, parts: Parts): Device[] {
  const d = bootDriveOf(m, parts);
  const sw = d ? swOf(d) : okSw();
  const gpu = mountedDef(m, parts, 'pcie-0') as GpuDef | null;
  const out: Device[] = [{ name: 'Motherboard chipset', driver: 'chipset', ok: sw.drivers.chipset }, { name: 'Ethernet controller', driver: 'lan', ok: sw.drivers.lan }];
  out.push({ name: gpu ? gpu.name : 'Integrated graphics', driver: 'gpu', ok: sw.drivers.gpu });
  return out;
}

/** Drivers can come from the driver-pack stick, or from the internet when the network works. */
export function driverSource(rig: Rig, m: MachineState, parts: Parts, id: DriverId): 'usb' | 'internet' | null {
  if (rig.usb === 'drivers') return 'usb';
  const d = bootDriveOf(m, parts);
  const sw = d ? swOf(d) : okSw();
  if (rig.lan && id !== 'lan' && sw.drivers.lan) return 'internet';
  return null;
}

export interface NetStatus {
  link: boolean;
  ip: string | null;
  text: string;
}

export function network(rig: Rig, m: MachineState, parts: Parts): NetStatus {
  if (!rig.lan) return { link: false, ip: null, text: 'Network cable unplugged.' };
  const d = bootDriveOf(m, parts);
  const sw = d ? swOf(d) : okSw();
  if (!sw.drivers.lan) return { link: true, ip: null, text: 'Cable detected, but there is no network driver, so no address was assigned.' };
  return { link: true, ip: '192.168.1.42', text: 'Connected. Gateway 192.168.1.1, ping 12 ms, download 94 Mbit/s.' };
}

export function smart(inst: PartInstance): { health: number; text: string } {
  if (inst.fault === 'ssd-dead') return { health: 0, text: 'FAILED: the drive reports unrecoverable errors.' };
  if (inst.fault === 'drive-worn') return { health: 4, text: 'Critical: worn out, many files need several tries. Replace it.' };
  const health = Math.max(1, Math.round(inst.condition * 100));
  return { health, text: health > 70 ? 'Healthy' : health > 30 ? 'Worn: back up your data' : 'Critical: replace soon' };
}

/** What the memory tester finds. */
export function ramTest(m: MachineState, parts: Parts): { ok: boolean; text: string } {
  const bad = Object.entries(m.mounts).filter(([s, uid]) => s.startsWith('dimm') && parts[uid]?.fault === 'ram-bad').map(([s]) => s);
  if (bad.length) return { ok: false, text: `Errors found in the module in slot ${bad[0]}. Replace it.` };
  const loose = Object.keys(m.mounts).some((s) => s.startsWith('dimm') && (m.quality[s] ?? 1) < 0.5);
  if (loose) return { ok: false, text: 'Random errors. A module may not be seated properly.' };
  return { ok: true, text: 'Pass 1/1: 0 errors.' };
}

export interface BenchScore {
  cpu: number;
  gpu: number;
  ram: number;
  disk: number;
  total: number;
  notes: string[];
}

const BASE_MTS = { DDR4: 2133, DDR5: 4800 } as Record<string, number>;

/** Benchmark scores derived from the parts, thermals, BIOS settings and drivers. */
export function benchmark(m: MachineState, parts: Parts, res: BootResult): BenchScore {
  const notes: string[] = [];
  const d = bootDriveOf(m, parts);
  const sw = d ? swOf(d) : okSw();
  const cpu = mountedDef(m, parts, 'cpu') as CpuDef | null;
  const gpu = mountedDef(m, parts, 'pcie-0') as GpuDef | null;
  const dimms = Object.entries(m.mounts).filter(([s]) => s.startsWith('dimm')).map(([, u]) => getPart(parts[u]!.defId) as RamDef);
  const drv = d ? (getPart(d.defId) as StorageDef) : null;
  let cpuS = cpu ? Math.round(cpu.cores * cpu.boostGhz * 260) : 0;
  const throttled = res.cpuTempC >= 90;
  if (throttled) {
    cpuS = Math.round(cpuS * 0.7);
    notes.push('The CPU was too hot and slowed itself down.');
  }
  if (sw.malware) {
    cpuS = Math.round(cpuS * 0.6);
    notes.push('Malware is eating CPU time.');
  }
  let gpuS = gpu ? Math.round(gpu.tdp * 38 + gpu.vramGb * 120) : cpu?.igpu ? 900 : 0;
  if (!sw.drivers.gpu) {
    gpuS = Math.round(gpuS * 0.12);
    notes.push('No graphics driver: the card runs in basic mode.');
  }
  let ramS = 0;
  if (dimms.length) {
    const rated = dimms[0]!.mts;
    const speed = m.bios?.xmp ? rated : Math.min(rated, BASE_MTS[dimms[0]!.type] ?? rated);
    ramS = Math.round(dimms.reduce((a, r) => a + r.gb, 0) * 40 + speed * (dimms.length >= 2 ? 0.9 : 0.55));
    if (!m.bios?.xmp && speed < rated) notes.push(`Memory runs at ${speed} MT/s instead of ${rated}. Enable XMP/EXPO in the BIOS.`);
    if (dimms.length === 1) notes.push('Only one memory stick: single channel.');
  }
  let diskS = drv ? (drv.kind === 'm2-nvme' ? 3200 : drv.kind === 'ssd25' || drv.kind === 'm2-sata' ? 900 : 180) : 0;
  if (sluggish(m, parts)) {
    diskS = Math.round(diskS * 0.08);
    notes.push('The drive is extremely slow. Have a look at the Disk app.');
  }
  const total = Math.round(cpuS * 0.4 + gpuS * 0.35 + ramS * 0.15 + diskS * 0.1);
  return { cpu: cpuS, gpu: gpuS, ram: ramS, disk: diskS, total, notes };
}
