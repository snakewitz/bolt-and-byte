import { describe, expect, it } from 'vitest';
import { FAULTS, type FaultId } from '../src/data/faults';
import { Rng } from '../src/sim/core/rng';
import { senses } from '../src/sim/diag/senses';
import { borrowTestPart, guiltyParts, returnTestPart } from '../src/sim/diag/testKit';
import { applyFault, buildCustomerPc, faultApplies, faultPresent, isRepaired } from '../src/sim/jobs/jobs';
import { randomPc } from '../src/sim/jobs/randomPc';
import { setTied } from '../src/sim/machine/tidy';
import type { PartInstance } from '../src/sim/parts/types';

const rig = { keyboard: true, mouse: true, lan: true, usb: 'none', ac: true, psuSwitch: true, monitorCable: 'hdmi', monitorPort: 'gpu', monitorSource: 'hdmi' } as const;
const pc = (seed: number, ...faults: FaultId[]) => {
  let n = 0;
  const next = (): string => `t${++n}`;
  const parts: Record<string, PartInstance> = {};
  const m = buildCustomerPc(randomPc(new Rng(seed), 1 + (seed % 3)), next, parts);
  for (const f of faults) applyFault(f, m, parts);
  return { m, parts, next };
};
const driveSlot = (m: { mounts: Record<string, string> }): string => Object.keys(m.mounts).find((s) => s.startsWith('m2') || s.startsWith('bay'))!;

describe('test kit', () => {
  it('finds the broken part on any PC, and the customer keeps their own parts', () => {
    const cases: [FaultId, string | null, boolean][] = [['psu-dead', 'psu', false], ['psu-weak', 'psu', true], ['gpu-short', 'pcie-0', false], ['gpu-artifacts', 'pcie-0', false], ['ram-bad', 'dimm-0', false], ['ssd-dead', null, false], ['os-corrupt', null, false]];
    for (let seed = 1; seed <= 40; seed++) for (const [fault, at, stress] of cases) {
      const { m, parts, next } = pc(seed, fault);
      const slot = at ?? driveSlot(m);
      const before = { ...m.mounts };
      expect(borrowTestPart(m, parts, slot, next)).toBe(true);
      expect(borrowTestPart(m, parts, slot, next)).toBe(false);
      expect(guiltyParts(m, parts, rig, stress), fault).toEqual([slot]);
      expect(faultPresent(fault, m, parts), 'the hint still talks about it').toBe(true);
      expect(isRepaired(m, parts), 'never hand over a PC with a test part').toBe(false);
      expect(returnTestPart(m, parts, slot)).toBe(true);
      expect(m.mounts).toEqual(before);
      expect(isRepaired(m, parts)).toBe(false);
    }
  });

  it('blames nobody when the part was fine, and a loose part sits firmly afterwards', () => {
    const a = pc(3);
    borrowTestPart(a.m, a.parts, 'psu', a.next);
    expect(guiltyParts(a.m, a.parts, rig, true)).toEqual([]);
    returnTestPart(a.m, a.parts, 'psu');
    expect(isRepaired(a.m, a.parts)).toBe(true);
    const b = pc(4, 'gpu-loose');
    borrowTestPart(b.m, b.parts, 'pcie-0', b.next);
    returnTestPart(b.m, b.parts, 'pcie-0');
    expect(isRepaired(b.m, b.parts)).toBe(true);
  });

  it('has no test part for the board, the processor or an empty slot', () => {
    const { m, parts, next } = pc(1);
    for (const s of ['mobo', 'cpu', 'cooler', 'dimm-3', 'nope']) if (!m.mounts[s] || !s.startsWith('dimm')) expect(borrowTestPart(m, parts, s, next)).toBe(false);
  });
});

describe('senses', () => {
  it('a healthy PC is quiet and smells of nothing', () => {
    for (let seed = 1; seed <= 60; seed++) { const { m, parts } = pc(seed); expect(senses(m, parts)).toEqual([]); }
  });
  it('tying the cable down ends the ticking for good', () => {
    const seed = [1, 2, 3, 4, 5, 6, 7, 8, 9].find((s) => faultApplies('cable-in-fan', randomPc(new Rng(s), 1 + (s % 3))))!;
    const { m, parts } = pc(seed, 'cable-in-fan');
    expect(senses(m, parts).map((s) => s.kind)).toEqual(['tick']);
    setTied(m, m.snag!, true);
    setTied(m, 'psu:eps8-0', false);
    expect(senses(m, parts)).toEqual([]);
  });
});

describe('hint texts', () => {
  it('every fault explains what is wrong, how to tell and what to do', () => {
    for (const f of Object.values(FAULTS)) for (const t of [f.what, f.kb, f.fix]) expect(t.length, f.id).toBeGreaterThan(20);
  });
});
