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

export const maxFf = (c: CaseDef): FormFactor => (c.formFactors.includes('atx') ? 'atx' : c.formFactors.includes('matx') ? 'matx' : 'itx');

/** Where the power supply sits (floor of the case, against the rear wall). */
export function psuBay(c: CaseDef): { pos: Vec3t; size: Vec3t } {
  const [, h, d] = c.size;
  const size: Vec3t = c.psuFormFactor === 'sfx' ? [0.125, 0.063, 0.13] : [0.15, 0.086, 0.18];
  return { size, pos: [0, -h / 2 + WALL + size[1] / 2, -d / 2 + WALL + size[2] / 2] };
}

/** A rubber-lipped opening in the motherboard tray (center z / y, size along z / y). Cables pass through it to the back. */
export interface TrayHole { z: number; y: number; w: number; h: number; side: boolean }

/** Cable openings of the tray: next to the board, above and below it, and one in front of the power supply. */
export function trayHoles(c: CaseDef): TrayHole[] {
  const [w, h, d] = c.size;
  const L = BOARD_LAYOUTS[maxFf(c)];
  const yAt = (v: number): number => h / 2 - c.topGapMm / 1000 - v / 1000;
  const zAt = (u: number): number => -d / 2 + WALL + u / 1000;
  const bay = psuBay(c);
  const psuTop = bay.pos[1] + bay.size[1] / 2;
  const out: TrayHole[] = [];
  const zc = zAt(L.u) + 0.02;
  if (zc + 0.016 < d / 2 - 0.0195) {
    for (const v of [62, 142, 222]) {
      if (v + 40 > L.v + 10 || yAt(v) - 0.036 < -h / 2 + 0.03) continue;
      out.push({ z: zc, y: yAt(v), w: 0.022, h: 0.062, side: true });
    }
  }
  if (c.topGapMm >= 30) for (const u of [55, 170]) out.push({ z: zAt(u), y: yAt(-15), w: 0.05, h: 0.013, side: false });
  const yb = yAt(L.v + 12);
  if (yb - 0.012 > psuTop) for (const u of [60, 150]) out.push({ z: zAt(u), y: yb, w: 0.05, h: 0.013, side: false });
  if (w / 2 - WALL > bay.size[0] / 2 + 0.008) out.push({ z: bay.pos[2] + bay.size[2] / 2, y: -h / 2 + WALL + 0.042, w: 0.03, h: 0.056, side: false });
  return out;
}

/** Screw offsets from the center of a power supply's rear plate (`w` = visible plate width). */
export function psuScrewAt(w: number, h: number): [number, number] {
  return [Math.min(w > 0.13 ? 0.058 : 0.0545, w / 2 - 0.006), (0.03 * h) / 0.086];
}

/** All boards share one grid of expansion slots, like real ones: the first slot sits here (mm below the board's top edge). */
const SLOT_V = 154.68;
const SLOT_PITCH = 20.32;

/** Centers of the two rear covers that the graphics card's bracket replaces. The upper one is level with the card's outputs. */
export function cardSlots(c: CaseDef, ff: FormFactor): [number, number] {
  const { ys } = rearSlots(c);
  const k = Math.min(Math.round((BOARD_LAYOUTS[ff].pcie.v - SLOT_V) / SLOT_PITCH), Math.max(0, ys.length - 1));
  return [ys[k]!, ys[k]! - SLOT_PITCH / 1000];
}

/** Expansion slots of the rear wall: center height of each cover (top first), the covers' x range and the screw tab at their open end. */
export function rearSlots(c: CaseDef): { ys: number[]; x0: number; x1: number; screwX: number } {
  const psu = psuBay(c);
  const floor = psu.pos[1] + psu.size[1] / 2 + 0.006;
  const ys: number[] = [];
  for (let k = 0; k < 8; k++) {
    const y = c.size[1] / 2 - c.topGapMm / 1000 - (SLOT_V + k * SLOT_PITCH) / 1000 - 0.0062;
    if (k === 0 || y - 0.0089 > floor) ys.push(y);
  }
  const plane = boardPlaneX(c);
  const screwX = Math.max(plane - 0.126, -c.size[0] / 2 + 0.008);
  return { ys, x0: screwX + 0.007, x1: plane - 0.012, screwX };
}

/** x of the drive cage's front flange (towards the open side) and half its depth along z. */
export function cageFront(c: CaseDef): number {
  return Math.max(-0.0815, -c.size[0] / 2 + 0.016);
}
export const CAGE_EAR_Z = 0.081;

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
  const slots: SlotDef[] = [
    { id: 'psu', kind: 'psu', parent: 'case', accepts: ['psu'], label: `PSU bay (${c.psuFormFactor.toUpperCase()})`, ...psuBay(c), orient: 'native' },
  ];
  // Motherboard tray (largest supported board defines the pick box)
  const L = BOARD_LAYOUTS[maxFf(c)];
  slots.push({ id: 'mobo', kind: 'mobo', parent: 'case', accepts: ['motherboard'], label: 'Motherboard tray', pos: boardCenter(c, maxFf(c)), size: [0.03, L.v / 1000, L.u / 1000], orient: 'board' });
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

/** Is this standoff underneath the installed motherboard (out of sight and reach)? */
export function standoffCovered(m: MachineState, parts: Parts, id: string): boolean {
  const mb = moboOf(m, parts);
  if (!mb) return false;
  const BL = BOARD_LAYOUTS[mb.formFactor];
  const [, u, v] = id.split('-').map(Number);
  return u! < BL.u && v! < BL.v;
}

/** All fasteners that exist right now. */
export function fastenersFor(m: MachineState, parts: Parts): FastenerDef[] {
  const c = caseOf(m, parts);
  if (!c) return [];
  const [w, h, d] = c.size;
  const out: FastenerDef[] = [];
  for (const { id, pt } of standoffSpots(c)) out.push({ id, type: 'standoff', tool: 'hex', requires: null, pos: boardToCase(c, 'atx', pt, 0.0), axis: [-1, 0, 0], label: 'Motherboard standoff' });
  const rearTab = -d / 2 - 0.0012; // the side panel's screw tabs lie on the rear wall
  out.push({ id: 'thumb-0', type: 'thumb', tool: 'hand', requires: null, pos: [-w / 2 + 0.016, h / 2 - 0.018, rearTab], axis: [0, 0, -1], label: 'Side panel thumbscrew' });
  out.push({ id: 'thumb-1', type: 'thumb', tool: 'hand', requires: null, pos: [-w / 2 + 0.016, -h / 2 + 0.2 * h, rearTab], axis: [0, 0, -1], label: 'Side panel thumbscrew' });
  const mb = moboOf(m, parts);
  if (mb) {
    const BL = BOARD_LAYOUTS[mb.formFactor];
    BL.holes.forEach((p, i) => out.push({ id: `mb-${i}`, type: 'mobo', tool: 'ph2', requires: 'mobo', pos: boardToCase(c, mb.formFactor, p, 0.0002), axis: [-1, 0, 0], label: 'Motherboard screw' }));
    BL.m2.slice(0, mb.m2Slots).forEach((p, i) => out.push({ id: `m2s-${i}`, type: 'm2', tool: 'ph1', requires: `m2-${i}`, pos: boardToCase(c, mb.formFactor, { u: p.u + BL.m2Len / 2 + 3, v: p.v }, 0.004), axis: [-1, 0, 0], label: 'M.2 screw' }));
    const ys = cardSlots(c, mb.formFactor);
    for (const k of [0, 1]) out.push({ id: `gpus-${k}`, type: 'bracket', tool: 'ph2', requires: 'pcie-0', pos: [rearSlots(c).screwX, ys[k]!, -d / 2 - 0.002], axis: [0, 0, -1], label: 'Expansion bracket screw' });
  }
  const psu = slotsFor(m, parts).find((s) => s.id === 'psu');
  if (psu) {
    const [px, py] = psu.pos;
    const rear = -d / 2 - 0.003; // outer face of the PSU plate on the case's rear wall
    const [dx, dy] = psuScrewAt(Math.min(psu.size[0], w - 0.004), psu.size[1]);
    for (const [i, [sx, sy]] of ([[-1, 1], [1, 1], [-1, -1], [1, -1]] as const).entries()) {
      out.push({ id: `psus-${i}`, type: 'psu', tool: 'ph2', requires: 'psu', pos: [px + sx * dx, py + sy * dy, rear], axis: [0, 0, -1], label: 'PSU screw' });
    }
  }
  for (const s of slotsFor(m, parts)) {
    if (s.kind === 'bay35' || s.kind === 'bay25') {
      // through the ears of the drive tray into the cage flange, facing the open side
      for (const k of [0, 1]) out.push({ id: `drv-${s.id}-${k}`, type: 'drive', tool: 'ph2', requires: s.id, pos: [cageFront(c) - 0.0024, s.pos[1], s.pos[2] + (k ? 1 : -1) * CAGE_EAR_Z], axis: [-1, 0, 0], label: 'Drive screw' });
    }
    if (s.kind === 'fan') {
      for (const k of [0, 1]) {
        const o = (k ? 1 : -1) * 0.0525;
        const [x, y, z] = s.pos;
        // top and rear fans are screwed on from outside, front fans from inside, both on the open side of the case (their outside is behind the front panel)
        const at: Pick<FastenerDef, 'pos' | 'axis'> = s.orient === 'fanTop' ? { pos: [x + o, h / 2, z + o], axis: [0, 1, 0] } : s.id.includes('front') ? { pos: [x - 0.0525, y + o, z - 0.0125], axis: [0, 0, -1] } : { pos: [x - 0.0525, y + o, -d / 2], axis: [0, 0, -1] };
        out.push({ id: `fans-${s.id}-${k}`, type: 'fan', tool: 'ph2', requires: s.id, ...at, label: 'Fan screw' });
      }
    }
  }
  return out;
}
