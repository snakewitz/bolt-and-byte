import { describe, expect, it } from 'vitest';
import { FAULTS, type FaultId } from '../src/data/faults';
import { simulateBoot } from '../src/sim/boot/boot';
import { Rng } from '../src/sim/core/rng';
import { allLoupeSigns, psuTest } from '../src/sim/diag/diag';
import { TEMPLATES, applyFault, faultApplies, buildCustomerPc, evaluateQuote, generateJob, isRepaired, level, repairFault, settle, willingToPay } from '../src/sim/jobs/jobs';
import { softwareIssues } from '../src/sim/software/software';
import { senses } from '../src/sim/diag/senses';
import type { PartInstance } from '../src/sim/parts/types';

const counter = (): (() => string) => {
  let n = 0;
  return () => `t${++n}`;
};
const rig = { keyboard: true, mouse: true, lan: true, usb: 'none', ac: true, psuSwitch: true, monitorCable: 'hdmi', monitorPort: 'gpu', monitorSource: 'hdmi' } as const;

describe('customer PC templates', () => {
  it.each(TEMPLATES.map((t) => [t.id, t] as const))('%s is a healthy, fully assembled PC', (_id, tpl) => {
    const parts: Record<string, PartInstance> = {};
    const m = buildCustomerPc(tpl, counter(), parts);
    expect(isRepaired(m, parts)).toBe(true);
    expect(m.tight['thumb-0']).toBe(true);
  });
});

describe('every fault is detectable and fixable', () => {
  const ids = Object.keys(FAULTS) as FaultId[];
  for (const tpl of TEMPLATES) {
    it.each(ids.filter((i) => faultApplies(i, tpl)))(`${tpl.id}: %s`, (id) => {
      const parts: Record<string, PartInstance> = {};
      const next = counter();
      const m = buildCustomerPc(tpl, next, parts);
      applyFault(id, m, parts);
      // broken under the final check
      expect(isRepaired(m, parts), 'fault should break the PC').toBe(false);
      // detectable by at least one observation channel
      const idle = simulateBoot({ m, parts, rig, faults: [], pressed: true });
      const stress = simulateBoot({ m, parts, rig, faults: [], pressed: true, stress: true });
      const healthy = idle.screen === 'os' && !idle.shutdown;
      const stressBad = !!stress.shutdown || stress.cpuTempC >= 95;
      const observable = !healthy || stressBad || allLoupeSigns(m, parts).length > 0 || (psuTest(m, parts)?.level ?? 'ok') !== 'ok' || softwareIssues(m, parts).length > 0 || idle.warnings.length > 0 || idle.artifacts || senses(m, parts).length > 0;
      expect(observable, 'fault should be observable').toBe(true);
      // and fixable
      repairFault(id, m, parts, next);
      expect(isRepaired(m, parts), 'canonical repair should fix it').toBe(true);
    });
  }
});

describe('job generation, quotes and payment', () => {
  it('is deterministic for a seed and always produces a broken, fixable PC', () => {
    for (let seed = 1; seed <= 120; seed++) {
      const tier = 1 + (seed % 3);
      const next = counter();
      const a = generateJob(new Rng(seed), tier, next, 0, 1);
      const b = generateJob(new Rng(seed), tier, counter(), 0, 1);
      expect(a.job.symptom).toBe(b.job.symptom);
      expect(a.job.faults).toEqual(b.job.faults);
      expect(isRepaired(a.machine, a.parts)).toBe(false);
      for (const f of a.job.faults) repairFault(f, a.machine, a.parts, next);
      expect(isRepaired(a.machine, a.parts), `seed ${seed}: ${a.job.faults.join(',')}`).toBe(true);
      expect(a.job.fair).toBeGreaterThan(20);
    }
  });

  it('customers accept fair quotes and decline overpriced ones', () => {
    const { job } = generateJob(new Rng(3), 1, counter(), 0, 1);
    expect(evaluateQuote(job, { price: job.fair }).accept).toBe(true);
    const r = evaluateQuote(job, { price: job.fair * 3 });
    expect(r.accept).toBe(false);
    expect(r.counter).toBeGreaterThan(0);
  });

  it('haggling: a counter-offer is accepted, and the customer leaves after three refusals', () => {
    const { job } = generateJob(new Rng(3), 1, counter(), 0, 1);
    const r = evaluateQuote(job, { price: job.budget }, 0);
    if (!r.accept) expect(evaluateQuote(job, { price: r.counter! }, 1).accept).toBe(true);
    const high = job.budget * 2;
    expect(evaluateQuote(job, { price: high }, 0).leave).toBe(false);
    expect(evaluateQuote(job, { price: high }, 1).leave).toBe(false);
    expect(evaluateQuote(job, { price: high }, 2).leave).toBe(true);
    // every round they pay a little more, never above their budget
    expect(willingToPay(job, 2)).toBe(job.budget);
    expect(willingToPay(job, 1)).toBeLessThanOrEqual(job.budget);
    expect(willingToPay(job, 0)).toBeLessThanOrEqual(willingToPay(job, 1));
  });

  it('pays the quote when repaired, only the diagnosis fee when not', () => {
    const { job } = generateJob(new Rng(4), 2, counter(), 0, 1);
    job.trait = 'normal';
    job.quote = { price: job.fair };
    const ok = settle(job, true, 4);
    expect(ok.pay).toBe(job.fair);
    expect(ok.rating).toBe(5);
    expect(ok.tip).toBeGreaterThan(0);
    const bad = settle(job, false, 4);
    expect(bad.pay).toBe(25);
    expect(bad.rating).toBeLessThan(3);
    expect(settle(job, true, 40).rating).toBe(4);
  });

  it('levels grow slowly', () => {
    expect(level(0)).toBe(1);
    expect(level(100)).toBe(2);
    expect(level(900)).toBe(4);
  });
});

describe('cable management', () => {
  it('tidiness rises with ties and affects temperature, panel and rating', async () => {
    const { tidiness, setTied, tooMessyToClose } = await import('../src/sim/machine/tidy');
    const { simulateBoot } = await import('../src/sim/boot/boot');
    let n = 0;
    const g = generateJob(new Rng(3), 3, () => `t${n++}`, 0, 1, { template: 'intel', faults: ['dust'] });
    const m = g.machine;
    for (const k of Object.keys(m.cables)) setTied(m, k, false);
    const messy = tidiness(m);
    expect(messy).toBe(25);
    expect(tooMessyToClose(m)).toBe(Object.keys(m.cables).length >= 8);
    const run = (): number => simulateBoot({ m, parts: g.parts, rig, faults: [], pressed: true, stress: true }).cpuTempC;
    const hot = run();
    for (const k of Object.keys(m.cables)) setTied(m, k, true);
    expect(tidiness(m)).toBe(100);
    expect(run()).toBeLessThanOrEqual(hot);
    expect(tooMessyToClose(m)).toBe(false);
    const job = g.job;
    job.quote = { price: 25 };
    expect(settle(job, true, 1, 20).rating).toBeLessThan(settle(job, true, 1, 100).rating + 1);
    expect(settle(job, true, 1, 100).xp).toBeGreaterThan(settle(job, true, 1, 60).xp);
  });

  it('customer PCs have real, running case fans', () => {
    for (const tpl of TEMPLATES) {
      const parts: Record<string, PartInstance> = {};
      let n = 0;
      const m = buildCustomerPc(tpl, () => `u${n++}`, parts);
      expect(Object.keys(m.mounts).filter((s) => s.startsWith('fan-')).length, tpl.id).toBeGreaterThan(0);
      expect(Object.keys(m.cables).some((c) => c.startsWith('fan:')), tpl.id).toBe(true);
      expect(m.cables['cooler:fan'], tpl.id).toBeDefined();
    }
  });
});
