import { describe, expect, it } from 'vitest';
import { PERKS, SHOP_ITEMS } from '../src/data/perks';
import { SAVE_VERSION, deserialize, newGame, serialize } from '../src/sim/core/save';
import { buyItem, buyPerk, dailyUpkeep, effects, perkPoints, price } from '../src/sim/progress/progress';

describe('perks and shop', () => {
  it('perk points come from levels and levels gate perks', () => {
    const s = newGame(1);
    expect(perkPoints(s)).toBe(0);
    expect(buyPerk(s, 'quick-hands')).toContain('Needs level');
    s.xp = 100; // level 2
    expect(perkPoints(s)).toBe(1);
    expect(buyPerk(s, 'quick-hands')).toContain('learned');
    expect(effects(s).holdMul).toBeCloseTo(0.7);
    expect(buyPerk(s, 'haggler')).toContain('No perk points');
    expect(buyPerk(s, 'quick-hands')).toContain('already');
  });

  it('every perk and item is well-formed', () => {
    expect(new Set(PERKS.map((p) => p.id)).size).toBe(PERKS.length);
    expect(new Set(SHOP_ITEMS.map((p) => p.id)).size).toBe(SHOP_ITEMS.length);
    for (const p of PERKS) expect(p.level).toBeGreaterThan(1);
  });

  it('buying tools changes gameplay effects and discounts apply', () => {
    const s = newGame(1);
    s.xp = 100;
    s.money = 1000;
    expect(buyItem(s, 'electric-driver')).toContain('Bought');
    expect(effects(s).holdMul).toBeCloseTo(0.5);
    expect(buyItem(s, 'electric-driver')).toContain('already');
    expect(buyItem(s, 'esd-mat')).toContain('Bought');
    expect(effects(s).esdMul).toBe(0);
    const ties = s.ties;
    buyItem(s, 'ties-pack');
    expect(s.ties).toBe(ties + 25);
    expect(buyItem(newGame(1), 'tool-wall')).toContain('Needs level');
    s.perks.push('cheap-supplies');
    expect(price(s, SHOP_ITEMS.find((i) => i.id === 'ties-pack')!)).toBe(9);
    const poor = newGame(1);
    poor.xp = 100;
    poor.money = 5;
    expect(buyItem(poor, 'esd-mat')).toContain('Not enough');
  });

  it('rent is charged once per day and never below zero', () => {
    const s = newGame(1);
    expect(dailyUpkeep(s, 1)).toBeNull();
    s.money = 100;
    expect(dailyUpkeep(s, 2)).toContain('rent paid');
    expect(s.money).toBe(70);
    expect(dailyUpkeep(s, 2)).toBeNull();
    s.money = 10;
    expect(dailyUpkeep(s, 3)).toContain('only pay $10');
    expect(s.money).toBe(0);
  });

  it('a rich state survives a save round trip', () => {
    const s = newGame(7);
    s.money = 1234;
    s.xp = 450;
    s.perks = ['quick-hands', 'haggler'];
    s.owned = ['electric-driver', 'signage'];
    s.ratings = [5, 4, 3];
    s.jobsDone = 3;
    s.ties = 7;
    s.batteries = 1;
    s.esdOn = true;
    s.hintCharges = 2;
    s.notes = 'hello';
    s.build.tied = { 'psu:atx24-0': true };
    s.build.bios = { xmp: true };
    const back = deserialize(serialize(s));
    expect(back).toEqual({ ...s, version: SAVE_VERSION });
  });
});

describe('tutorial objectives', () => {
  it('follows the job state and disappears after two finished jobs', async () => {
    const { objective } = await import('../src/sim/progress/tutorial');
    const { generateJob } = await import('../src/sim/jobs/jobs');
    const { Rng } = await import('../src/sim/core/rng');
    const s = newGame(1);
    expect(objective(s, true)).toContain('customer will walk in');
    expect(objective(s, false)).toContain('closed');
    let n = 0;
    s.job = generateJob(new Rng(1), 1, () => `t${n++}`, 0, 1).job;
    expect(objective(s, true)).toContain('waiting at the counter');
    s.job.state = 'diagnosing';
    expect(objective(s, true)).toContain('empty');
    s.build.caseUid = 'x';
    expect(objective(s, true)).toContain('workbench');
    s.job.state = 'repairing';
    expect(objective(s, true)).toContain('Fix it');
    s.job.state = 'waiting-pickup';
    expect(objective(s, true)).toContain('comes back');
    s.jobsDone = 2;
    expect(objective(s, true)).toBeNull();
  });
});
