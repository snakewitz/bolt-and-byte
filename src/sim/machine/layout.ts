import { BOARD_LAYOUTS, standoffId, type Pt } from '../../data/boardLayouts';
import { getPart } from '../../data/parts';
import type { CaseDef, FormFactor, MotherboardDef, PartInstance } from '../parts/types';
import type { FastenerDef, MachineState, SlotDef, Vec3t } from './types';

const WALL = 0.012;
const STANDOFF = 0.006;
const PCB = 0.0016;

export type Parts = Readonly<Record<string, PartInstance>>;

export function caseOf(m: MachineState, parts: Parts): CaseDef | null {
  if (!m.caseUid) return null;
  const p = parts[m.caseUid];
  return p ? (getPart(p.defId) as CaseDef) : null;
}

export function mountedDef(m: MachineState, parts: Parts, slotId: string) {
  const uid = m.mounts[slotId];
  const p = uid ? parts[uid] : undefined;
  return p ? getPart(p.defId) : null;
}

export function moboOf(m: MachineState, parts: Parts): MotherboardDef | null {
  const d = mountedDef(m, parts, 'mobo');
  return d && d.category === 'motherboard' ? d : null;
}

/** x position of the motherboard plane (the PCB's component side) in case-local meters. */
export function boardPlaneX(c: CaseDef): number {
  return c.size[0] / 2 - WALL - STANDOFF - PCB;
}

/** Board (u,v) in mm -> case-local meters on the board plane (offsetX moves outward, towards the open side). */
export function boardToCase(c: CaseDef, ff: FormFactor, p: Pt, offsetX = 0): Vec3t {
  const [w, h, d] = c.size;
  void w;
  const z = -d / 2 + WALL + p.u / 1000;
  const y = h / 2 - c.topGapMm / 1000 - p.v / 1000;
  void ff;
  return [boardPlaneX(c) - offsetX, y, z];
}

export function boardCenter(c: CaseDef, ff: FormFactor): Vec3t {
  const L = BOARD_LAYOUTS[ff];
  return boardToCase(c, ff, { u: L.u / 2, v: L.v / 2 });
}

const FAN_Y_FRONT = (c: CaseDef, i: number): number => c.size[1] / 2 - 0.115 - i * 0.125;

function fanSlot(c: CaseDef, id: string): SlotDef {
  const [w, h, d] = c.size;
  const where = id.split('-')[0];
  const i = Number(id.split('-')[1]);
  const rearY = boardToCase(c, 'atx', { u: 0, v: 75 })[1];
  if (where === 'front') return { id: `fan-${id}`, kind: 'fan', parent: 'case', accepts: ['fan'], label: 'Front fan mount', pos: [0, FAN_Y_FRONT(c, i), d / 2 - 0.03], size: [0.125, 0.125, 0.03], orient: 'native' };
  if (where === 'rear') return { id: `fan-${id}`, kind: 'fan', parent: 'case', accepts: ['fan'], label: 'Rear fan mount', pos: [0, rearY, -d / 2 + 0.03], size: [0.125, 0.125, 0.03], orient: 'native' };
  void w;
  return { id: `fan-${id}`, kind: 'fan', parent: 'case', accepts: ['fan'], label: 'Top fan mount', pos: [0, h / 2 - 0.03, -d / 2 + 0.09 + i * 0.125], size: [0.125, 0.03, 0.125], orient: 'fanTop' };
}

/** All slots that exist right now (depends on the installed case, board and CPU). */
export function slotsFor(m: MachineState, parts: Parts): SlotDef[] {
  const c = caseOf(m, parts);
  if (!c) {
    return [{ id: 'case', kind: 'case', parent: 'bench', accepts: ['case'], label: 'Workbench build spot', pos: [0, 0.14, 0], size: [0.24, 0.3, 0.46], orient: 'native' }];
  }
  const [, h, d] = c.size;
  const psuSfx = c.psuFormFactor === 'sfx';
  const psuSize: Vec3t = psuSfx ? [0.125, 0.063, 0.13] : [0.15, 0.086, 0.18];
  const slots: SlotDef[] = [
    { id: 'psu', kind: 'psu', parent: 'case', accepts: ['psu'], label: `PSU bay (${c.psuFormFactor.toUpperCase()})`, pos: [0, -h / 2 + WALL + psuSize[1] / 2, -d / 2 + WALL + psuSize[2] / 2], size: psuSize, orient: 'native' },
  ];
  // Motherboard tray (largest supported board defines the pick box)
  const maxFf: FormFactor = c.formFactors.includes('atx') ? 'atx' : c.formFactors.includes('matx') ? 'matx' : 'itx';
  const L = BOARD_LAYOUTS[maxFf];
  slots.push({ id: 'mobo', kind: 'mobo', parent: 'case', accepts: ['motherboard'], label: 'Motherboard tray', pos: boardCenter(c, maxFf), size: [0.03, L.v / 1000, L.u / 1000], orient: 'board' });
  for (const f of c.fanMounts) slots.push(fanSlot(c, f));
  for (let i = 0; i < c.bays35; i++) slots.push({ id: `bay35-${i}`, kind: 'bay35', parent: 'case', accepts: ['storage'], label: '3.5" drive bay', pos: [-0.02, -h / 2 + 0.05 + i * 0.04, d / 2 - 0.14], size: [0.11, 0.03, 0.15], orient: 'native' });
  for (let i = 0; i < c.bays25; i++) slots.push({ id: `bay25-${i}`, kind: 'bay25', parent: 'case', accepts: ['storage'], label: '2.5" drive bay', pos: [0.02, -h / 2 + 0.05 + (c.bays35 + i) * 0.035, d / 2 - 0.14], size: [0.075, 0.012, 0.105], orient: 'native' });

  const mb = moboOf(m, parts);
  if (mb) {
    const ff = mb.formFactor;
    const BL = BOARD_LAYOUTS[ff];
    const at = (p: Pt, off: number): Vec3t => boardToCase(c, ff, p, off);
    slots.push({ id: 'cpu', kind: 'cpu', parent: 'mobo', accepts: ['cpu'], label: `CPU socket (${mb.socket})`, pos: at(BL.cpu, 0.004), size: [0.012, 0.05, 0.05], orient: 'board' });
    BL.dimms.slice(0, mb.dimmSlots).forEach((p, i) => slots.push({ id: `dimm-${i}`, kind: 'dimm', parent: 'mobo', accepts: ['ram'], label: `DIMM slot ${i + 1}`, pos: at(p, 0.02), size: [0.04, BL.dimmLen / 1000, 0.009], orient: 'ram' }));
    slots.push({ id: 'pcie-0', kind: 'pcie', parent: 'mobo', accepts: ['gpu'], label: 'PCIe x16 slot', pos: at({ u: BL.pcie.u + 44, v: BL.pcie.v }, 0.05), size: [0.1, 0.045, 0.3], orient: 'gpu' });
    BL.m2.slice(0, mb.m2Slots).forEach((p, i) => slots.push({ id: `m2-${i}`, kind: 'm2', parent: 'mobo', accepts: ['storage'], label: `M.2 slot ${i + 1}`, pos: at(p, 0.003), size: [0.008, 0.024, 0.082], orient: 'board' }));
    if (m.mounts['cpu']) slots.push({ id: 'cooler', kind: 'cooler', parent: 'cpu', accepts: ['cooler'], label: 'CPU cooler', pos: at(BL.cpu, 0.04), size: [0.12, 0.1, 0.1], orient: 'board' });
  }
  return slots;
}

export function slotById(m: MachineState, parts: Parts, id: string): SlotDef | undefined {
  return slotsFor(m, parts).find((s) => s.id === id);
}

/** Holes of the installed board in case coordinates, as standoff spots. */
export function standoffSpots(c: CaseDef): { id: string; pt: Pt }[] {
  const seen = new Map<string, Pt>();
  for (const ff of c.formFactors) for (const p of BOARD_LAYOUTS[ff].holes) seen.set(standoffId(p), p);
  return [...seen].map(([id, pt]) => ({ id, pt }));
}

/** Standoffs a fresh case ships with. */
export function defaultTight(c: CaseDef): Record<string, true> {
  const t: Record<string, true> = {};
  for (const p of BOARD_LAYOUTS[c.standoffs].holes) t[standoffId(p)] = true;
  return t;
}

/** All fasteners that exist right now. */
export function fastenersFor(m: MachineState, parts: Parts): FastenerDef[] {
  const c = caseOf(m, parts);
  if (!c) return [];
  const [w, h, d] = c.size;
  const out: FastenerDef[] = [];
  for (const { id, pt } of standoffSpots(c)) out.push({ id, type: 'standoff', tool: 'hex', requires: null, pos: boardToCase(c, 'atx', pt, 0.0), axis: [-1, 0, 0], label: 'Motherboard standoff' });
  out.push({ id: 'thumb-0', type: 'thumb', tool: 'hand', requires: null, pos: [-w / 2 + 0.014, h / 2 - 0.016, -d / 2 - 0.006], axis: [0, 0, -1], label: 'Side panel thumbscrew' });
  out.push({ id: 'thumb-1', type: 'thumb', tool: 'hand', requires: null, pos: [-w / 2 + 0.02, -h / 2 + 0.2 * h, -d / 2], axis: [0, 0, -1], label: 'Side panel thumbscrew' });
  const mb = moboOf(m, parts);
  if (mb) {
    const BL = BOARD_LAYOUTS[mb.formFactor];
    BL.holes.forEach((p, i) => out.push({ id: `mb-${i}`, type: 'mobo', tool: 'ph2', requires: 'mobo', pos: boardToCase(c, mb.formFactor, p, 0.001), axis: [-1, 0, 0], label: 'Motherboard screw' }));
    BL.m2.slice(0, mb.m2Slots).forEach((p, i) => out.push({ id: `m2s-${i}`, type: 'm2', tool: 'ph1', requires: `m2-${i}`, pos: boardToCase(c, mb.formFactor, { u: p.u + BL.m2Len / 2 + 3, v: p.v }, 0.004), axis: [-1, 0, 0], label: 'M.2 screw' }));
    const slotY = boardToCase(c, mb.formFactor, BL.pcie)[1];
    for (const k of [0, 1]) out.push({ id: `gpus-${k}`, type: 'bracket', tool: 'ph2', requires: 'pcie-0', pos: [boardPlaneX(c) - 0.012, slotY + 0.012 - k * 0.03, -d / 2 - 0.003], axis: [0, 0, -1], label: 'Expansion bracket screw' });
  }
  const psu = slotsFor(m, parts).find((s) => s.id === 'psu');
  if (psu) {
    const [px, py] = psu.pos;
    const rear = -d / 2 - 0.003; // outer face of the PSU plate on the case's rear wall
    for (const [i, [dx, dy]] of ([[-0.058, 0.03], [0.058, 0.03], [-0.058, -0.03], [0.058, -0.03]] as const).entries()) {
      out.push({ id: `psus-${i}`, type: 'psu', tool: 'ph2', requires: 'psu', pos: [px + dx * (psu.size[0] / 0.15), py + dy * (psu.size[1] / 0.086), rear], axis: [0, 0, -1], label: 'PSU screw' });
    }
  }
  for (const s of slotsFor(m, parts)) {
    if (s.kind === 'bay35' || s.kind === 'bay25') {
      for (const k of [0, 1]) out.push({ id: `drv-${s.id}-${k}`, type: 'drive', tool: 'ph2', requires: s.id, pos: [s.pos[0] + (k ? 1 : -1) * (s.size[0] / 2 - 0.006), s.pos[1] + s.size[1] / 2 + 0.002, s.pos[2] + s.size[2] / 2 - 0.012], axis: [0, 1, 0], label: 'Drive screw' });
    }
    if (s.kind === 'fan') {
      for (const k of [0, 1]) {
        const o = (k ? 1 : -1) * 0.052;
        const top = s.orient === 'fanTop';
        out.push({ id: `fans-${s.id}-${k}`, type: 'fan', tool: 'ph2', requires: s.id, pos: top ? [s.pos[0] + o, s.pos[1] + 0.014, s.pos[2] + o] : [s.pos[0] + o, s.pos[1] + o, s.pos[2] + (s.id.includes('front') ? 0.014 : -0.014)], axis: top ? [0, 1, 0] : [0, 0, s.id.includes('front') ? 1 : -1], label: 'Fan screw' });
      }
    }
  }
  return out;
}
