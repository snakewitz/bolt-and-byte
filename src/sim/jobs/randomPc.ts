import { PART_CATALOG } from '../../data/parts';
import type { Rng } from '../core/rng';
import { unfitReason, type PcRef } from '../machine/fits';
import type { CaseDef, Category, PartDef } from '../parts/types';
import type { Template } from './jobs';

type Of<C extends Category> = Extract<PartDef, { category: C }>;

/** Cheapest and best part class a customer of this level brings in. */
const RANGE: Record<number, [number, number]> = { 1: [1, 2], 2: [1, 3], 3: [2, 4] };

/** ITX boards are left out: their sockets are drawn too close together to work on comfortably (see docs/STATUS.md). */
const usable = (d: PartDef): boolean => !(d.category === 'motherboard' && d.formFactor === 'itx') && !(d.category === 'fan' && d.mm !== 120);

/** A random customer PC: any mix of catalog parts that really works together. `avoidCase` keeps two PCs in a row from looking alike. */
export function randomPc(rng: Rng, tier: number, avoidCase?: string): Template {
  const t = Math.max(1, Math.min(3, tier));
  const [lo, best] = RANGE[t]!;
  const hi = t === 3 && rng.chance(0.15) ? 5 : best; // now and then somebody brings a dream machine
  const pc: PcRef = {};
  const pick = <C extends Category>(cat: C, extra: (d: Of<C>) => boolean = () => true, anyClass = false): Of<C> => {
    const fit = PART_CATALOG.filter((d): d is Of<C> => d.category === cat && usable(d) && unfitReason(d, pc) === null && extra(d as Of<C>));
    const inRange = fit.filter((d) => anyClass || d.tier >= lo && d.tier <= hi);
    return rng.pick(inRange.length ? inRange : fit);
  };
  const motherboard = (pc.motherboard = pick('motherboard'));
  const cpu = (pc.cpu = pick('cpu'));
  const gpu = (pc.gpu = pick('gpu'));
  const psu = (pc.psu = pick('psu', (p) => p.formFactor === 'atx'));
  const ram = pick('ram');
  // looks matter more than price here: every case and fan may show up at every level
  const box: CaseDef = (pc.case = pick('case', (c) => c.id !== avoidCase, true));
  const cooler = (pc.cooler = pick('cooler', (k) => k.kind !== 'aio' || gpu.lengthMm <= box.maxGpuMm - 30)); // a radiator needs room behind the front
  const storage = pick('storage');
  const fan = pick('fan', undefined, true);
  // the boards have two case fan sockets
  const spots = ['front-0', 'front-1', 'rear-0', 'top-0'].filter((p) => (box.fanMounts as readonly string[]).includes(p) && !(cooler.kind === 'aio' && p.startsWith('front')));
  const fans = spots.includes('front-0') && spots.includes('rear-0') && rng.chance(0.6) ? ['front-0', 'rear-0'] : [rng.pick(spots.filter((p) => p !== 'front-1'))];
  return {
    id: 'random',
    label: `${box.name}, ${gpu.chip}`,
    tier: t,
    caseId: box.id,
    mobo: motherboard.id,
    cpu: cpu.id,
    cooler: cooler.id,
    ram: Array.from({ length: rng.chance(t === 1 ? 0.4 : 0.8) ? 2 : 1 }, () => ram.id),
    gpu: gpu.id,
    psu: psu.id,
    storage: { slot: storage.kind === 'hdd35' ? 'bay35-0' : storage.kind === 'ssd25' ? 'bay25-0' : 'm2-0', id: storage.id },
    fan: fan.id,
    fans,
  };
}
