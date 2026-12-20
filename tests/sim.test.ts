import { describe, expect, it } from 'vitest';
import { EventBus } from '../src/sim/core/events';
import { Rng } from '../src/sim/core/rng';
import { MemoryStore, deserialize, loadFromSlot, newGame, saveToSlot, serialize } from '../src/sim/core/save';

describe('Rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng(1234);
    const b = new Rng(1234);
    for (let i = 0; i < 100; i++) expect(a.next()).toBe(b.next());
  });

  it('differs for different seeds and stays in [0,1)', () => {
    const a = new Rng(1);
    const b = new Rng(2);
    expect(a.next()).not.toBe(b.next());
    const r = new Rng(99);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('can save and restore its state', () => {
    const a = new Rng(7);
    a.next();
    const state = a.getState();
    const x = a.next();
    const b = new Rng(0);
    b.setState(state);
    expect(b.next()).toBe(x);
  });

  it('weighted pick respects zero weights', () => {
    const r = new Rng(5);
    for (let i = 0; i < 200; i++) {
      expect(r.weighted([{ item: 'a', weight: 0 }, { item: 'b', weight: 1 }])).toBe('b');
    }
  });
});

describe('save/load', () => {
  it('round-trips a game state', () => {
    const s = newGame(42);
    s.money = 1234;
    s.player.x = 3.5;
    s.world['foo'] = { bar: [1, 2, 3] };
    expect(deserialize(serialize(s))).toEqual(s);
  });

  it('stores and loads from a slot', () => {
    const store = new MemoryStore();
    const s = newGame(1);
    s.money = 99;
    saveToSlot(store, 'a', s);
    expect(loadFromSlot(store, 'a')?.money).toBe(99);
    expect(loadFromSlot(store, 'missing')).toBeNull();
  });

  it('rejects saves from the future and ignores corrupt data', () => {
    expect(() => deserialize(JSON.stringify({ version: 999 }))).toThrow();
    const store = new MemoryStore();
    store.setItem('bolt-and-byte:save:x', '{not json');
    expect(loadFromSlot(store, 'x')).toBeNull();
  });
});

describe('EventBus', () => {
  it('delivers payloads and supports unsubscribe', () => {
    const bus = new EventBus<{ hello: { n: number } }>();
    const got: number[] = [];
    const off = bus.on('hello', (p) => got.push(p.n));
    bus.emit('hello', { n: 1 });
    off();
    bus.emit('hello', { n: 2 });
    expect(got).toEqual([1]);
  });
});
