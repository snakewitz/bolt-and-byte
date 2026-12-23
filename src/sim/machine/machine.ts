import { BOARD_LAYOUTS, standoffId } from '../../data/boardLayouts';
import { getPart } from '../../data/parts';
import type { CoolerDef, CpuDef, GpuDef, PsuDef } from '../parts/types';
import { checkMount } from './compat';
import { pruneCables } from './ports';
import { caseOf, defaultTight, fastenersFor, mountedDef, slotsFor, type Parts } from './layout';
import type { CompatMessage, CompatResult, FastenerDef, MachineState } from './types';

export function newMachine(): MachineState {
  return { caseUid: null, mounts: {}, tight: {}, paste: null, quality: {}, damage: {}, cables: {} };
}

/** Install a case onto the bench (resets standoffs to the case's factory layout). */
export function installCase(m: MachineState, uid: string, parts: Parts): void {
  m.caseUid = uid;
  m.mounts = {};
  const c = caseOf(m, parts);
  m.tight = c ? defaultTight(c) : {};
  m.paste = null;
  m.quality = {};
  m.damage = {};
  m.cables = {};
}

export function canRemoveCase(m: MachineState): { ok: boolean; reason?: string } {
  if (Object.keys(m.mounts).length > 0) return { ok: false, reason: 'Take all parts out of the case first' };
  return { ok: true };
}

export function removeCase(m: MachineState): string | null {
  const uid = m.caseUid;
  m.caseUid = null;
  m.tight = {};
  m.paste = null;
  m.cables = {};
  return uid;
}

/** Mount a part. The caller must have run checkMount (blocked results are refused here too). */
export function mountPart(m: MachineState, parts: Parts, slotId: string, uid: string, quality = 1): CompatResult {
  const slot = slotsFor(m, parts).find((s) => s.id === slotId);
  const inst = parts[uid];
  if (!slot || !inst) return { level: 'blocked', messages: [{ level: 'blocked', text: 'No such slot' }] };
  const res = checkMount(m, parts, slot, getPart(inst.defId));
  if (res.level === 'blocked') return res;
  m.mounts[slotId] = uid;
  m.quality[slotId] = quality;
  // Stock coolers ship with pre-applied paste.
  if (slot.kind === 'cooler') {
    const cl = getPart(inst.defId) as CoolerDef;
    if (cl.kind === 'stock' && m.paste === null) m.paste = 0.8;
  }
  return res;
}

const CHILDREN: Record<string, (id: string) => boolean> = {
  mobo: (id) => id === 'cpu' || id === 'cooler' || id.startsWith('dimm-') || id.startsWith('pcie-') || id.startsWith('m2-'),
  cpu: (id) => id === 'cooler',
};

/** Fasteners belonging to a mounted slot's part. */
function fastenersOfSlot(m: MachineState, parts: Parts, slotId: string): FastenerDef[] {
  return fastenersFor(m, parts).filter((f) => f.requires === slotId);
}

/** Where to look for a screw that can't be seen from the open side. */
function screwPlace(f: FastenerDef): string {
  if (f.axis[1] > 0) return ' on top of the case';
  return f.type === 'psu' || f.type === 'bracket' || (f.type === 'fan' && f.requires?.includes('rear')) ? ' on the back of the case, T turns it' : '';
}

/** Screws that hold a part, including those of parts that have to come off before it. */
export function screwsHolding(m: MachineState, parts: Parts, slotId: string): string[] {
  const child = CHILDREN[slotId];
  return fastenersFor(m, parts).filter((f) => m.tight[f.id] && f.requires && m.mounts[f.requires] && (f.requires === slotId || child?.(f.requires))).map((f) => f.id);
}

export function canUnmount(m: MachineState, parts: Parts, slotId: string): { ok: boolean; reason?: string } {
  if (!m.mounts[slotId]) return { ok: false, reason: 'Nothing there' };
  const isChild = CHILDREN[slotId];
  if (isChild) {
    const blocking = Object.keys(m.mounts).find((id) => id !== slotId && isChild(id));
    if (blocking) return { ok: false, reason: slotId === 'mobo' ? 'Remove the parts on the motherboard first' : 'Remove the cooler first' };
  }
  const screws = fastenersOfSlot(m, parts, slotId).filter((f) => m.tight[f.id]);
  if (screws.length > 0) return { ok: false, reason: `Unscrew it first (${screws.length} screw${screws.length > 1 ? 's' : ''}${screwPlace(screws[0]!)})` };
  return { ok: true };
}

/** Removes the part from the slot and returns its uid. */
export function unmountPart(m: MachineState, parts: Parts, slotId: string): string | null {
  if (!canUnmount(m, parts, slotId).ok) return null;
  const uid = m.mounts[slotId] ?? null;
  delete m.mounts[slotId];
  delete m.quality[slotId];
  if (slotId === 'cpu') {
    m.paste = null;
    delete m.damage['cpu'];
  }
  pruneCables(m, parts);
  return uid;
}

export function canSetFastener(m: MachineState, parts: Parts, id: string, tight: boolean): { ok: boolean; reason?: string } {
  const f = fastenersFor(m, parts).find((x) => x.id === id);
  if (!f) return { ok: false, reason: 'No such screw' };
  if (f.requires && !m.mounts[f.requires]) return { ok: false, reason: 'Nothing to screw down' };
  if (tight && f.type === 'mobo') {
    const so = holeStandoff(m, parts, Number(id.split('-')[1]));
    if (so && !m.tight[so]) return { ok: false, reason: 'There is no standoff under this hole' };
  }
  if (!tight && f.type === 'standoff') {
    const screwed = Object.keys(m.tight).some((k) => k.startsWith('mb-') && holeStandoff(m, parts, Number(k.split('-')[1])) === id);
    if (screwed) return { ok: false, reason: 'A board screw is still in this standoff' };
  }
  return { ok: true };
}

/** Standoff id under mounting hole `hole` of the installed motherboard. */
function holeStandoff(m: MachineState, parts: Parts, hole: number): string | null {
  const mb = mountedDef(m, parts, 'mobo');
  if (!mb || mb.category !== 'motherboard') return null;
  const p = BOARD_LAYOUTS[mb.formFactor].holes[hole];
  return p ? standoffId(p) : null;
}

export function setFastener(m: MachineState, id: string, tight: boolean): void {
  if (tight) m.tight[id] = true;
  else delete m.tight[id];
}

/** Side panel can only come off when both thumbscrews are out. */
export function panelLocked(m: MachineState): boolean {
  return !!(m.tight['thumb-0'] || m.tight['thumb-1']);
}

export interface BuildReport {
  mounted: number;
  unsecured: number;
  issues: CompatMessage[];
}

/** System-level summary for the tablet: power budget, connectors, loose parts. */
export function buildReport(m: MachineState, parts: Parts): BuildReport {
  const issues: CompatMessage[] = [];
  const c = caseOf(m, parts);
  if (!c) return { mounted: 0, unsecured: 0, issues: [{ level: 'ok', text: 'No case on the bench yet.' }] };
  const psu = mountedDef(m, parts, 'psu') as PsuDef | null;
  const cpu = mountedDef(m, parts, 'cpu') as CpuDef | null;
  const gpu = mountedDef(m, parts, 'pcie-0') as GpuDef | null;
  const load = (cpu ? cpu.tdp * 1.25 : 0) + (gpu ? gpu.tdp : 0) + 60;
  if (psu && load > psu.watts * 0.9) issues.push({ level: 'issue', text: `Estimated load ${Math.round(load)} W is too close to the ${psu.watts} W PSU: expect random shutdowns under load` });
  if (psu && gpu) {
    const need8 = gpu.power.filter((p) => p === '8pin').length;
    const needHp = gpu.power.filter((p) => p === '12vhpwr').length;
    if (need8 > psu.connectors.pcie8) issues.push({ level: 'issue', text: `The GPU needs ${need8} PCIe 8-pin cable(s), this PSU has ${psu.connectors.pcie8}` });
    if (needHp > 0 && psu.connectors.hpwr12 === 0 && psu.connectors.pcie8 < 2) issues.push({ level: 'issue', text: 'The GPU needs a 12VHPWR cable (or an adapter with two 8-pin cables)' });
  }
  if (mountedDef(m, parts, 'mobo') && !psu) issues.push({ level: 'issue', text: 'No power supply installed yet' });
  const mountedSlots = Object.keys(m.mounts);
  const all = fastenersFor(m, parts);
  const unsecured = all.filter((f) => f.requires && m.mounts[f.requires] && !m.tight[f.id]).length;
  if (unsecured > 0) issues.push({ level: 'issue', text: `${unsecured} screw${unsecured > 1 ? 's' : ''} not tightened yet` });
  for (const [slot, flag] of Object.entries(m.damage)) issues.push({ level: 'issue', text: `${slot}: ${flag}` });
  if (cpu && m.mounts['cooler'] && m.paste !== null && m.paste < 0.5) issues.push({ level: 'issue', text: 'Thermal paste was applied badly: higher temperatures' });
  return { mounted: mountedSlots.length, unsecured, issues };
}
