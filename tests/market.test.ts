import { describe, expect, it } from 'vitest';
import { PART_CATALOG } from '../src/data/parts';
import { Rng } from '../src/sim/core/rng';
import { newGame } from '../src/sim/core/save';
import { dayOf, doaFault, dueOrders, listingsFor, placeOrder, returnOrder, searchMarket, sellPart, sellValue, unpack, SELLERS } from '../src/sim/market/market';

describe('PartPort', () => {
  it('listings are deterministic per day and change between days', () => {
    const id = 'cpu-amd-ryzen-5-5600';
    const part = PART_CATALOG.find((p) => p.id === id) ?? PART_CATALOG.find((p) => p.category === 'cpu')!;
    expect(listingsFor(3, part.id)).toEqual(listingsFor(3, part.id));
    const a = listingsFor(3, part.id).map((l) => l.price).join();
    const b = listingsFor(4, part.id).map((l) => l.price).join();
    expect(a).not.toBe(b);
    for (const p of PART_CATALOG) {
      const ls = listingsFor(1, p.id);
      expect(ls.length).toBeGreaterThan(0);
      expect(ls[0]!.seller.kind).toBe('official');
      for (const l of ls) expect(l.price).toBeGreaterThan(0);
    }
    const kinds = new Set(SELLERS.map((s) => s.kind));
    expect(kinds.has('grey') && kinds.has('used')).toBe(true);
  });

  it('grey sellers are cheaper than the official one; used ones show a grade', () => {
    let cheaper = 0;
    let total = 0;
    for (const p of PART_CATALOG.filter((x) => x.price > 50)) {
      const ls = listingsFor(2, p.id);
      const off = ls[0]!;
      for (const l of ls) {
        if (l.seller.kind === 'grey') {
          total++;
          if (l.price < off.price) cheaper++;
        }
        if (l.seller.kind === 'used') expect(l.grade).not.toBe('New');
      }
    }
    expect(total).toBeGreaterThan(0);
    expect(cheaper).toBe(total);
  });

  it('search filters by category and text', () => {
    const all = searchMarket(1, 'all', '');
    expect(all.length).toBe(PART_CATALOG.length);
    expect(searchMarket(1, 'gpu', '').every((r) => r.part.category === 'gpu')).toBe(true);
    expect(searchMarket(1, 'all', 'zzzz-nothing').length).toBe(0);
  });

  it('orders: pay, ship, deliver, unpack; refuses when poor or expired', () => {
    const s = newGame(1);
    s.money = 5000;
    const ram = PART_CATALOG.find((p) => p.category === 'ram')!;
    const l = listingsFor(dayOf(s.gameMinutes), ram.id)[0]!;
    const rng = new Rng(9);
    const r = placeOrder(s, l.id, rng);
    expect(r.ok).toBe(true);
    expect(s.money).toBe(5000 - l.price);
    expect(dueOrders(s)).toHaveLength(0);
    s.gameMinutes += l.hours * 60 + 1;
    expect(dueOrders(s)).toHaveLength(1);
    s.orders[0]!.status = 'arrived';
    let n = 0;
    const inst = unpack(s, s.orders[0]!.id, () => `u${n++}`)!;
    expect(inst.defId).toBe(ram.id);
    expect(s.parts[inst.uid]).toBeDefined();
    s.gameMinutes += 2 * 1440;
    expect(placeOrder(s, l.id, rng).ok).toBe(false); // listing expired (prices change daily)
    const poor = newGame(1);
    poor.money = 1;
    expect(placeOrder(poor, listingsFor(1, ram.id)[0]!.id, rng).msg).toContain('Not enough');
  });

  it('dead-on-arrival parts are refunded in full, others minus a restocking fee', () => {
    const s = newGame(1);
    s.money = 1000;
    const gpu = PART_CATALOG.find((p) => p.category === 'gpu')!;
    const l = listingsFor(1, gpu.id)[0]!;
    placeOrder(s, l.id, new Rng(1));
    const o = s.orders[0]!;
    o.doa = true;
    o.status = 'arrived';
    let n = 0;
    const inst = unpack(s, o.id, () => `d${n++}`)!;
    expect(inst.fault).toBe(doaFault('gpu'));
    const money = s.money;
    const res = returnOrder(s, o.id, new Set([inst.uid]));
    expect(res.ok).toBe(true);
    expect(s.money).toBe(money + o.price);
    expect(s.parts[inst.uid]).toBeUndefined();
    // a working part costs a fee
    placeOrder(s, l.id, new Rng(2));
    const o2 = s.orders[1]!;
    o2.doa = false;
    const i2 = unpack(s, o2.id, () => `d${n++}`)!;
    expect(returnOrder(s, o2.id, new Set()).ok).toBe(false);
    const m2 = s.money;
    expect(returnOrder(s, o2.id, new Set([i2.uid])).ok).toBe(true);
    expect(s.money).toBe(m2 + Math.round(o2.price * 0.8));
    s.gameMinutes += 100 * 60;
    expect(returnOrder(s, o2.id, new Set()).ok).toBe(false);
  });

  it('selling pays by condition, scrap for faulty parts', () => {
    const s = newGame(1);
    const ram = PART_CATALOG.find((p) => p.category === 'ram')!;
    s.parts['a'] = { uid: 'a', defId: ram.id, condition: 1, dust: 0, serial: 'x', origin: 'new' };
    s.parts['b'] = { uid: 'b', defId: ram.id, condition: 1, dust: 0, serial: 'y', origin: 'used', fault: 'ram-bad' };
    expect(sellValue(s.parts['b']!)).toBeLessThan(sellValue(s.parts['a']!));
    const m = s.money;
    expect(sellPart(s, 'b').msg).toContain('scrap');
    expect(s.money).toBeGreaterThan(m);
    expect(s.parts['b']).toBeUndefined();
  });
});
