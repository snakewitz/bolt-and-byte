/** Perk tree and shop catalog. Data only; effects are interpreted in sim/progress. */
export type Branch = 'speed' | 'diagnostics' | 'business' | 'logistics' | 'mastery';

export interface PerkDef {
  id: string;
  branch: Branch;
  name: string;
  desc: string;
  level: number;
}

export const BRANCH_LABEL: Record<Branch, string> = { speed: 'Speed', diagnostics: 'Diagnostics', business: 'Business', logistics: 'Logistics', mastery: 'Hardware mastery' };

export const PERKS: readonly PerkDef[] = [
  { id: 'quick-hands', branch: 'speed', name: 'Quick hands', desc: 'Screwing takes 30 % less time.', level: 2 },
  { id: 'fast-minigames', branch: 'speed', name: 'Practiced fingers', desc: 'Quick mode for assembly minigames unlocks after 1 success instead of 3.', level: 3 },
  { id: 'hint-charges', branch: 'diagnostics', name: 'Second opinion', desc: '+2 hint charges per job, even with hints off.', level: 2 },
  { id: 'analyst', branch: 'diagnostics', name: 'Analyst', desc: '+15 % XP from every job.', level: 4 },
  { id: 'haggler', branch: 'business', name: 'Haggler', desc: 'Customers have a 15 % bigger budget.', level: 2 },
  { id: 'tipper', branch: 'business', name: 'Charmer', desc: 'Tips are 50 % bigger.', level: 3 },
  { id: 'cheap-supplies', branch: 'logistics', name: 'Bulk buyer', desc: '10 % off everything in the shop.', level: 2 },
  { id: 'stockpile', branch: 'logistics', name: 'Stockpile', desc: 'Every morning: +5 cable ties and +1 CMOS battery.', level: 3 },
  { id: 'steady-hands', branch: 'mastery', name: 'Steady hands', desc: 'Half the static-zap risk without a strap.', level: 3 },
  { id: 'seat-master', branch: 'mastery', name: 'Seat master', desc: 'Assembly minigames never score below 85 %.', level: 4 },
];

export interface ShopItem {
  id: string;
  kind: 'tool' | 'upgrade' | 'supply';
  name: string;
  desc: string;
  price: number;
  level: number;
  /** Supplies: what you get. */
  grant?: { ties?: number; batteries?: number; screws?: number };
}

export const SHOP_ITEMS: readonly ShopItem[] = [
  { id: 'electric-driver', kind: 'tool', name: 'Electric screwdriver', desc: 'Screwing takes half the time.', price: 180, level: 2 },
  { id: 'esd-mat', kind: 'tool', name: 'ESD mat', desc: 'The bench mat removes static risk completely.', price: 120, level: 2 },
  { id: 'signage', kind: 'upgrade', name: 'Neon shop sign', desc: 'More customers: they arrive more often.', price: 250, level: 2 },
  { id: 'waiting-area', kind: 'upgrade', name: 'Waiting area', desc: 'Happy customers tip 25 % more.', price: 300, level: 3 },
  { id: 'tool-wall', kind: 'upgrade', name: 'Tool wall', desc: 'Everything within reach: screwing takes 10 % less time.', price: 200, level: 2 },
  { id: 'ties-pack', kind: 'supply', name: 'Cable ties (25)', desc: 'A bag of cable ties.', price: 10, level: 1, grant: { ties: 25 } },
  { id: 'battery-pack', kind: 'supply', name: 'CR2032 batteries (3)', desc: 'Spare CMOS batteries.', price: 8, level: 1, grant: { batteries: 3 } },
  { id: 'screw-pack', kind: 'supply', name: 'Screw assortment', desc: '+10 of every screw type.', price: 15, level: 1, grant: { screws: 10 } },
];

export const DAILY_RENT = 30;
