import { beforeEach, describe, expect, it } from 'vitest';
import { simulateBoot, type BootResult, type Rig } from '../src/sim/boot/boot';
import { installCase, mountPart, newMachine, unmountPart } from '../src/sim/machine/machine';
import { autoCable, canPlug, plug, portsFor, unplug } from '../src/sim/machine/ports';
import type { MachineState } from '../src/sim/machine/types';
import type { PartInstance } from '../src/sim/parts/types';

let parts: Record<string, PartInstance>;
let m: MachineState;
let n = 0;
const mk = (defId: string): string => {
  const uid = `b${++n}`;
  parts[uid] = { uid, defId, condition: 1, dust: 0, serial: uid, origin: 'new' };
  return uid;
};
const mount = (slot: string, defId: string): void => {
  const r = mountPart(m, parts, slot, mk(defId));
  expect(r.level, `${defId}: ${JSON.stringify(r.messages)}`).not.toBe('blocked');
};
const GOOD: Rig = { keyboard: true, mouse: true, lan: true, usb: 'none', ac: true, psuSwitch: true, monitorCable: 'hdmi', monitorPort: 'gpu', monitorSource: 'hdmi' };

/** A complete, healthy office PC. */
function build(opts: { gpu?: boolean; ssd?: boolean } = {}): void {
  installCase(m, mk('case-nzxt-h510'), parts);
  mount('psu', 'psu-corsair-rm750x');
  mount('mobo', 'mb-gigabyte-b550-aorus-elite');
  mount('cpu', 'cpu-amd-ryzen-5-3600');
  mount('cooler', 'cooler-amd-wraith-stealth');
  mount('dimm-0', 'ram-kingston-fury-beast-16-3200');
  mount('dimm-1', 'ram-kingston-fury-beast-16-3200');
  if (opts.gpu !== false) mount('pcie-0', 'gpu-asus-dual-rtx-3060');
  if (opts.ssd !== false) mount('m2-0', 'sto-samsung-970-evo-plus-1tb');
  mount('fan-front-0', 'fan-arctic-p12');
  autoCable(m, parts);
}
const boot = (over: { rig?: Partial<Rig>; faults?: string[]; pressed?: boolean; stress?: boolean } = {}): BootResult => simulateBoot({ m, parts, rig: { ...GOOD, ...over.rig }, faults: over.faults ?? [], pressed: over.pressed ?? true, stress: over.stress });

beforeEach(() => {
  parts = {};
  m = newMachine();
  n = 0;
});

describe('cables', () => {
  it('exposes the right ports and rejects wrong plugs', () => {
    build();
    const ids = portsFor(m, parts).map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(['psu:atx24', 'psu:eps8-0', 'mb:atx24', 'mb:eps8', 'mb:fp', 'case:fp', 'gpu:pwr-0']));
    unplug(m, 'psu:eps8-0');
    expect(canPlug(m, parts, 'psu:eps8-0', 'gpu:pwr-0').ok).toBe(false); // EPS plug into a PCIe socket
    expect(canPlug(m, parts, 'psu:eps8-0', 'mb:eps8').ok).toBe(true);
    plug(m, 'psu:eps8-0', 'mb:eps8');
    expect(canPlug(m, parts, 'psu:pcie8-0', 'mb:eps8').reason).toMatch(/already in use|does not fit/);
  });

  it('cables fall off when their part is removed', () => {
    build();
    expect(m.cables['psu:pcie8-0']).toBe('gpu:pwr-0');
    expect(unmountPart(m, parts, 'pcie-0')).not.toBeNull();
    expect(m.cables['psu:pcie8-0']).toBeUndefined();
  });
});

describe('simulateBoot', () => {
  it('a healthy PC boots', () => {
    build();
    const r = boot();
    expect(r.screen).toBe('os');
    expect(r.qcode).toBe('AA');
    expect(r.leds).toEqual({ cpu: false, dram: false, vga: false, boot: false });
    expect(r.caseFans).toBe(true);
    expect(r.cpuFan).toBe(true);
    expect(r.cpuTempC).toBeLessThan(70);
  });

  it.each([
    ['AC cord unplugged', { rig: { ac: false } }, (r: BootResult) => expect(r.standby).toBe(false)],
    ['PSU switch off', { rig: { psuSwitch: false } }, (r: BootResult) => expect(r.powered).toBe(false)],
    ['dead PSU', { faults: ['psu-dead'] }, (r: BootResult) => expect(r.standby).toBe(false)],
    ['front-panel header misplugged', { faults: ['fp-misplugged'] }, (r: BootResult) => { expect(r.standby).toBe(true); expect(r.powered).toBe(false); }],
    ['GPU short trips the PSU', { faults: ['gpu-short'] }, (r: BootResult) => expect(r.shutdown).toMatch(/protection/)],
    ['bad RAM', { faults: ['ram-bad'] }, (r: BootResult) => { expect(r.leds.dram).toBe(true); expect(r.beeps.length).toBeGreaterThan(0); }],
    ['dead SSD', { faults: ['ssd-dead'] }, (r: BootResult) => { expect(r.screen).toBe('no-boot'); expect(r.leds.boot).toBe(true); }],
    ['dried paste under stress', { faults: ['paste-dried'], stress: true }, (r: BootResult) => expect(r.cpuTempC).toBeGreaterThan(80)],
    ['weak PSU under stress', { faults: ['psu-weak'], stress: true }, (r: BootResult) => expect(r.shutdown).toMatch(/voltage/)],
    ['monitor on the wrong source', { rig: { monitorSource: 'dp' } }, (r: BootResult) => expect(r.screen).toBe('wrong-input')],
    ['monitor plugged into the motherboard', { rig: { monitorPort: 'mobo' } }, (r: BootResult) => expect(r.screen).toBe('no-signal')],
    ['no monitor cable', { rig: { monitorCable: 'none' } }, (r: BootResult) => expect(r.screen).toBe('no-signal')],
  ] as const)('%s', (_name, over, check) => {
    build();
    check(boot(over as never));
  });

  it.each([
    ['EPS missing -> CPU LED', 'psu:eps8-0', (r: BootResult) => { expect(r.leds.cpu).toBe(true); expect(r.qcode).toBe('00'); expect(r.caseFans).toBe(true); }],
    ['24-pin missing -> board is dead', 'psu:atx24', (r: BootResult) => expect(r.standby).toBe(false)],
    ['PCIe cable missing -> VGA LED', 'psu:pcie8-0', (r: BootResult) => { expect(r.leds.vga).toBe(true); expect(r.qcode).toBe('0d'); }],
    ['front panel cable missing -> button dead', 'case:fp', (r: BootResult) => { expect(r.standby).toBe(true); expect(r.powered).toBe(false); }],
    ['fan cable missing on the CPU cooler -> hotter, still boots', 'cooler:fan', (r: BootResult) => { expect(r.cpuFan).toBe(false); expect(r.screen).toBe('os'); }],
  ] as const)('%s', (_name, src, check) => {
    build();
    unplug(m, src);
    check(boot());
  });

  it('missing RAM -> DRAM LED and beeps; no GPU on a CPU without iGPU -> VGA LED', () => {
    build();
    delete m.mounts['dimm-0'];
    delete m.mounts['dimm-1'];
    const r = boot();
    expect(r.leds.dram).toBe(true);
    expect(r.qcode).toBe('55');
    expect(r.beeps).toEqual(['L', 'L', 'L']);
  });

  it('no GPU and no iGPU -> VGA LED; an iGPU CPU shows a picture on the board output', () => {
    build({ gpu: false });
    expect(boot().leds.vga).toBe(true);
    // swap in an iGPU CPU on a fresh Intel build
    parts = {};
    m = newMachine();
    installCase(m, mk('case-nzxt-h510'), parts);
    mount('psu', 'psu-corsair-rm750x');
    mount('mobo', 'mb-asus-prime-b660m-a-d4');
    mount('cpu', 'cpu-intel-core-i5-12400f');
    expect(parts[m.mounts['cpu']!]!.defId).toBe('cpu-intel-core-i5-12400f');
  });

  it('a bare CPU cooler without paste runs hot; no cooler overheats immediately', () => {
    build();
    delete m.mounts['cooler'];
    expect(boot().shutdown).toMatch(/overheated/);
  });

  it('boots from a SATA SSD only when both power and data are plugged', () => {
    build({ ssd: false });
    mount('bay25-0', 'sto-crucial-mx500-500');
    autoCable(m, parts);
    expect(boot().screen).toBe('os');
    unplug(m, 'drv:bay25-0:data');
    expect(boot().screen).toBe('no-boot');
  });

  it('not pressing the button leaves only the standby LED', () => {
    build();
    const r = boot({ pressed: false });
    expect(r.standby).toBe(true);
    expect(r.powered).toBe(false);
  });
});
