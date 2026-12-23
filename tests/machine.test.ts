import { beforeEach, describe, expect, it } from 'vitest';
import { PARTS } from '../src/data/parts';
import { checkMount } from '../src/sim/machine/compat';
import { CASES } from '../src/data/parts/cases';
import { cardSlots, fastenersFor, maxFf, psuBay, slotsFor, type Parts } from '../src/sim/machine/layout';
import { buildReport, canRemoveCase, canSetFastener, canUnmount, installCase, mountPart, newMachine, panelLocked, removeCase, setFastener, unmountPart } from '../src/sim/machine/machine';
import type { MachineState } from '../src/sim/machine/types';
import type { PartInstance } from '../src/sim/parts/types';

let parts: Record<string, PartInstance>;
let m: MachineState;
let n = 0;

const mk = (defId: string): string => {
  const uid = `u${++n}`;
  parts = { ...parts, [uid]: { uid, defId, condition: 1, dust: 0, serial: uid, origin: 'new' } };
  return uid;
};
const P = (): Parts => parts;
/** Mount and assert success. */
const mount = (slot: string, defId: string): string => {
  const uid = mk(defId);
  const r = mountPart(m, P(), slot, uid);
  expect(r.level, `${defId} -> ${slot}: ${JSON.stringify(r.messages)}`).not.toBe('blocked');
  return uid;
};
const check = (slot: string, defId: string) => {
  const s = slotsFor(m, P()).find((x) => x.id === slot)!;
  expect(s, `slot ${slot} exists`).toBeDefined();
  return checkMount(m, P(), s, PARTS[defId]!);
};
const withCase = (defId: string): void => {
  installCase(m, mk(defId), P());
};

beforeEach(() => {
  parts = {};
  m = newMachine();
});

describe('rear screws', () => {
  it.each(CASES.map((c) => [c.id, c] as const))('%s: rear screws lie on their metal tab, inside the wall and clear of each other', (id, c) => {
    withCase(id);
    // only positions matter here: fill the slots without compatibility checks
    m.mounts['mobo'] = mk({ atx: 'mb-gigabyte-b550-aorus-elite', matx: 'mb-asus-prime-b450m-a', itx: 'mb-asrock-b550-phantom-itx-ax' }[maxFf(c)]);
    const [w, h, d] = c.size;
    const rear = fastenersFor(m, P()).filter((f) => /^(psus|gpus|thumb)-/.test(f.id));
    expect(rear).toHaveLength(8);
    for (const f of rear) {
      expect(f.axis).toEqual([0, 0, -1]);
      expect(Math.abs(f.pos[0])).toBeLessThanOrEqual(w / 2 - 0.0075);
      expect(Math.abs(f.pos[1])).toBeLessThanOrEqual(h / 2 - 0.006);
      // flush: plates on the rear wall are 1.2 to 3 mm thick
      expect(-d / 2 - f.pos[2]).toBeGreaterThan(0.001);
      expect(-d / 2 - f.pos[2]).toBeLessThan(0.0035);
      for (const o of rear) if (o !== f) expect(Math.hypot(o.pos[0] - f.pos[0], o.pos[1] - f.pos[1]), `${f.id} / ${o.id}`).toBeGreaterThan(0.0105);
    }
    const ys = cardSlots(c, maxFf(c));
    rear.filter((f) => f.id.startsWith('gpus')).forEach((f, k) => expect(f.pos[1]).toBeCloseTo(ys[k]!, 6));
    // the bracket is level with the card behind it: top edge just above the circuit board
    const card = slotsFor(m, P()).find((x) => x.id === 'pcie-0')!;
    expect(ys[0] - card.pos[1]).toBeCloseTo(-0.0062, 4);
    const bay = psuBay(c);
    for (const f of rear.filter((x) => x.id.startsWith('psus'))) expect(Math.abs(f.pos[1] - bay.pos[1])).toBeLessThan(bay.size[1] / 2 - 0.005);
  });
});

describe('machine slots', () => {
  it('only offers the bench spot without a case, then grows with the build', () => {
    expect(slotsFor(m, P()).map((s) => s.id)).toEqual(['case']);
    withCase('case-nzxt-h510');
    let ids = slotsFor(m, P()).map((s) => s.id);
    expect(ids).toContain('psu');
    expect(ids).toContain('mobo');
    expect(ids).not.toContain('cpu');
    mount('mobo', 'mb-gigabyte-b550-aorus-elite');
    ids = slotsFor(m, P()).map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(['cpu', 'dimm-0', 'dimm-3', 'pcie-0', 'm2-0', 'm2-1']));
    expect(ids).not.toContain('cooler');
    mount('cpu', 'cpu-amd-ryzen-5-5600');
    expect(slotsFor(m, P()).map((s) => s.id)).toContain('cooler');
  });

  it('an ITX board only has two DIMM slots', () => {
    withCase('case-coolermaster-nr200p');
    mount('mobo', 'mb-asrock-b550-phantom-itx-ax');
    expect(slotsFor(m, P()).filter((s) => s.kind === 'dimm')).toHaveLength(2);
  });
});

describe('compatibility', () => {
  it('blocks the wrong socket, RAM generation and form factor', () => {
    withCase('case-coolermaster-nr200p');
    expect(check('mobo', 'mb-gigabyte-b550-aorus-elite').level).toBe('blocked'); // ATX in ITX case
    expect(check('mobo', 'mb-asrock-b550-phantom-itx-ax').level).toBe('ok');
    mount('mobo', 'mb-asrock-b550-phantom-itx-ax');
    expect(check('cpu', 'cpu-intel-core-i5-12400f').level).toBe('blocked');
    expect(check('dimm-0', 'ram-kingston-fury-beast-ddr5-8-5200').level).toBe('blocked'); // DDR5 in DDR4 board
    expect(check('dimm-0', 'ram-kingston-fury-beast-16-3200').level).toBe('ok');
  });

  it('blocks a GPU that is too long for the case and a PSU of the wrong form factor', () => {
    withCase('case-coolermaster-nr200p');
    expect(check('psu', 'psu-corsair-rm750x').level).toBe('blocked'); // ATX PSU in an SFX case
    expect(check('psu', 'psu-corsair-sf750').level).toBe('ok');
    mount('mobo', 'mb-asrock-b550-phantom-itx-ax');
    expect(check('pcie-0', 'gpu-sapphire-pulse-rx-7800-xt').level).toBe('ok'); // 280 mm fits the 330 mm limit
    const huge = { ...PARTS['gpu-sapphire-pulse-rx-7800-xt']!, lengthMm: 400 };
    const slot = slotsFor(m, P()).find((x) => x.id === 'pcie-0')!;
    expect(checkMount(m, P(), slot, huge).level).toBe('blocked');
  });

  it('warns about old BIOS, weak coolers and missing paste but does not block', () => {
    withCase('case-coolermaster-q300l');
    mount('mobo', 'mb-asus-prime-b450m-a');
    const bios = check('cpu', 'cpu-amd-ryzen-5-5600');
    expect(bios.level).toBe('issue');
    expect(bios.messages[0]!.text).toMatch(/BIOS/);
    expect(check('cpu', 'cpu-amd-ryzen-5-3600').level).toBe('ok');
    mount('cpu', 'cpu-amd-ryzen-5-3600');
    const hyper = check('cooler', 'cooler-coolermaster-hyper-212');
    expect(hyper.level).toBe('issue'); // 159 mm just fits the Q300L, but there is no thermal paste yet
    expect(hyper.messages.map((x) => x.text).join(' ')).toMatch(/paste/i);
  });

  it('cooler height and AIO radiator support', () => {
    withCase('case-coolermaster-q300l');
    mount('mobo', 'mb-asus-prime-b660m-a-d4');
    mount('cpu', 'cpu-intel-core-i5-12400f');
    expect(check('cooler', 'cooler-arctic-lf2-240').level).toBe('blocked'); // no radiator mount
    expect(check('cooler', 'cooler-amd-wraith-stealth').level).toBe('blocked'); // AM4 only
    expect(check('cooler', 'cooler-noctua-nh-l9x65').level).toBe('issue'); // no paste yet
    m.paste = 0.9;
    expect(check('cooler', 'cooler-noctua-nh-l9x65').level).toBe('ok');
  });

  it('drive bays', () => {
    withCase('case-nzxt-h510');
    expect(check('bay25-0', 'sto-wd-blue-1tb-hdd').level).toBe('blocked');
    expect(check('bay35-0', 'sto-wd-blue-1tb-hdd').level).toBe('ok');
    expect(check('bay25-0', 'sto-crucial-mx500-500').level).toBe('ok');
    mount('mobo', 'mb-gigabyte-b550-aorus-elite');
    expect(check('m2-0', 'sto-samsung-970-evo-plus-1tb').level).toBe('ok');
    expect(check('m2-0', 'sto-crucial-mx500-500').level).toBe('blocked');
  });

  it('occupied slots and wrong categories are rejected', () => {
    withCase('case-nzxt-h510');
    mount('psu', 'psu-corsair-rm750x');
    expect(check('psu', 'psu-evga-600-w1').level).toBe('blocked');
    expect(check('mobo', 'ram-corsair-vengeance-lpx-8-3200').level).toBe('blocked');
  });
});

describe('standoffs', () => {
  it('flags missing and extra standoffs for the installed board', () => {
    withCase('case-nzxt-h510'); // ships with ATX standoffs
    const atx = check('mobo', 'mb-gigabyte-b550-aorus-elite');
    expect(atx.level).toBe('ok');
    const matx = check('mobo', 'mb-asus-prime-b450m-a');
    expect(matx.level).toBe('issue');
    expect(matx.messages.map((x) => x.text).join(' ')).toMatch(/missing/);
    expect(matx.messages.map((x) => x.text).join(' ')).toMatch(/extra/);
    // fix by swapping standoffs: remove the two ATX-only ones, add the two mATX-only ones
    for (const id of ['so-232-293', 'so-12-293']) setFastener(m, id, false);
    for (const id of ['so-12-232', 'so-232-232']) setFastener(m, id, true);
    expect(check('mobo', 'mb-asus-prime-b450m-a').level).toBe('ok');
  });
});

describe('mounting, screws and removal', () => {
  it('screws need a part and a standoff; parts need their screws out before removal', () => {
    withCase('case-corsair-4000d-airflow');
    expect(canSetFastener(m, P(), 'mb-0', true).ok).toBe(false); // no board yet
    mount('mobo', 'mb-msi-pro-z690-a-wifi');
    expect(canSetFastener(m, P(), 'mb-0', true).ok).toBe(true);
    setFastener(m, 'mb-0', true);
    expect(canUnmount(m, P(), 'mobo').ok).toBe(false);
    expect(canSetFastener(m, P(), 'so-12-12', false).reason).toMatch(/board screw/);
    setFastener(m, 'mb-0', false);
    expect(canUnmount(m, P(), 'mobo').ok).toBe(true);
  });

  it('a board screw cannot go into a hole without a standoff', () => {
    withCase('case-coolermaster-q300l'); // mATX standoffs
    mount('mobo', 'mb-asus-prime-b660m-a-d4');
    setFastener(m, 'so-12-232', false);
    expect(canSetFastener(m, P(), 'mb-2', true).reason).toMatch(/standoff/);
  });

  it('board children must go first, CPU needs its cooler removed first', () => {
    withCase('case-nzxt-h510');
    mount('mobo', 'mb-gigabyte-b550-aorus-elite');
    const cpu = mount('cpu', 'cpu-amd-ryzen-5-3600');
    mount('cooler', 'cooler-amd-wraith-stealth');
    expect(m.paste).toBe(0.8); // stock cooler ships with paste
    expect(canUnmount(m, P(), 'mobo').reason).toMatch(/parts on the motherboard/);
    expect(canUnmount(m, P(), 'cpu').reason).toMatch(/cooler/);
    expect(unmountPart(m, P(), 'cooler')).not.toBeNull();
    expect(unmountPart(m, P(), 'cpu')).toBe(cpu);
    expect(m.paste).toBeNull();
    expect(unmountPart(m, P(), 'mobo')).not.toBeNull();
  });

  it('panel thumbscrews lock the side panel; a case can only be removed when empty', () => {
    withCase('case-nzxt-h510');
    expect(panelLocked(m)).toBe(false);
    setFastener(m, 'thumb-0', true);
    expect(panelLocked(m)).toBe(true);
    mount('psu', 'psu-corsair-rm750x');
    expect(canRemoveCase(m).ok).toBe(false);
    setFastener(m, 'psus-0', false);
    unmountPart(m, P(), 'psu');
    expect(canRemoveCase(m).ok).toBe(true);
    expect(removeCase(m)).not.toBeNull();
    expect(slotsFor(m, P()).map((s) => s.id)).toEqual(['case']);
  });

  it('screws only work where a part is installed', () => {
    withCase('case-nzxt-h510');
    const ids = () => fastenersFor(m, P()).map((f) => f.id);
    expect(ids().filter((i) => i.startsWith('so-'))).toHaveLength(9); // union of ATX/mATX/ITX standoff spots
    expect(ids().length).toBeGreaterThan(4);
    expect(canSetFastener(m, P(), 'mb-0', true).ok).toBe(false);
    mount('mobo', 'mb-gigabyte-b550-aorus-elite');
    expect(ids().filter((i) => i.startsWith('mb-'))).toHaveLength(4);
    expect(canSetFastener(m, P(), 'm2s-1', true).ok).toBe(false); // nothing in that M.2 slot yet
    mount('m2-1', 'sto-samsung-970-evo-plus-1tb');
    expect(ids()).toContain('m2s-1');
    expect(canSetFastener(m, P(), 'm2s-1', true).ok).toBe(true);
  });
});

describe('build report', () => {
  it('flags a weak PSU and missing connectors', () => {
    withCase('case-corsair-4000d-airflow');
    mount('psu', 'psu-corsair-cv450');
    mount('mobo', 'mb-msi-pro-z690-a-wifi');
    mount('cpu', 'cpu-intel-core-i7-12700k');
    mount('pcie-0', 'gpu-sapphire-pulse-rx-7800-xt');
    const text = buildReport(m, P()).issues.map((i) => i.text).join(' | ');
    expect(text).toMatch(/PSU/);
    expect(text).toMatch(/8-pin/);
  });

  it('a modest build on a good PSU is fine', () => {
    withCase('case-corsair-4000d-airflow');
    mount('psu', 'psu-corsair-rm750x');
    mount('mobo', 'mb-gigabyte-b550-aorus-elite');
    mount('cpu', 'cpu-amd-ryzen-5-3600');
    mount('pcie-0', 'gpu-asus-dual-rtx-3060');
    const r = buildReport(m, P());
    expect(r.issues.filter((i) => /load|connector|8-pin/.test(i.text))).toHaveLength(0);
  });
});
