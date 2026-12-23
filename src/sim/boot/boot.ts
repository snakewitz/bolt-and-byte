import { mountedDef, moboOf, slotsFor, type Parts } from '../machine/layout';
import type { MachineState } from '../machine/types';
import { getPart } from '../../data/parts';
import { airflowFactor } from '../machine/tidy';
import type { CoolerDef, CpuDef, GpuDef, PsuDef, StorageDef } from '../parts/types';

/** Things around the PC: wall socket, PSU switch, monitor cable/source. Saved with the game. */
export interface Rig {
  keyboard: boolean;
  mouse: boolean;
  lan: boolean;
  /** USB stick in the front port. */
  usb: 'none' | 'os' | 'drivers' | 'memtest';
  ac: boolean;
  psuSwitch: boolean;
  monitorCable: 'none' | 'hdmi';
  monitorPort: 'gpu' | 'mobo';
  monitorSource: 'hdmi';
  /** The monitor is plugged in and switched on (a dark monitor shows nothing, but the PC still boots). */
  monitorPower?: boolean;
}

export const RIG_DEFAULT: Rig = { keyboard: true, mouse: true, lan: false, usb: 'none', ac: false, psuSwitch: false, monitorCable: 'none', monitorPort: 'gpu', monitorSource: 'hdmi', monitorPower: false };

export type Screen = 'off' | 'no-signal' | 'wrong-input' | 'no-boot' | 'os' | 'installer' | 'memtest';

export interface BootInput {
  m: MachineState;
  parts: Parts;
  rig: Rig;
  /** Active fault ids (see data/faults). */
  faults: readonly string[];
  /** The player pressed the power button. */
  pressed: boolean;
  stress?: boolean;
  ambientC?: number;
}

export interface BootResult {
  /** The PSU's standby rail is alive (board standby LED). */
  standby: boolean;
  /** Rails are up (fans may spin). */
  powered: boolean;
  leds: { cpu: boolean; dram: boolean; vga: boolean; boot: boolean };
  qcode: string;
  beeps: ('S' | 'L')[];
  caseFans: boolean;
  cpuFan: boolean;
  screen: Screen;
  /** Why it switched itself off again (null = stays on). */
  shutdown: string | null;
  bootDrive: string | null;
  cpuTempC: number;
  powerW: number;
  log: string[];
  /** Problems POST reports on screen (e.g. CMOS checksum error). */
  warnings: string[];
  /** What you notice the moment you press the button (smell, smoke, click). */
  warning: string | null;
  /** The graphics card paints colorful stripes and blocks. */
  artifacts: boolean;
}

const blank = (): BootResult => ({ standby: false, powered: false, leds: { cpu: false, dram: false, vga: false, boot: false }, qcode: '--', beeps: [], caseFans: false, cpuFan: false, screen: 'off', shutdown: null, bootDrive: null, cpuTempC: 0, powerW: 0, log: [], warnings: [], warning: null, artifacts: false });

const plugged = (m: MachineState, src: string): string | undefined => m.cables[src];
const dstUsed = (m: MachineState, dst: string): boolean => Object.values(m.cables).includes(dst);

export function simulateBoot(inp: BootInput): BootResult {
  const { m, parts, rig } = inp;
  const partFaults = new Set<string>();
  for (const uid of Object.values(m.mounts)) {
    const inst = parts[uid];
    const fl = inst?.fault;
    if (fl === 'esd-damage' && inst) {
      const cat = getPart(inst.defId).category;
      const mapped = cat === 'ram' ? 'ram-bad' : cat === 'gpu' ? 'gpu-short' : cat === 'cpu' ? 'cpu-pins' : cat === 'motherboard' ? 'vrm-burnt' : null;
      if (mapped) partFaults.add(mapped);
    } else if (fl) partFaults.add(fl);
  }
  const f = (id: string): boolean => inp.faults.includes(id) || partFaults.has(id);
  const r = blank();
  const log = r.log;
  const psu = mountedDef(m, parts, 'psu') as PsuDef | null;
  const mb = moboOf(m, parts);
  if (!m.caseUid) {
    log.push('No case');
    return r;
  }
  if (!rig.ac) {
    log.push('The AC cord is not plugged into the wall');
    return r;
  }
  if (!psu) {
    log.push('No power supply installed');
    return r;
  }
  if (!rig.psuSwitch) {
    log.push('PSU switch is off');
    return r;
  }
  if (f('psu-dead')) {
    log.push('PSU is dead: no standby voltage, no fan');
    return r;
  }
  // PSU standby rail reaches the board through the 24-pin
  const atx = dstUsed(m, 'mb:atx24');
  r.standby = !!mb && atx;
  if (!mb) {
    log.push('No motherboard');
    return r;
  }
  if (!atx) {
    log.push('24-pin cable missing: no standby power on the board');
    return r;
  }
  if (!inp.pressed) return r;
  // front panel power button
  const fpOk = plugged(m, 'case:fp') === 'mb:fp' && !f('fp-misplugged') && !m.damage['fp'];
  if (!fpOk) {
    log.push('The power button is not wired to the board (front-panel header)');
    return r;
  }
  // PS_ON -> PSU rails
  if (f('vrm-burnt')) {
    r.warning = 'A thin wisp of smoke rises from the board and it smells burnt. Switch it off!';
    log.push('The board does not start (power stage damaged)');
    return r;
  }
  if (f('gpu-short') && mountedDef(m, parts, 'pcie-0')) {
    r.warning = 'A sharp click, then a burnt smell near the graphics card.';
    r.shutdown = 'PSU protection tripped immediately (short circuit somewhere)';
    log.push(r.shutdown);
    return r;
  }
  r.powered = true;
  r.artifacts = f('gpu-artifacts') && !!mountedDef(m, parts, 'pcie-0');
  const fanCables = Object.entries(m.cables).filter(([s]) => s.startsWith('fan:'));
  r.caseFans = fanCables.length > 0;
  r.cpuFan = plugged(m, 'cooler:fan') !== undefined && !f('cpu-fan-dead') && !f('fan-dead');
  if (f('cmos-battery')) r.warnings.push('CMOS checksum error: settings were reset (check the battery)');
  if (f('case-fan-dead')) r.caseFans = false;
  if (f('coffee')) {
    r.shutdown = 'Something sticky on the board makes the PC switch off again';
    log.push(r.shutdown);
    return r;
  }
  // CPU stage
  const cpu = mountedDef(m, parts, 'cpu') as CpuDef | null;
  const epsOk = dstUsed(m, 'mb:eps8');
  const biosOld = !!cpu && mb.biosGen < cpu.biosGen;
  if (!cpu || !epsOk || biosOld || f('cpu-pins')) {
    r.leds.cpu = true;
    r.qcode = '00';
    log.push(!cpu ? 'No CPU installed' : f('cpu-pins') ? 'CPU not detected: contact problem in the socket' : !epsOk ? 'No CPU power (EPS cable missing): CPU never initializes' : 'BIOS too old for this CPU: CPU not recognized');
    return r;
  }
  // thermals
  const cooler = mountedDef(m, parts, 'cooler') as CoolerDef | null;
  if (cooler && !r.cpuFan) r.warnings.push('CPU fan error: no signal from the CPU fan');
  const stress = !!inp.stress;
  const heat = cpu.tdp * (stress ? 1.3 : 0.35);
  let cooling = cooler ? cooler.tdpRating : 3;
  if (cooler && cooler.kind !== 'stock' && m.paste === null) cooling *= 0.25;
  else if (m.paste !== null) cooling *= 0.25 + 0.75 * m.paste;
  if (cooler && !r.cpuFan) cooling *= 0.25;
  if (f('paste-dried')) cooling *= 0.45;
  const coolerUid = m.mounts['cooler'];
  const dust = f('dust') ? 0.75 : Math.max(0, parts[coolerUid ?? '']?.dust ?? 0);
  cooling *= 1 - 0.75 * dust;
  cooling *= airflowFactor(m);
  r.cpuTempC = Math.round((inp.ambientC ?? 22) + 23 + 26 * (heat / cooling));
  // RAM stage
  const dimms = slotsFor(m, parts).filter((s) => s.kind === 'dimm' && m.mounts[s.id]);
  const ramBad = f('ram-bad') || dimms.every((s) => (m.quality[s.id] ?? 1) < 0.5);
  if (dimms.length === 0) {
    r.leds.dram = true;
    r.qcode = '55';
    r.beeps = ['L', 'L', 'L'];
    log.push('No RAM installed: memory training fails');
    return r;
  }
  if (ramBad || f('ram-unseated')) {
    r.leds.dram = true;
    r.qcode = '53';
    r.beeps = ['L', 'S', 'S', 'S'];
    log.push('RAM failed training (bad stick or not seated)');
    return r;
  }
  // graphics stage
  const gpu = mountedDef(m, parts, 'pcie-0') as GpuDef | null;
  const gpuPowerOk = !gpu || gpu.power.every((_, i) => dstUsed(m, `gpu:pwr-${i}`));
  if (gpu && ((m.quality['pcie-0'] ?? 1) < 0.5 || f('gpu-unseated'))) {
    r.leds.vga = true;
    r.qcode = '0d';
    r.beeps = ['L', 'S', 'S'];
    log.push('Graphics card not detected: it does not sit in its slot');
    return r;
  }
  if (gpu && !gpuPowerOk) {
    r.leds.vga = true;
    r.qcode = '0d';
    log.push('Graphics card has no PCIe power: it does not initialize');
    r.beeps = ['L', 'S', 'S'];
    return r;
  }
  if (!gpu && !cpu.igpu) {
    r.leds.vga = true;
    r.qcode = '0d';
    r.beeps = ['L', 'S', 'S'];
    log.push('No graphics card and this CPU has no integrated graphics');
    return r;
  }
  // storage detect
  const drives = slotsFor(m, parts).filter((s) => m.mounts[s.id] && (s.kind === 'm2' || s.kind === 'bay35' || s.kind === 'bay25'));
  const usable = drives.filter((s) => {
    if (f('ssd-dead') && parts[m.mounts[s.id] ?? '']?.fault === 'ssd-dead') return false;
    if (inp.faults.includes('ssd-dead')) return false;
    if (s.kind === 'm2') return true;
    return dstUsed(m, `drv:${s.id}:pwr`) && plugged(m, `drv:${s.id}:data`) !== undefined;
  });
  const first = usable[0];
  r.bootDrive = first ? (mountedDef(m, parts, first.id) as StorageDef).name : null;
  // power draw + protection
  r.powerW = Math.round(55 + cpu.tdp * (stress ? 1.4 : 0.45) + (gpu ? gpu.tdp * (stress ? 1 : 0.14) : 0) + drives.length * 6);
  if (r.cpuTempC >= 100) {
    r.shutdown = 'CPU overheated: thermal protection switched the PC off';
    log.push(r.shutdown);
    r.screen = 'off';
    return r;
  }
  if (stress && f('bulging-caps')) {
    r.shutdown = 'The board power delivery became unstable under load: the PC rebooted';
    log.push(r.shutdown);
    return r;
  }
  if (stress && m.bios?.xmp && f('xmp-unstable')) {
    r.shutdown = 'Blue screen: memory error (the memory profile is unstable)';
    log.push(r.shutdown);
    return r;
  }
  if (stress && (f('psu-weak') || r.powerW > psu.watts * 0.95)) {
    r.shutdown = 'Power supply could not hold its voltage under load: the PC switched off';
    log.push(r.shutdown);
    return r;
  }
  // display routing
  const signalFrom: 'gpu' | 'mobo' = gpu ? 'gpu' : 'mobo';
  if (rig.monitorCable === 'none' || rig.monitorPort !== signalFrom || f('bad-cable')) {
    r.screen = 'no-signal';
    log.push(rig.monitorCable === 'none' ? 'No monitor cable connected' : rig.monitorPort !== signalFrom ? `The monitor is plugged into the ${rig.monitorPort === 'mobo' ? 'motherboard' : 'graphics card'}, but the picture comes from the ${signalFrom === 'gpu' ? 'graphics card' : 'motherboard'}` : 'Bad monitor cable');
  } else if (rig.usb === 'os' || rig.usb === 'memtest') {
    r.screen = rig.usb === 'os' ? 'installer' : 'memtest';
    r.qcode = 'AA';
    r.beeps = ['S'];
    log.push(`Booting from the USB stick (${rig.usb === 'os' ? 'OS installer' : 'memory test'})`);
  } else if (!first) {
    r.screen = 'no-boot';
    r.leds.boot = true;
    r.qcode = 'A2';
    log.push('No bootable storage found');
  } else if (parts[m.mounts[first.id] ?? '']?.sw && parts[m.mounts[first.id]!]!.sw!.os !== 'ok') {
    r.screen = 'no-boot';
    r.leds.boot = true;
    r.qcode = 'B2';
    log.push(parts[m.mounts[first.id]!]!.sw!.os === 'corrupt' ? 'Operating system files are damaged (boot error)' : 'The drive has no operating system installed');
  } else {
    r.screen = 'os';
    r.qcode = 'AA';
    r.beeps = ['S'];
    log.push(`Booting from ${r.bootDrive}`);
  }
  if (r.screen === 'no-signal') {
    r.qcode = first ? 'AA' : 'A2';
    r.leds.boot = !first;
    if (first) r.beeps = ['S'];
  }
  return r;
}

