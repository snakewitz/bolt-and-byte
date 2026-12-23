/** What each fault does to a PC, how it is repaired, and which faults may come together. Texts live in data/faults.ts. */
import type { FaultId } from '../../data/faults';
import { getPart } from '../../data/parts';
import type { Parts } from '../machine/layout';
import { autoCable, plug, unplug } from '../machine/ports';
import { setTied, snagged } from '../machine/tidy';
import type { MachineState } from '../machine/types';
import type { CaseDef, CoolerDef, CpuDef, GpuDef, PartInstance } from '../parts/types';
import { bootDriveOf, okSw } from '../software/software';
import type { Template } from './jobs';

const slotOf = (m: MachineState, parts: Parts, pred: (inst: PartInstance) => boolean): string | undefined => Object.entries(m.mounts).find(([, uid]) => pred(parts[uid]!))?.[0];

/** Case fans this PC really gets. */
const caseFans = (tpl: Template): string[] => (tpl.fans ?? ['front-0', 'rear-0']).filter((p) => ((getPart(tpl.caseId) as CaseDef).fanMounts as readonly string[]).includes(p));
/** How many coffee stains have to be wiped away. */
export const COFFEE_STAINS = 5;
/** The cable that hangs into the rear fan. */
const SNAG = 'psu:eps8-0';

/** Some faults only make sense on some builds (e.g. a graphics power cable needs a card that has one). */
export function faultApplies(id: FaultId, tpl: Template): boolean {
  if (id === 'pcie-missing') return (getPart(tpl.gpu) as { power?: string[] }).power?.length !== 0;
  // a much oversized cooler shrugs these off, and then the PC would never switch off like the customer says
  const spare = (getPart(tpl.cooler) as CoolerDef).tdpRating / (getPart(tpl.cpu) as CpuDef).tdp;
  if (id === 'dust' || id === 'paste-dried') return spare <= 2.3;
  if (id === 'fan-dead' || id === 'cpu-fan-unplugged') return spare <= 2.8;
  if (id === 'fan-rattle') return caseFans(tpl).length > 0;
  if (id === 'cable-in-fan') return caseFans(tpl).includes('rear-0');
  if (id === 'sata-data-missing') return tpl.storage.slot.startsWith('bay');
  return true;
}

/** Faults that sit on the same thing: only one of each group per PC, two would overwrite or hide each other. */
const FAULT_GROUPS: FaultId[][] = [
  ['psu-dead', 'psu-weak'],
  ['cpu-pins', 'vrm-burnt', 'bulging-caps', 'cmos-battery', 'coffee'],
  ['ram-bad', 'ram-loose', 'xmp-unstable'],
  ['ssd-dead', 'os-corrupt', 'drivers-missing', 'malware', 'disk-full', 'drive-worn', 'sata-data-missing'],
  ['fan-dead', 'cpu-fan-unplugged', 'dust', 'paste-dried'],
  ['gpu-short', 'pcie-missing', 'gpu-artifacts', 'gpu-loose'],
  ['cable-in-fan', 'fan-rattle', 'eps-missing'],
];
export const faultsClash = (a: FaultId, b: FaultId): boolean => a === b || FAULT_GROUPS.some((g) => g.includes(a) && g.includes(b));

/** Inject a fault into a healthy machine. */
export function applyFault(id: FaultId, m: MachineState, parts: Record<string, PartInstance>): void {
  const at = (slot: string): PartInstance => parts[m.mounts[slot]!]!;
  switch (id) {
    case 'psu-dead':
    case 'psu-weak': at('psu').fault = id; break;
    case 'gpu-artifacts':
    case 'gpu-short': at('pcie-0').fault = id; break;
    case 'gpu-loose': m.quality['pcie-0'] = 0.3; break;
    case 'fan-rattle': at(Object.keys(m.mounts).find((s) => s.startsWith('fan-'))!).fault = id; break;
    case 'cable-in-fan':
      m.snag = SNAG;
      setTied(m, SNAG, false);
      break;
    case 'coffee':
      at('mobo').fault = id;
      at('mobo').stains = COFFEE_STAINS;
      break;
    case 'disk-full': bootDriveOf(m, parts)!.sw = { ...okSw(), full: true }; break;
    case 'ram-bad': at('dimm-0').fault = id; break;
    case 'drive-worn':
    case 'ssd-dead': {
      const s = slotOf(m, parts, (p) => getPart(p.defId).category === 'storage');
      if (s) parts[m.mounts[s]!]!.fault = id;
      break;
    }
    case 'ram-loose':
      for (const s of Object.keys(m.mounts)) if (s.startsWith('dimm')) m.quality[s] = 0.3;
      break;
    case 'eps-missing': unplug(m, 'psu:eps8-0'); break;
    case 'cpu-fan-unplugged': unplug(m, 'cooler:fan'); break;
    case 'atx24-missing': unplug(m, 'psu:atx24'); break;
    case 'sata-data-missing':
      for (const k of Object.keys(m.cables)) if (k.startsWith('drv:') && k.endsWith(':data')) unplug(m, k);
      break;
    case 'pcie-missing':
      for (const k of Object.keys(m.cables)) if (k.startsWith('psu:pcie') || k.startsWith('psu:hpwr')) unplug(m, k);
      break;
    case 'paste-dried': m.paste = 0.05; break;
    case 'dust': at('cooler').dust = 0.95; break;
    case 'fp-misplugged': m.damage['fp'] = 'misplugged'; break;
    case 'os-corrupt': bootDriveOf(m, parts)!.sw = { ...okSw(), os: 'corrupt' }; break;
    case 'drivers-missing': bootDriveOf(m, parts)!.sw = { ...okSw(), drivers: { chipset: false, gpu: false, lan: false } }; break;
    case 'malware': bootDriveOf(m, parts)!.sw = { ...okSw(), malware: true }; break;
    case 'cpu-pins':
    case 'vrm-burnt':
    case 'bulging-caps':
    case 'cmos-battery': at('mobo').fault = id; break;
    case 'fan-dead': at('cooler').fault = id; break;
    case 'xmp-unstable':
      for (const s of Object.keys(m.mounts)) if (s.startsWith('dimm')) parts[m.mounts[s]!]!.fault = id;
      m.bios = { xmp: true };
      break;
  }
}

/** Wipe one coffee stain away. The board is healthy again when the last one is gone. False = nothing left to wipe. */
export function wipeStain(board: PartInstance): boolean {
  if (board.fault !== 'coffee') return false;
  board.stains = (board.stains ?? 1) - 1;
  if (board.stains <= 0) {
    board.fault = undefined;
    board.stains = undefined;
  }
  return true;
}

/** Is this fault still in the PC? (Hints skip what the player has already fixed.) */
export function faultPresent(id: FaultId, m: MachineState, parts: Parts): boolean {
  // a part that is swapped for a test part still counts
  const mounted = Object.entries(m.mounts).map(([slot, uid]) => [slot, parts[m.testing?.[slot] ?? uid]] as const);
  const sw = mounted.map(([, p]) => p).find((p) => p && getPart(p.defId).category === 'storage')?.sw;
  const loose = (side: string): boolean => !Object.keys(m.cables).some((k) => k.startsWith(side));
  switch (id) {
    case 'ram-loose': return mounted.some(([s]) => s.startsWith('dimm') && (m.quality[s] ?? 1) < 0.5);
    case 'gpu-loose': return (m.quality['pcie-0'] ?? 1) < 0.5;
    case 'eps-missing': return !Object.values(m.cables).includes('mb:eps8');
    case 'atx24-missing': return !Object.values(m.cables).includes('mb:atx24');
    case 'cpu-fan-unplugged': return !m.cables['cooler:fan'];
    case 'sata-data-missing': return !Object.keys(m.cables).some((k) => k.startsWith('drv:') && k.endsWith(':data'));
    case 'pcie-missing': return loose('psu:pcie') && loose('psu:hpwr') && mounted.some(([s, p]) => s === 'pcie-0' && !!p && (getPart(p.defId) as GpuDef).power.length > 0);
    case 'fp-misplugged': return !!m.damage['fp'];
    case 'paste-dried': return (m.paste ?? 0) < 0.3;
    case 'dust': return mounted.some(([s, p]) => s === 'cooler' && (p?.dust ?? 0) > 0.5);
    case 'cable-in-fan': return snagged(m);
    case 'xmp-unstable': return !!m.bios?.xmp && mounted.some(([, p]) => p?.fault === id);
    case 'os-corrupt': return sw?.os === 'corrupt';
    case 'drivers-missing': return !!sw && Object.values(sw.drivers).includes(false);
    case 'malware': return !!sw?.malware;
    case 'disk-full': return !!sw?.full;
    default: return mounted.some(([, p]) => p?.fault === id);
  }
}

/** The canonical repair for a fault (what a player does by hand). Used by tests and as a reference. */
export function repairFault(id: FaultId, m: MachineState, parts: Record<string, PartInstance>, nextUid: () => string): void {
  const replace = (slot: string): void => {
    const old = parts[m.mounts[slot]!]!;
    const uid = nextUid();
    parts[uid] = { ...old, uid, fault: undefined, condition: 1, dust: 0, origin: 'new' };
    m.mounts[slot] = uid;
  };
  switch (id) {
    case 'psu-dead':
    case 'psu-weak': replace('psu'); break;
    case 'gpu-artifacts':
    case 'gpu-short': replace('pcie-0'); break;
    case 'gpu-loose': m.quality['pcie-0'] = 1; break;
    case 'fan-rattle': replace(slotOf(m, parts, (p) => p.fault === 'fan-rattle')!); break;
    case 'cable-in-fan': setTied(m, SNAG, true); break;
    case 'coffee': while (wipeStain(parts[m.mounts['mobo']!]!)); break;
    case 'ram-bad': replace(slotOf(m, parts, (p) => p.fault === 'ram-bad')!); break;
    case 'drive-worn':
    case 'ssd-dead': replace(slotOf(m, parts, (p) => p.fault === id)!); break;
    case 'ram-loose':
      for (const s of Object.keys(m.mounts)) if (s.startsWith('dimm')) m.quality[s] = 1;
      break;
    case 'eps-missing':
    case 'cpu-fan-unplugged':
    case 'atx24-missing':
    case 'sata-data-missing':
    case 'pcie-missing': autoCable(m, parts); break;
    case 'paste-dried': m.paste = 0.9; break;
    case 'cpu-pins':
    case 'vrm-burnt':
    case 'bulging-caps': replace('mobo'); break;
    case 'fan-dead': replace('cooler'); break;
    case 'cmos-battery': parts[m.mounts['mobo']!]!.fault = undefined; break;
    case 'xmp-unstable':
      m.bios = { xmp: false };
      for (const s of Object.keys(m.mounts)) if (s.startsWith('dimm')) parts[m.mounts[s]!]!.fault = undefined;
      break;
    case 'disk-full':
    case 'os-corrupt':
    case 'drivers-missing':
    case 'malware': bootDriveOf(m, parts)!.sw = okSw(); break;
    case 'dust': parts[m.mounts['cooler']!]!.dust = 0; break;
    case 'fp-misplugged':
      unplug(m, 'case:fp');
      plug(m, 'case:fp', 'mb:fp');
      break;
  }
}
