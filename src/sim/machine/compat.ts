import { BOARD_LAYOUTS, standoffId } from '../../data/boardLayouts';
import type { CaseDef, CoolerDef, CpuDef, GpuDef, MotherboardDef, PartDef, PsuDef, RamDef, StorageDef } from '../parts/types';
import { caseOf, mountedDef, moboOf, type Parts } from './layout';
import type { CompatMessage, CompatResult, Level, MachineState, SlotDef } from './types';

const RANK: Record<Level, number> = { ok: 0, issue: 1, blocked: 2 };

function result(messages: CompatMessage[]): CompatResult {
  let level: Level = 'ok';
  for (const m of messages) if (RANK[m.level] > RANK[level]) level = m.level;
  return { level, messages };
}
const blocked = (text: string): CompatMessage => ({ level: 'blocked', text });
const issue = (text: string): CompatMessage => ({ level: 'issue', text });

/** Can `part` be mounted into `slot` of this machine? Returns ok / works-with-issue / blocked with reasons. */
export function checkMount(m: MachineState, parts: Parts, slot: SlotDef, part: PartDef): CompatResult {
  if (!slot.accepts.includes(part.category)) return result([blocked(`A ${part.category} doesn't go into: ${slot.label}`)]);
  if (m.mounts[slot.id]) return result([blocked('That slot is already occupied')]);
  const msgs: CompatMessage[] = [];
  const c = caseOf(m, parts);
  const mb = moboOf(m, parts);

  switch (slot.kind) {
    case 'case':
      break;
    case 'mobo': {
      const b = part as MotherboardDef;
      if (!c) break;
      if (!c.formFactors.includes(b.formFactor)) msgs.push(blocked(`${b.formFactor.toUpperCase()} board doesn't fit: this case takes ${c.formFactors.map((f) => f.toUpperCase()).join('/')}`));
      else msgs.push(...standoffMessages(m, c, b));
      break;
    }
    case 'psu': {
      const p = part as PsuDef;
      if (!c) break;
      if (p.formFactor !== c.psuFormFactor) msgs.push(blocked(p.formFactor === 'sfx' ? "An SFX PSU doesn't fit the ATX PSU bay (no adapter bracket)" : "An ATX PSU is too big for this SFX-only case"));
      else if (p.lengthMm > c.maxPsuMm) msgs.push(blocked(`PSU is ${p.lengthMm} mm long, this case fits ${c.maxPsuMm} mm`));
      break;
    }
    case 'cpu': {
      const cpu = part as CpuDef;
      if (!mb) break;
      if (cpu.socket !== mb.socket) msgs.push(blocked(`Socket mismatch: CPU is ${cpu.socket}, board is ${mb.socket}`));
      else if (cpu.biosGen > mb.biosGen) msgs.push(issue('Board BIOS is too old for this CPU: it will not start until the BIOS is updated'));
      break;
    }
    case 'dimm': {
      const r = part as RamDef;
      if (!mb) break;
      if (r.type !== mb.ramType) msgs.push(blocked(`${r.type} memory doesn't fit a ${mb.ramType} board (different notch)`));
      else if (r.mts > mb.maxRamMts) msgs.push(issue(`Board supports up to ${mb.maxRamMts} MT/s: the RAM will run slower`));
      break;
    }
    case 'pcie': {
      const g = part as GpuDef;
      if (c && g.lengthMm > c.maxGpuMm) msgs.push(blocked(`Card is ${g.lengthMm} mm long, this case fits ${c.maxGpuMm} mm`));
      break;
    }
    case 'm2': {
      const s = part as StorageDef;
      if (s.kind !== 'm2-nvme' && s.kind !== 'm2-sata') msgs.push(blocked('Only M.2 drives fit an M.2 slot'));
      else if (s.kind === 'm2-sata' && slot.id !== 'm2-0') msgs.push(blocked('This M.2 slot only supports NVMe drives'));
      break;
    }
    case 'bay35': {
      const s = part as StorageDef;
      if (s.kind !== 'hdd35' && s.kind !== 'ssd25') msgs.push(blocked('Only 3.5" or 2.5" drives fit a drive bay'));
      break;
    }
    case 'bay25': {
      const s = part as StorageDef;
      if (s.kind === 'hdd35') msgs.push(blocked("A 3.5\" hard drive doesn't fit a 2.5\" bay"));
      else if (s.kind !== 'ssd25') msgs.push(blocked('Only 2.5" drives fit this bay'));
      break;
    }
    case 'cooler': {
      const cl = part as CoolerDef;
      const cpu = mountedDef(m, parts, 'cpu') as CpuDef | null;
      if (!mb || !cpu) break;
      if (!cl.sockets.includes(mb.socket)) msgs.push(blocked(`This cooler has no ${mb.socket} mounting kit`));
      else if (cl.kind === 'aio' && c && !c.radSupport.includes(cl.radiatorMm ?? 0)) msgs.push(blocked(`This case has no mount for a ${cl.radiatorMm} mm radiator`));
      else if (cl.kind === 'aio' && (m.mounts['fan-front-0'] || m.mounts['fan-front-1'])) msgs.push(blocked('Remove the front fans: the radiator needs both front mounts'));
      else if (cl.kind !== 'aio' && c && cl.heightMm > c.maxCoolerMm) msgs.push(blocked(`Cooler is ${cl.heightMm} mm tall, this case fits ${c.maxCoolerMm} mm (side panel won't close)`));
      else {
        if (cl.tdpRating < cpu.tdp) msgs.push(issue(`Cooler is rated for ${cl.tdpRating} W but this CPU is ${cpu.tdp} W: it will run hot`));
        if (cl.kind !== 'stock' && m.paste === null) msgs.push(issue('No thermal paste on the CPU yet: apply paste first or it will overheat'));
      }
      break;
    }
    case 'fan': {
      if (m.mounts['cooler'] && slot.id.startsWith('fan-front')) {
        const cl = mountedDef(m, parts, 'cooler') as CoolerDef | null;
        if (cl?.kind === 'aio') msgs.push(blocked('The AIO radiator occupies the front fan mounts'));
      }
      break;
    }
  }
  return result(msgs);
}

function standoffMessages(m: MachineState, c: CaseDef, b: MotherboardDef): CompatMessage[] {
  const holes = BOARD_LAYOUTS[b.formFactor].holes.map(standoffId);
  const missing = holes.filter((id) => !m.tight[id]).length;
  const holeSet = new Set(holes);
  const extra = Object.keys(m.tight).filter((id) => id.startsWith('so-') && !holeSet.has(id)).length;
  const msgs: CompatMessage[] = [];
  if (missing > 0) msgs.push(issue(`${missing} standoff${missing > 1 ? 's' : ''} missing under the board: it would flex and could crack`));
  if (extra > 0) msgs.push(issue(`${extra} extra standoff${extra > 1 ? 's' : ''} where the board has no hole: short-circuit risk. Remove ${extra > 1 ? 'them' : 'it'}`));
  void c;
  return msgs;
}
