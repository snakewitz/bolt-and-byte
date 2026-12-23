import { describe, expect, it } from 'vitest';
import { PART_CATALOG } from '../src/data/parts';
import { FAULTS, type FaultId } from '../src/data/faults';
import { Rng } from '../src/sim/core/rng';
import { applyFault, buildCustomerPc, faultApplies, generateJob, isRepaired, repairFault } from '../src/sim/jobs/jobs';
import { randomPc } from '../src/sim/jobs/randomPc';
import { pcRef, unfitReason } from '../src/sim/machine/fits';
import { checkMount } from '../src/sim/machine/compat';
import { slotsFor } from '../src/sim/machine/layout';
import { autoCable, pruneCables } from '../src/sim/machine/ports';
import { okSw } from '../src/sim/software/software';
import type { PartInstance } from '../src/sim/parts/types';

const counter = (): (() => string) => {
  let n = 0;
  return () => `t${++n}`;
};
const make = (seed: number) => {
  const tpl = randomPc(new Rng(seed), 1 + (seed % 3));
  const parts: Record<string, PartInstance> = {};
  const next = counter();
  return { tpl, parts, next, m: buildCustomerPc(tpl, next, parts) };
};
const SEEDS = Array.from({ length: 150 }, (_, i) => i + 1);

describe('random customer PCs', () => {
  it('always work, with every fault breakable and fixable', () => {
    for (const seed of SEEDS) {
      const { tpl, parts, m } = make(seed);
      expect(isRepaired(m, parts), JSON.stringify(tpl)).toBe(true);
      expect(m.cables['cooler:fan']).toBeDefined();
      expect(Object.keys(m.cables).filter((c) => c.startsWith('fan:')).length).toBe(tpl.fans!.length);
      for (const id of Object.keys(FAULTS) as FaultId[]) {
        if (!faultApplies(id, tpl)) continue;
        const pc = make(seed);
        applyFault(id, pc.m, pc.parts);
        expect(isRepaired(pc.m, pc.parts), `${id} breaks ${JSON.stringify(tpl)}`).toBe(false);
        repairFault(id, pc.m, pc.parts, pc.next);
        expect(isRepaired(pc.m, pc.parts), `${id} fixed ${JSON.stringify(tpl)}`).toBe(true);
      }
    }
  });

  it('are varied: hardly any PC comes twice', () => {
    for (const tier of [1, 2, 3]) {
      const rng = new Rng(tier);
      const pcs = Array.from({ length: 200 }, () => randomPc(rng, tier));
      expect(new Set(pcs.map((p) => JSON.stringify(p))).size).toBeGreaterThan(190);
      expect(new Set(pcs.map((p) => p.caseId)).size).toBeGreaterThanOrEqual(8);
      expect(new Set(pcs.map((p) => p.gpu)).size).toBeGreaterThanOrEqual(6);
    }
  });

  it('never bring the same case twice in a row', () => {
    const rng = new Rng(5);
    let last: string | undefined;
    for (let i = 0; i < 60; i++) {
      const g = generateJob(rng, 1 + (i % 3), counter(), 0, i, { avoidCase: last });
      const id = g.parts[g.machine.caseUid!]!.defId;
      expect(id).not.toBe(last);
      last = id;
    }
  });
});

describe('"fits this PC"', () => {
  it('every part shown as fitting can be mounted and leaves the PC working', () => {
    const slot = { psu: 'psu', cooler: 'cooler', ram: 'dimm-0', gpu: 'pcie-0', cpu: 'cpu', motherboard: 'mobo' } as const;
    for (const seed of SEEDS) {
      const base = make(seed);
      const uids = Object.keys(base.parts);
      const ref = pcRef(base.m, base.parts, uids)!;
      for (const d of PART_CATALOG) {
        if (d.category === 'case' || d.category === 'fan' || d.category === 'paste' || unfitReason(d, ref)) continue;
        const { m, parts, tpl } = make(seed);
        const what = `${d.id} in ${JSON.stringify(tpl)}`;
        const sid = d.category === 'storage' ? (d.kind === 'hdd35' ? 'bay35-0' : d.kind === 'ssd25' ? 'bay25-0' : 'm2-0') : slot[d.category];
        delete m.mounts[d.category === 'storage' ? tpl.storage.slot : sid];
        parts['new'] = { uid: 'new', defId: d.id, condition: 1, dust: 0, serial: 'n', origin: 'new', sw: d.category === 'storage' ? okSw() : undefined };
        const s = slotsFor(m, parts).find((x) => x.id === sid);
        if (s) expect(checkMount(m, parts, s, d).level, what).toBe('ok');
        else expect(d.category, what).toBe('motherboard');
        m.mounts[sid] = 'new';
        pruneCables(m, parts);
        autoCable(m, parts);
        expect(isRepaired(m, parts), what).toBe(true);
      }
      // the original models are always on offer
      for (const uid of uids) expect(unfitReason(PART_CATALOG.find((p) => p.id === base.parts[uid]!.defId)!, { ...ref, frontFans: false })).toBeNull();
    }
  });

  it('remembers the customer PC while its parts lie on the desk', () => {
    const { m, parts, tpl } = make(7);
    const uids = Object.keys(parts);
    m.mounts = {};
    const ref = pcRef(m, parts, uids)!;
    expect(ref.cpu?.id).toBe(tpl.cpu);
    expect(ref.motherboard?.id).toBe(tpl.mobo);
    expect(pcRef({ ...m, caseUid: null }, parts, uids)).toBeNull();
  });
});
