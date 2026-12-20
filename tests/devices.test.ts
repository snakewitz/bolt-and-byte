import { describe, expect, it } from 'vitest';
import '../src/data/devices';
import { CONSOLE } from '../src/data/devices/console';
import { PARTS } from '../src/data/parts';
import { DEFAULT_FLAGS, readFlags } from '../src/flags';
import { Rng } from '../src/sim/core/rng';
import { availableDevices, bootDevice, mountDevicePart, newDevice, randomBrokenDevice, unmountDevicePart } from '../src/sim/devices/device';

const store = (data: Record<string, string> = {}) => ({ getItem: (k: string) => data[k] ?? null, setItem: () => undefined, removeItem: () => undefined });

describe('feature flags', () => {
  it('are off by default and can be switched on by URL or storage', () => {
    expect(readFlags(store()).console).toBe(false);
    expect(readFlags(store()).testPc).toBe(true);
    expect(readFlags(store(), '?flags=-testPc').testPc).toBe(false);
    expect(readFlags(store(), '?flags=console').console).toBe(true);
    expect(readFlags(store({ 'bolt-and-byte:flags': '{"console":true}' })).console).toBe(true);
    expect(readFlags(store({ 'bolt-and-byte:flags': '{oops' })).console).toBe(false);
    expect(readFlags(store(), '?flags=nonsense')).toEqual(DEFAULT_FLAGS);
  });
  it('hide the console unless enabled', () => {
    expect(availableDevices(DEFAULT_FLAGS)).toHaveLength(0);
    expect(availableDevices({ console: true, testPc: true }).map((t) => t.id)).toEqual(['console']);
  });
});

describe('second device type (console)', () => {
  const full = () => {
    const d = newDevice(CONSOLE);
    for (const p of CONSOLE.parts) {
      const slot = CONSOLE.slots.find((s) => s.role === p.role)!;
      expect(mountDevicePart(d, slot.id, p.id).ok).toBe(true);
    }
    return d;
  };
  it('has the 3-part proof of concept and does not touch the PC catalog', () => {
    expect(CONSOLE.parts).toHaveLength(3);
    for (const p of CONSOLE.parts) expect(Object.keys(PARTS)).not.toContain(p.id);
    for (const f of CONSOLE.faults) expect(CONSOLE.slots.some((s) => s.role === f.role)).toBe(true);
  });
  it('boots when complete and fails with a message when a part is missing', () => {
    const d = full();
    expect(bootDevice(d)).toMatchObject({ ok: true, screen: 'ok' });
    unmountDevicePart(d, 'battery');
    const r = bootDevice(d);
    expect(r.ok).toBe(false);
    expect(r.messages[0]).toContain('Battery bay');
  });
  it('refuses the wrong part role and double mounting', () => {
    const d = newDevice(CONSOLE);
    expect(mountDevicePart(d, 'battery', 'con-screen-lcd').ok).toBe(false);
    expect(mountDevicePart(d, 'battery', 'con-batt-3000').ok).toBe(true);
    expect(mountDevicePart(d, 'battery', 'con-batt-3000').ok).toBe(false);
  });
  it('applies fault effects: working-with-warning vs dead', () => {
    const d = full();
    d.mounts['screen'] = { partId: 'con-screen-lcd', fault: 'screen-cracked' };
    expect(bootDevice(d)).toMatchObject({ ok: true, screen: 'glitch' });
    d.mounts['battery'] = { partId: 'con-batt-3000', fault: 'battery-swollen' };
    expect(bootDevice(d)).toMatchObject({ ok: false, screen: 'no-power' });
  });
  it('random broken devices are deterministic and fixable by swapping the faulty part', () => {
    const a = randomBrokenDevice(CONSOLE, new Rng(5));
    expect(randomBrokenDevice(CONSOLE, new Rng(5))).toEqual(a);
    const faulty = Object.keys(a.mounts).find((s) => a.mounts[s]?.fault)!;
    expect(bootDevice(a).messages[0]).not.toBe('Boot OK');
    const partId = a.mounts[faulty]!.partId;
    unmountDevicePart(a, faulty);
    mountDevicePart(a, faulty, partId);
    expect(bootDevice(a)).toMatchObject({ ok: true, screen: 'ok' });
  });
});
