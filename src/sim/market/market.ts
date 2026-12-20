/** PartPort: a fictional parts marketplace. Listings are generated deterministically per game day. */
import { PART_CATALOG, getPart } from '../../data/parts';
import type { SaveGame } from '../core/save';
import { Rng } from '../core/rng';
import type { PartInstance } from '../parts/types';
import { effects } from '../progress/progress';

export type SellerKind = 'official' | 'express' | 'discount' | 'grey' | 'used';

export interface Seller {
  id: string;
  name: string;
  kind: SellerKind;
  rating: number;
  priceMul: [number, number];
  /** Delivery time in game hours. */
  hours: [number, number];
  /** Chance that the part is dead on arrival. */
  doa: number;
  reviews: string[];
}

export const SELLERS: readonly Seller[] = [
  { id: 'portport-direct', name: 'PartPort Direct', kind: 'official', rating: 4.8, priceMul: [1, 1.05], hours: [8, 12], doa: 0.01, reviews: ['Exactly as described.', 'Sealed box, fast support.', 'Reliable, a bit pricey.'] },
  { id: 'rocket-parts', name: 'RocketParts Express', kind: 'express', rating: 4.6, priceMul: [1.15, 1.25], hours: [2, 3], doa: 0.01, reviews: ['Here in two hours!', 'Expensive but a lifesaver.', 'Perfect for emergencies.'] },
  { id: 'budget-bits', name: 'BudgetBits', kind: 'discount', rating: 4.1, priceMul: [0.85, 0.92], hours: [24, 36], doa: 0.04, reviews: ['Good price, slow shipping.', 'Box was dented but the part is fine.', 'One of mine died after a week.'] },
  { id: 'gadget-grabber', name: 'GadgetGrabber (3rd party)', kind: 'grey', rating: 3.2, priceMul: [0.68, 0.78], hours: [48, 72], doa: 0.14, reviews: ['Came in a plain bag, no box.', 'Dead on arrival, support never answered.', 'Cheap, and mine works. Lucky?', 'Serial number looked scratched off.'] },
  { id: 'second-spin', name: 'SecondSpin Refurb', kind: 'used', rating: 3.9, priceMul: [0.42, 0.65], hours: [12, 24], doa: 0.06, reviews: ['Condition was better than listed.', 'Worn, but it works.', 'Fan was dusty. Cleaned it, fine now.', 'Listed as Good, felt more like Fair.'] },
];

export type Grade = 'New' | 'Like new' | 'Good' | 'Fair' | 'Worn';
const GRADES: { grade: Grade; lo: number; hi: number }[] = [
  { grade: 'Like new', lo: 0.88, hi: 1 },
  { grade: 'Good', lo: 0.7, hi: 0.88 },
  { grade: 'Fair', lo: 0.5, hi: 0.7 },
  { grade: 'Worn', lo: 0.3, hi: 0.5 },
];

export interface Listing {
  id: string;
  partId: string;
  seller: Seller;
  price: number;
  hours: number;
  grade: Grade;
  reviews: string[];
}

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

export const dayOf = (gameMinutes: number): number => Math.floor(gameMinutes / 1440) + 1;

/** All listings for one part on one game day (same inputs, same listings). */
export function listingsFor(day: number, partId: string): Listing[] {
  const def = getPart(partId);
  const rng = new Rng(hash(`${day}:${partId}`));
  const out: Listing[] = [];
  const mk = (seller: Seller): void => {
    const price = Math.max(1, Math.round(def.price * (seller.priceMul[0] + rng.next() * (seller.priceMul[1] - seller.priceMul[0]))));
    const grade: Grade = seller.kind === 'used' ? rng.pick(GRADES).grade : 'New';
    const picks = [rng.pick(seller.reviews), rng.pick(seller.reviews)];
    out.push({ id: `${day}:${partId}:${seller.id}`, partId, seller, price, hours: rng.int(seller.hours[0], seller.hours[1]), grade, reviews: [...new Set(picks)] });
  };
  mk(SELLERS[0]!);
  for (const s of SELLERS.slice(1)) {
    if (s.kind === 'used' && def.category === 'paste') continue;
    if (rng.chance(s.kind === 'express' ? 0.7 : 0.6)) mk(s);
  }
  return out;
}

export function searchMarket(day: number, category: string, query: string): { part: { id: string; name: string; category: string }; listings: Listing[] }[] {
  const q = query.trim().toLowerCase();
  return PART_CATALOG.filter((p) => (category === 'all' || p.category === category) && (!q || p.name.toLowerCase().includes(q))).map((p) => ({ part: { id: p.id, name: p.name, category: p.category }, listings: listingsFor(day, p.id) }));
}

export type OrderStatus = 'shipping' | 'arrived' | 'unpacked' | 'returned';
export interface Order {
  id: string;
  partId: string;
  seller: string;
  price: number;
  readyAt: number;
  origin: 'new' | 'used';
  condition: number;
  doa: boolean;
  status: OrderStatus;
  partUid?: string;
}

/** A part that fails right away, per category (null = nothing meaningful can fail). */
export function doaFault(category: string): string | null {
  switch (category) {
    case 'psu': return 'psu-dead';
    case 'storage': return 'ssd-dead';
    case 'cooler': return 'fan-dead';
    case 'cpu':
    case 'ram':
    case 'gpu':
    case 'motherboard': return 'esd-damage';
    default: return null;
  }
}

export function placeOrder(s: SaveGame, listingId: string, rng: Rng): { ok: boolean; msg: string } {
  const [dayS, partId, sellerId] = listingId.split(':');
  const day = Number(dayS);
  if (day !== dayOf(s.gameMinutes) || !partId) return { ok: false, msg: 'That listing has expired. Prices change every day.' };
  const l = listingsFor(day, partId).find((x) => x.id === listingId);
  if (!l) return { ok: false, msg: 'That listing is gone.' };
  const cost = Math.round(l.price * effects(s).priceMul);
  if (s.money < cost) return { ok: false, msg: `Not enough money ($${cost}).` };
  const used = l.seller.kind === 'used';
  let condition = 1;
  if (used) {
    const g = GRADES.find((x) => x.grade === l.grade)!;
    condition = Math.min(1, Math.max(0.1, g.lo + rng.next() * (g.hi - g.lo) + (rng.next() - 0.5) * 0.3));
  }
  const doa = rng.chance(l.seller.doa) || (used && condition < 0.4 && rng.chance(0.4));
  s.money -= cost;
  s.orders.push({ id: `o${s.orderNo++}`, partId, seller: sellerId ?? l.seller.id, price: cost, readyAt: s.gameMinutes + l.hours * 60, origin: used ? 'used' : 'new', condition, doa, status: 'shipping' });
  return { ok: true, msg: `Ordered ${getPart(partId).name} from ${l.seller.name} for $${cost}. Arrives in about ${l.hours} h.` };
}

/** Orders whose delivery time has come. */
export const dueOrders = (s: SaveGame): Order[] => s.orders.filter((o) => o.status === 'shipping' && s.gameMinutes >= o.readyAt);

/** The part inside the box (created when the box is opened). */
export function unpack(s: SaveGame, orderId: string, nextUid: () => string): PartInstance | null {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o || (o.status !== 'arrived' && o.status !== 'shipping')) return null;
  const uid = nextUid();
  const def = getPart(o.partId);
  const inst: PartInstance = { uid, defId: o.partId, condition: o.condition, dust: o.origin === 'used' ? 0.2 : 0, serial: `PP${uid.replace(/\D/g, '')}`, origin: o.origin };
  if (def.category === 'storage') inst.sw = { os: 'none', drivers: { chipset: false, gpu: false, lan: false }, malware: false };
  if (def.category === 'paste') inst.uses = (def as { uses?: number }).uses ?? 1;
  const f = o.doa ? doaFault(def.category) : null;
  if (f) inst.fault = f;
  s.parts[uid] = inst;
  o.status = 'unpacked';
  o.partUid = uid;
  return inst;
}

export const RETURN_WINDOW_MIN = 72 * 60;

/** Returns refund + which world item ids to remove, or a refusal text. */
export function returnOrder(s: SaveGame, orderId: string, looseItemIds: Set<string>): { ok: boolean; msg: string; remove: string[] } {
  const o = s.orders.find((x) => x.id === orderId);
  if (!o || o.status === 'returned' || o.status === 'shipping') return { ok: false, msg: 'Nothing to return yet.', remove: [] };
  if (s.gameMinutes > o.readyAt + RETURN_WINDOW_MIN) return { ok: false, msg: 'The 3-day return window is over.', remove: [] };
  const remove: string[] = [];
  if (o.status === 'arrived') remove.push(`box:${o.id}`);
  else {
    if (!o.partUid || !looseItemIds.has(o.partUid)) return { ok: false, msg: 'The part must be loose in the shop (not installed in a PC) to send it back.', remove: [] };
    remove.push(o.partUid);
    delete s.parts[o.partUid];
  }
  const refund = o.doa || o.status === 'arrived' ? o.price : Math.round(o.price * 0.8);
  s.money += refund;
  o.status = 'returned';
  return { ok: true, msg: o.doa ? `Dead on arrival: full refund of $${refund}.` : o.status === 'returned' && refund === o.price ? `Refund of $${refund}.` : `Returned. $${refund} back (20 % restocking fee).`, remove };
}

/** What PartPort pays for a part you sell (scrap price when it is faulty). */
export function sellValue(inst: PartInstance): number {
  const def = getPart(inst.defId);
  if (inst.fault) return Math.max(1, Math.round(def.price * 0.1));
  return Math.max(1, Math.round(def.price * (0.25 + 0.35 * inst.condition)));
}

export function sellPart(s: SaveGame, uid: string): { ok: boolean; msg: string } {
  const inst = s.parts[uid];
  if (!inst) return { ok: false, msg: 'Nothing to sell.' };
  const v = sellValue(inst);
  s.money += v;
  delete s.parts[uid];
  return { ok: true, msg: `Sold ${getPart(inst.defId).name} for $${v}${inst.fault ? ' (scrap price)' : ''}.` };
}
