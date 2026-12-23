import { describe, expect, it } from 'vitest';
import { RIG_DEFAULT } from '../src/sim/boot/boot';
import { autoCable, hasFreeCable, joinEnds, plug, unplug } from '../src/sim/machine/ports';
import { TEMPLATES, buildCustomerPc } from '../src/sim/jobs/jobs';
import type { PartInstance } from '../src/sim/parts/types';
import { CABLE_LENGTH, PORTS, fits, partnerRole, MONITOR_DEFAULT, connect, withinReach, deriveRig, strandedWires, wireAt, type Wire } from '../src/sim/rig/wiring';

const w = (id: string, kind: Wire['kind'], a: string, b: string): Wire => {
  const r = connect([], id, kind, a, b);
  if (!r.ok) throw new Error(r.reason);
  return r.wire;
};

describe('wiring', () => {
  it('accepts matching cables and refuses wrong ones', () => {
    expect(connect([], 'c1', 'power', 'strip-0', 'pc-ac').ok).toBe(true);
    expect(connect([], 'c1', 'hdmi', 'pc-hdmi-gpu', 'mon-hdmi').ok).toBe(true);
    expect(connect([], 'c1', 'lan', 'pc-hdmi-gpu', 'mon-hdmi')).toMatchObject({ ok: false });
    expect(connect([], 'c1', 'power', 'strip-0', 'strip-2')).toMatchObject({ ok: false });
    expect(connect([], 'c1', 'lan', 'pc-lan', 'wall-lan').ok).toBe(true);
  });
  it('refuses a port that is already in use', () => {
    const a = w('c1', 'power', 'strip-0', 'pc-ac');
    expect(connect([a], 'c2', 'power', 'strip-2', 'pc-ac')).toMatchObject({ ok: false });
    expect(connect([a], 'c2', 'power', 'strip-0', 'pc-ac')).toMatchObject({ ok: false });
    expect(wireAt([a], 'strip-0')).toBe(a);
  });
  it('derives what the PC sees from the cables', () => {
    expect(deriveRig(RIG_DEFAULT, [], MONITOR_DEFAULT)).toMatchObject({ ac: false, monitorCable: 'none', keyboard: true, mouse: true, lan: false, monitorPower: false });
    const wires = [
      w('1', 'power', 'strip-0', 'pc-ac'),
      w('3', 'hdmi', 'pc-hdmi-mobo', 'mon-hdmi'),
      w('5', 'lan', 'pc-lan', 'wall-lan'),
    ];
    const rig = deriveRig({ ...RIG_DEFAULT, psuSwitch: true, usb: 'os' }, wires, { on: true, source: 'hdmi' });
    expect(rig).toMatchObject({ ac: true, psuSwitch: true, usb: 'os', monitorCable: 'hdmi', monitorPort: 'mobo', monitorSource: 'hdmi', monitorPower: true, keyboard: true, mouse: true, lan: true });
    expect(deriveRig(RIG_DEFAULT, wires, { on: false, source: 'hdmi' }).monitorPower).toBe(false);
  });
  it('finds wires whose PC port disappeared', () => {
    const wires = [w('1', 'hdmi', 'pc-hdmi-gpu', 'mon-hdmi'), w('2', 'power', 'strip-0', 'pc-ac')];
    expect(strandedWires(wires, new Set(['pc-hdmi-gpu', 'pc-ac']))).toEqual([]);
    expect(strandedWires(wires, new Set()).map((x) => x.id)).toEqual(['1', '2']);
  });
});

describe('click a port, click the other port', () => {
  it('every port has a partner and works from both sides', () => {
    for (const p of PORTS) {
      const others = PORTS.filter((q) => fits(p.id, q.id));
      expect(others.length, p.id).toBeGreaterThan(0);
      for (const q of others) {
        expect(partnerRole(p.role)).toBe(q.role);
        expect(connect([], 'c', p.kind, p.id, q.id).ok).toBe(true);
        expect(connect([], 'c', p.kind, q.id, p.id).ok).toBe(true);
      }
    }
  });
  it('cables inside the PC join in either order, only when free and matching', () => {
    let n = 0;
    const parts: Record<string, PartInstance> = {};
    const m = buildCustomerPc(TEMPLATES[1]!, () => `u${n++}`, parts);
    expect(joinEnds(m, parts, 'psu:atx24', 'mb:atx24').ok).toBe(false);
    expect(hasFreeCable(m, parts, 'mb:atx24')).toBe(false);
    unplug(m, 'psu:atx24');
    expect(hasFreeCable(m, parts, 'mb:atx24')).toBe(true);
    for (const [a, b] of [['psu:atx24', 'mb:atx24'], ['mb:atx24', 'psu:atx24']] as const) expect(joinEnds(m, parts, a, b)).toMatchObject({ ok: true, src: 'psu:atx24', dst: 'mb:atx24' });
    unplug(m, 'psu:eps8-0');
    expect(joinEnds(m, parts, 'mb:eps8', 'psu:atx24').ok).toBe(false);
    expect(joinEnds(m, parts, 'mb:eps8', 'mb:atx24').ok).toBe(false);
    expect(joinEnds(m, parts, 'psu:eps8-0', 'psu:atx24').ok).toBe(false);
    plug(m, 'psu:atx24', 'mb:atx24');
    autoCable(m, parts);
    expect(joinEnds(m, parts, 'mb:eps8', 'psu:eps8-0').ok).toBe(false);
  });
  it('cleans old saves: no loose cable coils, no cable in the monitor socket', async () => {
    const { deserialize, newGame, serialize } = await import('../src/sim/core/save');
    const s = newGame(1);
    s.items.push({ id: 'cb1', kind: 'cable-hdmi', x: 0, y: 1, z: 0, rotY: 0 });
    s.heldId = 'cb1';
    s.wires = [{ id: 'w1', kind: 'power', a: 'strip-1', b: 'pc-ac' }];
    const r = deserialize(serialize(s));
    expect(r.items.some((i) => i.kind.startsWith('cable-'))).toBe(false);
    expect(r.heldId).toBeNull();
    expect(r.wires[0]).toMatchObject({ a: 'strip-0', b: 'pc-ac' });
  });
});

describe('cable length', () => {
  it('limits how far apart the ends may be', () => {
    expect(withinReach('hdmi', 1.0)).toBe(true);
    expect(withinReach('hdmi', CABLE_LENGTH.hdmi + 0.01)).toBe(false);
    expect(CABLE_LENGTH.lan).toBeGreaterThan(CABLE_LENGTH.power);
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
    expect(s.rig).toMatchObject({ ac: false, keyboard: true, mouse: true, lan: false, monitorCable: 'none', psuSwitch: true });
    const fresh = newGame(2);
    expect(fresh.rig.keyboard).toBe(true);
    expect(deserialize(serialize(fresh)).wires).toEqual([]);
  });
});
