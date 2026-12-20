import { describe, expect, it } from 'vitest';
import { RIG_DEFAULT } from '../src/sim/boot/boot';
import { CABLE_LENGTH, MONITOR_DEFAULT, connect, withinReach, deriveRig, strandedWires, wireAt, type Wire } from '../src/sim/rig/wiring';

const w = (id: string, kind: Wire['kind'], a: string, b: string): Wire => {
  const r = connect([], id, kind, a, b);
  if (!r.ok) throw new Error(r.reason);
  return r.wire;
};

describe('wiring', () => {
  it('accepts matching cables and refuses wrong ones', () => {
    expect(connect([], 'c1', 'power', 'strip-0', 'pc-ac').ok).toBe(true);
    expect(connect([], 'c1', 'hdmi', 'pc-hdmi-gpu', 'mon-hdmi').ok).toBe(true);
    expect(connect([], 'c1', 'hdmi', 'pc-dp-gpu', 'mon-dp')).toMatchObject({ ok: false });
    expect(connect([], 'c1', 'power', 'pc-ac', 'mon-ac')).toMatchObject({ ok: false });
    expect(connect([], 'c1', 'usb', 'kb-dev', 'mouse-dev')).toMatchObject({ ok: false });
    expect(connect([], 'c1', 'usb', 'kb-dev', 'pc-usb-1').ok).toBe(true);
  });
  it('refuses a port that is already in use', () => {
    const a = w('c1', 'power', 'strip-0', 'pc-ac');
    expect(connect([a], 'c2', 'power', 'strip-1', 'pc-ac')).toMatchObject({ ok: false });
    expect(connect([a], 'c2', 'power', 'strip-1', 'mon-ac').ok).toBe(true);
    expect(wireAt([a], 'strip-0')).toBe(a);
  });
  it('derives what the PC sees from the cables', () => {
    expect(deriveRig(RIG_DEFAULT, [], MONITOR_DEFAULT)).toMatchObject({ ac: false, monitorCable: 'none', keyboard: false, mouse: false, lan: false, monitorPower: false });
    const wires = [
      w('1', 'power', 'strip-0', 'pc-ac'),
      w('2', 'power', 'strip-1', 'mon-ac'),
      w('3', 'dp', 'pc-dp-mobo', 'mon-dp'),
      w('4', 'usb', 'kb-dev', 'pc-usb-0'),
      w('5', 'lan', 'pc-lan', 'wall-lan'),
    ];
    const rig = deriveRig({ ...RIG_DEFAULT, psuSwitch: true, usb: 'os' }, wires, { on: true, source: 'dp' });
    expect(rig).toMatchObject({ ac: true, psuSwitch: true, usb: 'os', monitorCable: 'dp', monitorPort: 'mobo', monitorSource: 'dp', monitorPower: true, keyboard: true, mouse: false, lan: true });
    expect(deriveRig(RIG_DEFAULT, wires, { on: false, source: 'dp' }).monitorPower).toBe(false);
  });
  it('finds wires whose PC port disappeared', () => {
    const wires = [w('1', 'hdmi', 'pc-hdmi-gpu', 'mon-hdmi'), w('2', 'power', 'strip-0', 'mon-ac')];
    expect(strandedWires(wires, new Set(['pc-hdmi-gpu']))).toEqual([]);
    expect(strandedWires(wires, new Set()).map((x) => x.id)).toEqual(['1']);
  });
});

describe('cable length', () => {
  it('limits how far apart the ends may be', () => {
    expect(withinReach('hdmi', 1.0)).toBe(true);
    expect(withinReach('hdmi', CABLE_LENGTH.hdmi + 0.01)).toBe(false);
    expect(CABLE_LENGTH.lan).toBeGreaterThan(CABLE_LENGTH.usb);
  });
});

describe('save migration to physical cables', () => {
  it('unplugs everything for old saves and keeps new saves as they are', async () => {
    const { deserialize, newGame, serialize } = await import('../src/sim/core/save');
    const old = JSON.parse(serialize(newGame(1))) as Record<string, unknown>;
    old['version'] = 7;
    delete old['wires'];
    delete old['monitor'];
    old['rig'] = { ...RIG_DEFAULT, ac: true, keyboard: true, mouse: true, lan: true, monitorCable: 'hdmi', psuSwitch: true };
    const s = deserialize(JSON.stringify(old));
    expect(s.wires).toEqual([]);
    expect(s.monitor).toEqual(MONITOR_DEFAULT);
    expect(s.rig).toMatchObject({ ac: false, keyboard: false, mouse: false, lan: false, monitorCable: 'none', psuSwitch: true });
    const fresh = newGame(2);
    expect(fresh.rig.keyboard).toBe(false);
    expect(deserialize(serialize(fresh)).wires).toEqual([]);
  });
});
