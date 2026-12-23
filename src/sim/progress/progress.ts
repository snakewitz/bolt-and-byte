/** Perks, shop purchases and their gameplay effects. Pure functions over (a slice of) the save. */
import { DAILY_RENT, PERKS, SHOP_ITEMS, type PerkDef, type ShopItem } from '../../data/perks';
import type { SaveGame } from '../core/save';
import { level } from '../jobs/jobs';

export { DAILY_RENT };
export type Progress = Pick<SaveGame, 'xp' | 'perks' | 'owned'>;

export const perkById = (id: string): PerkDef | undefined => PERKS.find((p) => p.id === id);
export const itemById = (id: string): ShopItem | undefined => SHOP_ITEMS.find((i) => i.id === id);

/** One point per level gained, one point per perk. */
export const perkPoints = (p: Progress): number => level(p.xp) - 1 - p.perks.length;

export interface Effects {
  /** Multiplier on screw time. */
  holdMul: number;
  /** Successful minigames needed before Auto switches to quick mode. */
  quickAfter: number;
  /** Multiplier on the static-zap chance (0 = no risk). */
  esdMul: number;
  hintCharges: number;
  budgetMul: number;
  tipMul: number;
  xpMul: number;
  priceMul: number;
  qualityFloor: number;
  /** Game minutes between customers. */
  arrival: [number, number];
}

export function effects(p: Progress): Effects {
  const has = (id: string): boolean => p.perks.includes(id) || p.owned.includes(id);
  return {
    holdMul: (has('quick-hands') ? 0.7 : 1) * (has('electric-driver') ? 0.5 : 1) * (has('tool-wall') ? 0.9 : 1),
    quickAfter: has('fast-minigames') ? 1 : 3,
    esdMul: has('esd-mat') ? 0 : has('steady-hands') ? 0.5 : 1,
    hintCharges: has('hint-charges') ? 3 : 1, // every job comes with one hint
    budgetMul: has('haggler') ? 1.15 : 1,
    tipMul: (has('tipper') ? 1.5 : 1) * (has('waiting-area') ? 1.25 : 1),
    xpMul: has('analyst') ? 1.15 : 1,
    priceMul: has('cheap-supplies') ? 0.9 : 1,
    qualityFloor: has('seat-master') ? 0.85 : 0,
    arrival: has('signage') ? [12, 25] : [20, 40],
  };
}

export const price = (p: Progress, item: ShopItem): number => Math.round(item.price * effects(p).priceMul);

export function buyPerk(s: SaveGame, id: string): string {
  const perk = perkById(id);
  if (!perk) return 'Unknown perk.';
  if (s.perks.includes(id)) return 'You already have this perk.';
  if (level(s.xp) < perk.level) return `Needs level ${perk.level}.`;
  if (perkPoints(s) < 1) return 'No perk points left. Level up to earn more.';
  s.perks.push(id);
  return `Perk learned: ${perk.name}.`;
}

export function buyItem(s: SaveGame, id: string): string {
  const item = itemById(id);
  if (!item) return 'Unknown item.';
  if (item.kind !== 'supply' && s.owned.includes(id)) return 'You already own this.';
  if (level(s.xp) < item.level) return `Needs level ${item.level}.`;
  const cost = price(s, item);
  if (s.money < cost) return `Not enough money ($${cost}).`;
  s.money -= cost;
  if (item.kind === 'supply') {
    const g = item.grant ?? {};
    s.ties += g.ties ?? 0;
    s.batteries += g.batteries ?? 0;
    if (g.screws) for (const k of Object.keys(s.screwBin) as (keyof SaveGame['screwBin'])[]) s.screwBin[k] += g.screws;
  } else s.owned.push(id);
  return `Bought: ${item.name} ($${cost}).`;
}

/** Charged once per game day at midnight; money never goes below zero. Returns a message when something happened. */
export function dailyUpkeep(s: SaveGame, day: number): string | null {
  if (day <= s.lastUpkeepDay) return null;
  s.lastUpkeepDay = day;
  if (day < 2) return null;
  const paid = Math.min(s.money, DAILY_RENT);
  s.money -= paid;
  if (s.perks.includes('stockpile')) {
    s.ties += 5;
    s.batteries += 1;
  }
  return paid < DAILY_RENT ? `Day ${day}: you could only pay $${paid} of the $${DAILY_RENT} rent.` : `Day ${day}: rent paid ($${DAILY_RENT}).`;
}

/** Quality of an assembly minigame after perks. */
export const seatQuality = (p: Progress, q: number): number => Math.max(q, effects(p).qualityFloor);
