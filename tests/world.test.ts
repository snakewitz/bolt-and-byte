import { describe, expect, it } from 'vitest';
import { ITEM_KINDS } from '../src/data/items';
import { MACHINE, machineAabb, panelAabb } from '../src/sim/world/bench';
import { canPickUp, carrySpeedFactor, inReach } from '../src/sim/world/carry';
import { aabbOverlap, findPlacement, footprint, itemAabb, quantizeRot, type Aabb, type Surface } from '../src/sim/world/placement';
import { daylight, dayNumber, formatClock, isShopOpen } from '../src/sim/core/time';
import { SAVE_VERSION, deserialize, newGame } from '../src/sim/core/save';

const counter: Surface = { id: 'counter', minX: -2, maxX: 0, minZ: 0.4, maxZ: 1.2, y: 1 };
const small = { ...ITEM_KINDS['usb-os']!, size: [0.14, 0.05, 0.14] as [number, number, number] };
const tower = ITEM_KINDS['pc-tower']!;
const down = { x: 0, y: -1, z: 0 };
const from = (x: number, z: number) => ({ x, y: 1.7, z });

describe('placement', () => {
  it('rests an item on the surface under the ray', () => {
    const r = findPlacement({ origin: from(-1, 0.8), dir: down, maxDist: 3, size: small.size, rotY: 0, surfaces: [counter], blockers: [] });
    expect(r.valid).toBe(true);
    expect(r.y).toBeCloseTo(1 + small.size[1] / 2);
    expect(r.surfaceId).toBe('counter');
  });

  it('pushes items inward at the edge instead of overhanging', () => {
    const r = findPlacement({ origin: from(-0.01, 0.8), dir: down, maxDist: 3, size: small.size, rotY: 0, surfaces: [counter], blockers: [] });
    expect(r.valid).toBe(true);
    expect(r.x).toBeCloseTo(-small.size[0] / 2);
  });

  it('rejects items larger than the surface', () => {
    const tiny: Surface = { ...counter, maxX: -1.9 };
    const r = findPlacement({ origin: from(-1.95, 0.8), dir: down, maxDist: 3, size: tower.size, rotY: 0, surfaces: [tiny], blockers: [] });
    expect(r.valid).toBe(false);
    expect(r.reason).toBe('overhang');
  });

  it('rejects overlap with other items but allows touching', () => {
    const other: Aabb = itemAabb(small.size, -1, 1 + small.size[1] / 2, 0.8, 0);
    const bad = findPlacement({ origin: from(-1, 0.8), dir: down, maxDist: 3, size: small.size, rotY: 0, surfaces: [counter], blockers: [other] });
    expect(bad.valid).toBe(false);
    expect(bad.reason).toBe('blocked');
    const touching = findPlacement({ origin: from(-1 + small.size[0], 0.8), dir: down, maxDist: 3, size: small.size, rotY: 0, surfaces: [counter], blockers: [other] });
    expect(touching.valid).toBe(true);
  });

  it('does not collide with the furniture it rests on', () => {
    const body: Aabb = { min: { x: -2, y: 0, z: 0.4 }, max: { x: 0, y: 1, z: 1.2 } };
    const r = findPlacement({ origin: from(-1, 0.8), dir: down, maxDist: 3, size: small.size, rotY: 0, surfaces: [counter], blockers: [body] });
    expect(r.valid).toBe(true);
  });

  it('has no hit when looking up, too far away or off every surface', () => {
    expect(findPlacement({ origin: from(-1, 0.8), dir: { x: 0, y: 1, z: 0 }, maxDist: 3, size: small.size, rotY: 0, surfaces: [counter], blockers: [] }).hit).toBe(false);
    expect(findPlacement({ origin: from(-1, 0.8), dir: down, maxDist: 0.3, size: small.size, rotY: 0, surfaces: [counter], blockers: [] }).hit).toBe(false);
    expect(findPlacement({ origin: from(5, 5), dir: down, maxDist: 3, size: small.size, rotY: 0, surfaces: [counter], blockers: [] }).hit).toBe(false);
  });

  it('picks the nearest (highest) surface when two overlap', () => {
    const tray: Surface = { id: 'tray', minX: -1.5, maxX: -0.5, minZ: 0.5, maxZ: 1, y: 1.05 };
    const r = findPlacement({ origin: from(-1, 0.8), dir: down, maxDist: 3, size: small.size, rotY: 0, surfaces: [counter, tray], blockers: [] });
    expect(r.surfaceId).toBe('tray');
  });

  it('rotation helpers swap the footprint on quarter turns', () => {
    expect(footprint([1, 2, 3], 0)).toEqual([1, 3]);
    expect(footprint([1, 2, 3], Math.PI / 2)).toEqual([3, 1]);
    expect(quantizeRot(1.5)).toBeCloseTo(Math.PI / 2);
    expect(quantizeRot(-Math.PI / 2)).toBeCloseTo((3 * Math.PI) / 2);
    expect(aabbOverlap(itemAabb([1, 1, 1], 0, 0.5, 0, 0), itemAabb([1, 1, 1], 0.5, 0.5, 0, 0))).toBe(true);
  });
});

describe('carry rules', () => {
  it('slows down with heavy and two-handed items', () => {
    expect(carrySpeedFactor(undefined)).toBe(1);
    expect(carrySpeedFactor(small)).toBeGreaterThan(0.9);
    expect(carrySpeedFactor(tower)).toBeCloseTo(0.6);
  });
  it('allows only one held item and limits reach', () => {
    expect(canPickUp(null)).toBe(true);
    expect(canPickUp('i-1')).toBe(false);
    expect(inReach(2)).toBe(true);
    expect(inReach(3.5)).toBe(false);
  });
});

describe('bench machine', () => {
  const dims = { w: 0.22, h: 0.48, d: 0.46 };
  it('lying down is wider and lower; panel on the bench adds a footprint', () => {
    const up = machineAabb({ yaw: 0, laid: false, panelOff: false }, dims);
    const laid = machineAabb({ yaw: 0, laid: true, panelOff: false }, dims);
    expect(up.max.y - up.min.y).toBeCloseTo(dims.h);
    expect(laid.max.y - laid.min.y).toBeCloseTo(dims.w);
    expect(laid.max.x - laid.min.x).toBeGreaterThan(up.max.x - up.min.x);
    expect(panelAabb(dims).max.y).toBeGreaterThan(MACHINE.benchY);
  });
});

describe('game clock', () => {
  it('formats time, days and opening hours', () => {
    expect(formatClock(9 * 60 + 5)).toBe('09:05');
    expect(dayNumber(1440 * 2 + 10)).toBe(3);
    expect(isShopOpen(8 * 60 + 59)).toBe(false);
    expect(isShopOpen(9 * 60)).toBe(true);
    expect(isShopOpen(18 * 60)).toBe(false);
  });
  it('daylight is dark at night and bright at noon', () => {
    expect(daylight(2 * 60)).toBe(0);
    expect(daylight(12 * 60)).toBe(1);
    expect(daylight(22 * 60)).toBe(0);
    expect(daylight(6 * 60 + 30)).toBeGreaterThan(0);
    expect(daylight(6 * 60 + 30)).toBeLessThan(1);
  });
});

describe('save migration', () => {
  it('upgrades a v1 save with defaults and keeps the player position', () => {
    const v1 = { version: 1, savedAt: 1, rngState: 5, gameMinutes: 700, player: { x: 1, y: 0, z: 2, yaw: 0.5, pitch: 0 }, money: 50, world: {} };
    const s = deserialize(JSON.stringify(v1));
    expect(s.version).toBe(SAVE_VERSION);
    expect(s.items.length).toBeGreaterThan(0);
    expect(s.build.caseUid).toBeNull();
    expect(s.screwBin.mobo).toBeGreaterThan(0);
    expect(s.player.x).toBe(-0.3); // pre-v9 saves start behind the new counter
    expect(s.money).toBe(50);
  });
  it('drops a dangling held id and keeps item positions', () => {
    const s = newGame(1);
    s.heldId = 'nope';
    s.items[0]!.x = 1.23;
    const back = deserialize(JSON.stringify(s));
    expect(back.heldId).toBeNull();
    expect(back.items[0]!.x).toBe(1.23);
  });
});
