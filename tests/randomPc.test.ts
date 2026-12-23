import { describe, expect, it } from 'vitest';
import { getPart, PART_CATALOG } from '../src/data/parts';
import { simulateBoot, type BootResult } from '../src/sim/boot/boot';
import { FAULTS, type FaultId } from '../src/data/faults';
import { Rng } from '../src/sim/core/rng';
import { applyFault, buildCustomerPc, DIAGNOSIS_FEE, faultApplies, faultPresent, faultsClash, generateJob, isRepaired, repairFault } from '../src/sim/jobs/jobs';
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
        expect(faultPresent(id, pc.m, pc.parts), `${id} is noticed`).toBe(true);
        expect(isRepaired(pc.m, pc.parts), `${id} breaks ${JSON.stringify(tpl)}`).toBe(false);
        repairFault(id, pc.m, pc.parts, pc.next);
        expect(faultPresent(id, pc.m, pc.parts), `${id} is gone`).toBe(false);
        expect(isRepaired(pc.m, pc.parts), `${id} fixed ${JSON.stringify(tpl)}`).toBe(true);
      }
    }
  });

  it('really show what the customer describes', () => {
    const rig = { keyboard: true, mouse: true, lan: true, usb: 'none', ac: true, psuSwitch: true, monitorCable: 'hdmi', monitorPort: 'gpu', monitorSource: 'hdmi' } as const;
    type Look = { idle: BootResult; busy: BootResult };
    const diesBusy = ({ idle, busy }: Look): boolean => idle.screen === 'os' && busy.shutdown !== null;
    const noPicture = ({ idle }: Look): boolean => idle.powered && idle.screen === 'off';
    const lifeless = ({ idle }: Look): boolean => !idle.powered && !idle.standby;
    const deadButton = ({ idle }: Look): boolean => !idle.powered && idle.standby;
    const noDrive = ({ idle }: Look): boolean => idle.screen === 'no-boot';
    const runs = ({ idle }: Look): boolean => idle.screen === 'os';
    const seen: Record<FaultId, (l: Look) => boolean> = {
      'psu-dead': lifeless, 'atx24-missing': lifeless, 'fp-misplugged': deadButton, 'vrm-burnt': deadButton,
      'gpu-short': ({ idle }) => !idle.powered && idle.shutdown !== null,
      'psu-weak': diesBusy, 'bulging-caps': diesBusy, 'xmp-unstable': diesBusy, 'paste-dried': diesBusy, dust: diesBusy, 'fan-dead': diesBusy, 'cpu-fan-unplugged': diesBusy,
      'cpu-pins': noPicture, 'eps-missing': noPicture, 'pcie-missing': noPicture,
      'ram-bad': (l) => noPicture(l) && l.idle.beeps.length > 0, 'ram-loose': (l) => noPicture(l) && l.idle.beeps.length > 0,
      'ssd-dead': noDrive, 'sata-data-missing': noDrive, 'os-corrupt': noDrive,
      'cmos-battery': ({ idle }) => idle.warnings.length > 0, 'drivers-missing': runs, malware: runs,
      'gpu-artifacts': (l) => runs(l) && l.idle.artifacts, 'gpu-loose': noPicture,
      'disk-full': runs, 'drive-worn': runs, 'fan-rattle': runs, 'cable-in-fan': runs,
      coffee: ({ idle }) => idle.powered && idle.shutdown !== null,
    };
    const used = new Set<string>();
    for (const seed of SEEDS) for (const id of Object.keys(FAULTS) as FaultId[]) {
      const { tpl, m, parts } = make(seed);
      if (!faultApplies(id, tpl)) continue;
      used.add(id);
      applyFault(id, m, parts);
      const boot = (stress: boolean): BootResult => simulateBoot({ m, parts, rig, faults: [], pressed: true, stress });
      expect(seen[id]({ idle: boot(false), busy: boot(true) }), `${id} on ${JSON.stringify(tpl)}`).toBe(true);
    }
    expect(used.size).toBe(Object.keys(FAULTS).length);
  });

  it('two faults never sit on the same part, and the fair price pays for the replacement', () => {
    const rng = new Rng(9);
    let doubles = 0;
    for (let i = 0; i < 400; i++) {
      const { job, machine, parts } = generateJob(rng, 1 + (i % 3), counter(), 0, i);
      const [a, b] = job.faults;
      if (a && b) {
        doubles++;
        expect(faultsClash(a, b), `${a} + ${b}`).toBe(false);
        expect(job.symptom).toContain('Oh, and before that');
      }
      if (job.faults.includes('ssd-dead')) {
        const drive = Object.values(machine.mounts).map((u) => getPart(parts[u]!.defId)).find((d) => d.category === 'storage')!;
        expect(job.fair).toBeGreaterThanOrEqual(DIAGNOSIS_FEE + drive.price);
      }
    }
    expect(doubles).toBeGreaterThan(30);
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
