import { BOARD_LAYOUTS, standoffId } from '../../data/boardLayouts';
import { FAULTS, type FaultId } from '../../data/faults';
import { getPart } from '../../data/parts';
import { simulateBoot, type Rig } from '../boot/boot';
import type { Rng } from '../core/rng';
import { fastenersFor, slotsFor, type Parts } from '../machine/layout';
import { installCase, mountPart, newMachine, setFastener } from '../machine/machine';
import { autoCable, plug, unplug } from '../machine/ports';
import { setTied } from '../machine/tidy';
import { bootDriveOf, okSw, softwareHealthy } from '../software/software';
import type { MachineState } from '../machine/types';
import type { CaseDef, CoolerDef, CpuDef, MotherboardDef, PartInstance } from '../parts/types';
import { randomPc } from './randomPc';

export interface Template {
  id: string;
  label: string;
  tier: number;
  caseId: string;
  mobo: string;
  cpu: string;
  cooler: string;
  ram: string[];
  gpu: string;
  psu: string;
  storage: { slot: string; id: string };
  /** Case fan model, mounted in the first front and rear position the case offers. */
  fan: string;
  /** Fan positions; default: first front and rear mount. */
  fans?: string[];
}

/** Fixed reference PCs (tests, forced jobs). Normal customers bring a random one, see randomPc.ts. */
export const TEMPLATES: Template[] = [
  { id: 'office', label: 'Office tower', tier: 1, caseId: 'case-coolermaster-q300l', mobo: 'mb-asus-prime-b450m-a', cpu: 'cpu-amd-ryzen-5-3600', cooler: 'cooler-amd-wraith-stealth', ram: ['ram-corsair-vengeance-lpx-8-3200'], gpu: 'gpu-asus-phoenix-gtx-1650', psu: 'psu-corsair-cv450', storage: { slot: 'bay25-0', id: 'sto-crucial-mx500-500' }, fan: 'fan-arctic-p12' },
  { id: 'gamer', label: 'Gaming PC', tier: 2, caseId: 'case-nzxt-h510', mobo: 'mb-gigabyte-b550-aorus-elite', cpu: 'cpu-amd-ryzen-5-5600', cooler: 'cooler-coolermaster-hyper-212', ram: ['ram-kingston-fury-beast-16-3200', 'ram-kingston-fury-beast-16-3200'], gpu: 'gpu-asus-dual-rtx-3060', psu: 'psu-corsair-rm750x', storage: { slot: 'm2-0', id: 'sto-samsung-970-evo-plus-1tb' }, fan: 'fan-coolermaster-sickleflow-120' },
  { id: 'intel', label: 'Intel gaming PC', tier: 3, caseId: 'case-corsair-4000d-airflow', mobo: 'mb-msi-pro-z690-a-wifi', cpu: 'cpu-intel-core-i5-12600k', cooler: 'cooler-coolermaster-hyper-212', ram: ['ram-corsair-vengeance-ddr5-16-5600', 'ram-corsair-vengeance-ddr5-16-5600'], gpu: 'gpu-sapphire-pulse-rx-7800-xt', psu: 'psu-corsair-rm750x', storage: { slot: 'm2-0', id: 'sto-wd-blue-sn570-500' }, fan: 'fan-corsair-ll120' },
];

/** One price, negotiated with the customer. (Old saves stored diagnosis + labor + parts; quoteTotal still reads those.) */
export interface Quote {
  price: number;
}

export type JobState = 'offered' | 'diagnosing' | 'quoted' | 'repairing' | 'waiting-pickup' | 'done' | 'declined';

export type Trait = 'normal' | 'patient' | 'impatient' | 'cheap' | 'generous';
export const TRAIT_LABEL: Record<Trait, string> = { normal: '', patient: 'Patient customer', impatient: 'Impatient: wants it back fast', cheap: 'Tight on money', generous: 'Generous customer' };

export interface Job {
  id: string;
  customer: { name: string; color: number };
  trait: Trait;
  /** A regular who has been here before. */
  returning: boolean;
  tier: number;
  template: string;
  /** Short description of the PC (missing in old saves). */
  pc?: string;
  symptom: string;
  faults: FaultId[];
  fair: number;
  budget: number;
  state: JobState;
  /** A hint charge was used on this job: keep showing the knowledge base. */
  hinted?: boolean;
  /** Price offers made so far and the customer's last counter-offer (negotiation). */
  rounds?: number;
  counter?: number;
  lastReply?: string;
  quote: Quote | null;
  startedAt: number;
  /** Game minute when the customer comes back (set by "notify"). */
  returnAt: number | null;
  rating: number | null;
  payout: number | null;
  /** Part uids that belong to the customer (removed from the bench when the job ends). */
  uids: string[];
}

export const DIAGNOSIS_FEE = 25;
const NAMES = ['Mia', 'Ben', 'Sofia', 'Luca', 'Hannah', 'Omar', 'Elena', 'Noah', 'Priya', 'Jonas', 'Clara', 'Tom'];

const GOOD_RIG = (hasGpu: boolean): Rig => ({ keyboard: true, mouse: true, lan: true, usb: 'none', ac: true, psuSwitch: true, monitorCable: 'hdmi', monitorPort: hasGpu ? 'gpu' : 'mobo', monitorSource: 'hdmi' });

/** Build a healthy customer PC from a template (everything screwed in and cabled). */
export function buildCustomerPc(tpl: Template, nextUid: () => string, parts: Record<string, PartInstance>): MachineState {
  const m = newMachine();
  const mk = (defId: string): string => {
    const uid = nextUid();
    parts[uid] = { uid, defId, condition: 1, dust: 0.1, serial: `C${uid.replace(/\D/g, '')}`, origin: 'customer' };
    return uid;
  };
  installCase(m, mk(tpl.caseId), parts);
  // whoever built this PC put the standoffs where the board needs them
  for (const id of Object.keys(m.tight)) if (id.startsWith('so-')) delete m.tight[id];
  for (const p of BOARD_LAYOUTS[(getPart(tpl.mobo) as MotherboardDef).formFactor].holes) m.tight[standoffId(p)] = true;
  const put = (slot: string, defId: string): void => {
    const r = mountPart(m, parts, slot, mk(defId));
    if (r.level === 'blocked') throw new Error(`Template ${tpl.id}: ${defId} -> ${slot}: ${r.messages[0]?.text}`);
  };
  put('psu', tpl.psu);
  put('mobo', tpl.mobo);
  put('cpu', tpl.cpu);
  put('cooler', tpl.cooler);
  tpl.ram.forEach((r, i) => put(`dimm-${i}`, r));
  put('pcie-0', tpl.gpu);
  put(tpl.storage.slot, tpl.storage.id);
  const mounts: readonly string[] = (getPart(tpl.caseId) as CaseDef).fanMounts;
  for (const pos of tpl.fans ?? ['front-0', 'rear-0']) if (mounts.includes(pos)) put(`fan-${pos}`, tpl.fan);
  parts[m.mounts[tpl.storage.slot]!]!.sw = okSw();
  if (m.paste === null) m.paste = 0.9;
  for (const f of fastenersFor(m, parts)) if (f.type !== 'standoff' && (!f.requires || m.mounts[f.requires])) setFastener(m, f.id, true);
  autoCable(m, parts);
  for (const src of Object.keys(m.cables)) setTied(m, src, true); // customers' PCs are neat until you mess with them
  return m;
}

const slotOf = (m: MachineState, parts: Parts, pred: (inst: PartInstance) => boolean): string | undefined => Object.entries(m.mounts).find(([, uid]) => pred(parts[uid]!))?.[0];

/** Some faults only make sense on some builds (e.g. a graphics power cable needs a card that has one). */
export function faultApplies(id: FaultId, tpl: Template): boolean {
  if (id === 'pcie-missing') return (getPart(tpl.gpu) as { power?: string[] }).power?.length !== 0;
  // a much oversized cooler shrugs these off, and then the PC would never switch off like the customer says
  const spare = (getPart(tpl.cooler) as CoolerDef).tdpRating / (getPart(tpl.cpu) as CpuDef).tdp;
  if (id === 'dust' || id === 'paste-dried') return spare <= 2.3;
  if (id === 'fan-dead' || id === 'cpu-fan-unplugged') return spare <= 2.8;
  if (id === 'sata-data-missing') return tpl.storage.slot.startsWith('bay');
  return true;
}

/** Faults that sit on the same thing: only one of each group per PC, two would overwrite or hide each other. */
const FAULT_GROUPS: FaultId[][] = [
  ['psu-dead', 'psu-weak'],
  ['cpu-pins', 'vrm-burnt', 'bulging-caps', 'cmos-battery'],
  ['ram-bad', 'ram-loose', 'xmp-unstable'],
  ['ssd-dead', 'os-corrupt', 'drivers-missing', 'malware'],
  ['fan-dead', 'cpu-fan-unplugged', 'dust', 'paste-dried'],
  ['gpu-short', 'pcie-missing'],
];
export const faultsClash = (a: FaultId, b: FaultId): boolean => a === b || FAULT_GROUPS.some((g) => g.includes(a) && g.includes(b));

/** Inject a fault into a healthy machine. */
export function applyFault(id: FaultId, m: MachineState, parts: Record<string, PartInstance>): void {
  const at = (slot: string): PartInstance => parts[m.mounts[slot]!]!;
  switch (id) {
    case 'psu-dead':
    case 'psu-weak': at('psu').fault = id; break;
    case 'gpu-short': at('pcie-0').fault = id; break;
    case 'ram-bad': at('dimm-0').fault = id; break;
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
    case 'gpu-short': replace('pcie-0'); break;
    case 'ram-bad': replace(slotOf(m, parts, (p) => p.fault === 'ram-bad')!); break;
    case 'ssd-dead': replace(slotOf(m, parts, (p) => p.fault === 'ssd-dead')!); break;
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

/** Does the machine pass the final check (boots, survives a stress test, stays cool)? */
export function isRepaired(m: MachineState, parts: Parts): boolean {
  const hasGpu = !!m.mounts['pcie-0'];
  const r = simulateBoot({ m, parts, rig: GOOD_RIG(hasGpu), faults: [], pressed: true, stress: true });
  return r.screen === 'os' && !r.shutdown && r.cpuTempC < 95 && r.warnings.length === 0 && softwareHealthy(m, parts);
}

export interface GeneratedJob {
  job: Job;
  machine: MachineState;
  parts: Record<string, PartInstance>;
}

export function generateJob(rng: Rng, tier: number, nextUid: () => string, now: number, jobNo: number, force?: { template?: string; faults?: FaultId[]; regulars?: string[]; avoidCase?: string }): GeneratedJob {
  const tpl = force?.template ? TEMPLATES.find((t) => t.id === force.template)! : randomPc(rng, tier, force?.avoidCase);
  const parts: Record<string, PartInstance> = {};
  const m = buildCustomerPc(tpl, nextUid, parts);
  const faults: FaultId[] = [];
  if (force?.faults) faults.push(...force.faults);
  else {
    const extra = tier >= 3 ? 0.5 : tier >= 2 ? 0.25 : 0;
    const n = rng.chance(extra) ? 2 : 1;
    const eligible = Object.values(FAULTS).filter((f) => f.minTier <= tier && faultApplies(f.id, tpl));
    while (faults.length < n) {
      const total = eligible.reduce((a, f) => a + f.weight, 0);
      let r = rng.next() * total;
      const pick = eligible.find((f) => (r -= f.weight) <= 0) ?? eligible[0]!;
      if (!faults.some((f) => faultsClash(f, pick.id))) faults.push(pick.id);
    }
  }
  let fair = DIAGNOSIS_FEE;
  for (const id of faults) {
    const def = FAULTS[id];
    fair += def.labor;
    if (def.replaces) {
      const slot = def.replaces === 'psu' ? 'psu' : def.replaces === 'gpu' ? 'pcie-0' : def.replaces === 'ram' ? 'dimm-0' : def.replaces === 'mobo' ? 'mobo' : def.replaces === 'cooler' ? 'cooler' : slotsFor(m, parts).find((s) => m.mounts[s.id] && (s.kind === 'm2' || s.kind.startsWith('bay')))?.id;
      if (slot && m.mounts[slot]) fair += Math.round(getPart(parts[m.mounts[slot]!]!.defId).price * 1.1);
    }
  }
  for (const id of faults) applyFault(id, m, parts);
  const r = rng.next();
  const trait: Trait = r < 0.45 ? 'normal' : r < 0.6 ? 'patient' : r < 0.75 ? 'impatient' : r < 0.87 ? 'cheap' : 'generous';
  const returning = !!force?.regulars?.length && rng.chance(0.3);
  const budgetMul = (trait === 'cheap' ? 0.8 : trait === 'generous' ? 1.15 : 1) * (returning ? 1.1 : 1);
  // the customer mentions every problem, so a second one is never a nasty surprise
  const symptom = faults.map((id) => rng.pick(FAULTS[id].symptoms)).join(' Oh, and before that: ');
  const job: Job = {
    id: `job-${jobNo}`,
    trait,
    returning,
    customer: { name: returning ? rng.pick(force!.regulars!) : rng.pick(NAMES), color: rng.pick([0xd35400, 0x2980b9, 0x27ae60, 0x8e44ad, 0xc0392b, 0x16a085]) },
    tier,
    template: tpl.id,
    pc: tpl.label,
    symptom,
    faults,
    fair,
    budget: Math.round(fair * (1.1 + rng.next() * 0.6) * budgetMul),
    state: 'offered',
    quote: null,
    startedAt: now,
    returnAt: null,
    rating: null,
    payout: null,
    uids: Object.keys(parts),
  };
  return { job, machine: m, parts };
}

export function quoteTotal(q: Quote): number {
  const legacy = q as Quote & { diagnosis?: number; labor?: number; parts?: number };
  return legacy.price ?? (legacy.diagnosis ?? 0) + (legacy.labor ?? 0) + (legacy.parts ?? 0);
}

/** How many offers a customer listens to before walking out. */
export const MAX_ROUNDS = 3;
/** Share of the way from "fair" to "budget" that a customer pays in the first round (they give in more every round). */
const OPENING: Record<Trait, number> = { normal: 0.35, patient: 0.4, impatient: 0.55, cheap: 0.1, generous: 0.65 };

/** The most this customer pays in negotiation round `round` (0 = first offer). */
export function willingToPay(job: Job, round: number): number {
  const open = OPENING[job.trait ?? 'normal'];
  const share = Math.min(1, open + ((1 - open) * round) / (MAX_ROUNDS - 1));
  return Math.round(job.fair + (job.budget - job.fair) * share);
}

export interface Reply {
  accept: boolean;
  /** The customer gave up and leaves. */
  leave: boolean;
  /** What the customer would pay right now (when not accepting). */
  counter: number | null;
  text: string;
}

/** The customer's answer to the player's price. `round` = offers made before this one. */
export function evaluateQuote(job: Job, q: Quote, round = job.rounds ?? 0): Reply {
  const price = quoteTotal(q);
  const will = willingToPay(job, round);
  if (price <= will) return { accept: true, leave: false, counter: null, text: price <= job.fair * 0.9 ? 'That is cheap, deal! Thank you!' : 'Okay, that sounds fair. Deal, please go ahead.' };
  if (round >= MAX_ROUNDS - 1) return { accept: false, leave: true, counter: null, text: 'No, that is too expensive for me. I will take it somewhere else. Bye.' };
  const counter = Math.min(job.budget, will); // what they pay right now; next round they stretch a bit further
  return { accept: false, leave: false, counter, text: price > job.budget ? `That is way more than I can spend. I could do $${counter}.` : `Hmm, that is a bit much. How about $${counter}?` };
}

export interface Settlement {
  pay: number;
  tip: number;
  rating: number;
  xp: number;
  text: string;
}

/** Payment when the customer picks the PC up. `hours` = game hours since drop-off. */
export function settle(job: Job, repaired: boolean, hours: number, tidy = 100): Settlement {
  if (!repaired) return { pay: job.quote ? Math.min(DIAGNOSIS_FEE, quoteTotal(job.quote)) : DIAGNOSIS_FEE, tip: 0, rating: 2, xp: 10, text: 'It is still not working! I will only pay for the diagnosis.' };
  const total = job.quote ? quoteTotal(job.quote) : job.fair;
  const ratio = total / job.fair;
  let rating = ratio <= 1.15 ? 5 : ratio <= 1.35 ? 4 : 3;
  const limit = job.trait === 'impatient' ? 16 : job.trait === 'patient' ? 48 : 30;
  if (hours > limit) rating = Math.max(1, rating - 1);
  const messy = tidy < 40;
  if (messy) rating = Math.max(1, rating - 1);
  const neat = tidy >= 80;
  const tip = job.trait === 'cheap' ? 0 : rating === 5 ? Math.round(total * (job.trait === 'generous' ? 0.2 : 0.1)) : 0;
  const text = messy ? 'It works, but you left the cables in a mess inside.' : rating >= 4 ? (neat ? 'Perfect, and so tidy inside. Thank you!' : 'Perfect, thank you so much!') : rating === 3 ? 'It works again, but it was pricey.' : 'It works, but that took too long.';
  return { pay: total, tip, rating, xp: Math.round(40 * job.tier * (rating / 5)) + 20 + (neat ? 10 : 0), text };
}

export const level = (xp: number): number => Math.floor(Math.sqrt(xp / 100)) + 1;
