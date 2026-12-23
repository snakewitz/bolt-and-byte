/** Pure helpers for the PartPort storefront: spec sheets, ratings, reviews, product rows, filters. */
import { PART_CATALOG } from '../../data/parts';
import type { Category, PartDef } from '../parts/types';
import { listingsFor } from './market';

const hash = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
};

const STORAGE: Record<string, string> = { hdd35: '3.5" hard disk drive', ssd25: '2.5" SATA SSD', 'm2-nvme': 'M.2 NVMe SSD', 'm2-sata': 'M.2 SATA SSD' };
const COOLER: Record<string, string> = { stock: 'Stock air cooler', tower: 'Tower air cooler', lowprofile: 'Low-profile air cooler', aio: 'All-in-one liquid cooler' };
const size = (gb: number): string => (gb >= 1000 ? `${gb / 1000} TB` : `${gb} GB`);

/** The "technical details" table of a part. */
export function specsOf(d: PartDef): [string, string][] {
  const base: [string, string][] = [['Brand', d.brand], ['Model', d.model]];
  switch (d.category) {
    case 'case':
      return [...base, ['Motherboard support', d.formFactors.map((f) => f.toUpperCase()).join(' / ')], ['Power supply', d.psuFormFactor.toUpperCase()], ['Max. graphics card length', `${d.maxGpuMm} mm`], ['Max. CPU cooler height', `${d.maxCoolerMm} mm`], ['Radiator support', d.radSupport.length ? d.radSupport.map((r) => `${r} mm`).join(', ') : 'none'], ['Drive bays', `${d.bays35} x 3.5", ${d.bays25} x 2.5"`], ['Fan mounts', String(d.fanMounts.length)]];
    case 'psu':
      return [...base, ['Wattage', `${d.watts} W`], ['Efficiency', d.efficiency], ['Cabling', d.modular ? 'Fully modular' : 'Non-modular'], ['Format', d.formFactor.toUpperCase()], ['PCIe 8-pin cables', String(d.connectors.pcie8)], ['12VHPWR cable', d.connectors.hpwr12 ? 'Yes' : 'No']];
    case 'motherboard':
      return [...base, ['CPU socket', d.socket], ['Chipset', d.chipset], ['Form factor', d.formFactor.toUpperCase()], ['Memory', `${d.ramType}, ${d.dimmSlots} slots, up to ${d.maxRamMts} MT/s`], ['M.2 slots', String(d.m2Slots)], ['SATA ports', String(d.sataPorts)]];
    case 'cpu':
      return [...base, ['Socket', d.socket], ['Cores / threads', `${d.cores} / ${d.threads}`], ['Clock speed', `${d.baseGhz} GHz (boost ${d.boostGhz} GHz)`], ['Power (TDP)', `${d.tdp} W`], ['Integrated graphics', d.igpu ? 'Yes' : 'No']];
    case 'cooler':
      return [...base, ['Type', COOLER[d.kind] ?? d.kind], ['Height', d.kind === 'aio' ? `${d.radiatorMm ?? 0} mm radiator` : `${d.heightMm} mm`], ['Cooling capacity', `${d.tdpRating} W`], ['Sockets', d.sockets.join(', ')]];
    case 'ram':
      return [...base, ['Capacity', `${d.gb} GB`], ['Type', d.type], ['Speed', `${d.mts} MT/s`], ['CAS latency', `CL${d.cl}`], ['RGB lighting', d.rgb ? 'Yes' : 'No']];
    case 'gpu':
      return [...base, ['Graphics chip', d.chip], ['Video memory', `${d.vramGb} GB`], ['Card length', `${d.lengthMm} mm`], ['Slot width', `${d.slotWidth} slots`], ['Power (TDP)', `${d.tdp} W`], ['Power connectors', d.power.length ? d.power.join(' + ') : 'none (slot powered)'], ['Fans', String(d.fans)]];
    case 'storage':
      return [...base, ['Type', STORAGE[d.kind] ?? d.kind], ['Capacity', size(d.gb)], ...(d.rpm ? ([['Spindle speed', `${d.rpm} rpm`]] as [string, string][]) : [])];
    case 'fan':
      return [...base, ['Size', `${d.mm} mm`], ['Speed', `${d.rpm} rpm`], ['RGB lighting', d.rgb ? 'Yes' : 'No']];
    case 'paste':
      return [...base, ['Contents', `${d.uses} applications`]];
  }
}

export interface ProductStats {
  rating: number;
  reviews: number;
  bought: string;
  badge: 'Best Seller' | 'PartPort Choice' | null;
}

/** Stable pseudo-statistics per product (same part, same numbers, every time). */
export function productStats(d: PartDef): ProductStats {
  const h = hash(`stats:${d.id}`);
  const rating = Math.round((3.7 + ((h % 1000) / 1000) * 1.15) * 10) / 10;
  const reviews = Math.round(30 + (((h >>> 10) % 1000) / 1000) * (d.price < 100 ? 6200 : 1800));
  const bought = reviews > 4000 ? '5K+ bought in past month' : reviews > 1500 ? '2K+ bought in past month' : reviews > 500 ? '700+ bought in past month' : reviews > 150 ? '100+ bought in past month' : '';
  const badge = reviews > 3000 && rating >= 4.4 ? 'Best Seller' : rating >= 4.7 ? 'PartPort Choice' : null;
  return { rating, reviews, bought, badge };
}

export interface Review {
  stars: number;
  title: string;
  text: string;
  author: string;
  verified: boolean;
}

const AUTHORS = ['Dana K.', 'Marcus', 'sparky_77', 'Lena V.', 'Old Tom', 'build_queen', 'Priya', 'Jonas B.', 'CableGuy', 'Mia R.'];
const GOOD = [['Exactly what I needed', 'Arrived well packed and worked on the first try.'], ['Great value', 'Does the job and the price was fair. Would buy again.'], ['Solid part', 'Installed in ten minutes, no problems since.'], ['Five stars', 'My customers noticed the difference right away.']];
const OK = [['Does what it says', 'Nothing special, nothing wrong either.'], ['Decent, but check the specs', 'Make sure it fits your case and board before you order.']];
const BAD = [['Not for me', 'Had trouble with it and had to send it back.'], ['Disappointed', 'Looks fine but I expected more for the price.']];
const TOPIC: Record<Category, string> = { case: 'Lots of room to work in.', psu: 'Quiet, even under load.', motherboard: 'BIOS was easy to find my way around.', cpu: 'Runs cool and fast.', cooler: 'Temperatures dropped noticeably.', ram: 'Stable at the rated speed.', gpu: 'Frame rates are smooth.', storage: 'Boot times are short.', fan: 'Moves plenty of air.', paste: 'Spreads easily.' };

export function reviewsOf(d: PartDef): Review[] {
  const st = productStats(d);
  const out: Review[] = [];
  for (let i = 0; i < 4; i++) {
    const h = hash(`rev:${d.id}:${i}`);
    const roll = (h % 100) / 100;
    const stars = Math.max(1, Math.min(5, Math.round(st.rating + (roll < 0.15 ? -2.2 : roll < 0.4 ? -1 : 0.4))));
    const pool = stars >= 4 ? GOOD : stars === 3 ? OK : BAD;
    const [title, text] = pool[(h >>> 8) % pool.length]!;
    out.push({ stars, title: title!, text: `${text} ${stars >= 4 ? TOPIC[d.category] : ''}`.trim(), author: AUTHORS[(h >>> 16) % AUTHORS.length]!, verified: (h & 3) !== 0 });
  }
  return out.sort((a, b) => b.stars - a.stars);
}

export interface ProductRow {
  id: string;
  name: string;
  brand: string;
  category: Category;
  listPrice: number;
  /** Cheapest brand-new offer (price and listing id). */
  best: { price: number; listingId: string; hours: number };
  usedFrom: number | null;
  /** Percent below list price of the best offer, when it is a real deal. */
  deal: number | null;
  stats: ProductStats;
  /** Compared with the PC on the workbench: why it does not fit (null = fits, undefined = no PC there). */
  unfit?: string | null;
  /** The very model that is built into that PC. */
  same?: boolean;
}

/** One row per product for a game day. `priceMul` is the player's perk discount. */
export function buildRows(day: number, priceMul: number): ProductRow[] {
  return PART_CATALOG.map((d) => {
    const ls = listingsFor(day, d.id).map((l) => ({ ...l, price: Math.round(l.price * priceMul) }));
    const fresh = ls.filter((l) => l.grade === 'New');
    const best = fresh.reduce((a, b) => (b.price < a.price ? b : a), fresh[0]!);
    const used = ls.filter((l) => l.grade !== 'New');
    const pct = Math.round((1 - best.price / d.price) * 100);
    return {
      id: d.id,
      name: d.name,
      brand: d.brand,
      category: d.category,
      listPrice: d.price,
      best: { price: best.price, listingId: best.id, hours: best.hours },
      usedFrom: used.length ? Math.min(...used.map((l) => l.price)) : null,
      deal: pct >= 8 ? pct : null,
      stats: productStats(d),
    };
  });
}

export type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'rating' | 'reviews';
export interface Filters {
  category: Category | 'all';
  query: string;
  brands: string[];
  /** Price bucket upper/lower bound on the best price. */
  min: number;
  max: number;
  minRating: number;
  usedOnly: boolean;
}
export const NO_FILTERS: Filters = { category: 'all', query: '', brands: [], min: 0, max: Infinity, minRating: 0, usedOnly: false };

export function applyFilters(rows: readonly ProductRow[], f: Filters, sort: SortKey): ProductRow[] {
  const q = f.query.trim().toLowerCase();
  const price = (r: ProductRow): number => (f.usedOnly && r.usedFrom !== null ? r.usedFrom : r.best.price);
  const out = rows.filter((r) => (f.category === 'all' || r.category === f.category) && (!q || `${r.name} ${r.brand} ${r.category}`.toLowerCase().includes(q)) && (f.brands.length === 0 || f.brands.includes(r.brand)) && price(r) >= f.min && price(r) <= f.max && r.stats.rating >= f.minRating && (!f.usedOnly || r.usedFrom !== null));
  const by: Record<SortKey, (a: ProductRow, b: ProductRow) => number> = {
    featured: (a, b) => b.stats.reviews * b.stats.rating - a.stats.reviews * a.stats.rating,
    'price-asc': (a, b) => price(a) - price(b),
    'price-desc': (a, b) => price(b) - price(a),
    rating: (a, b) => b.stats.rating - a.stats.rating || b.stats.reviews - a.stats.reviews,
    reviews: (a, b) => b.stats.reviews - a.stats.reviews,
  };
  return out.sort(by[sort]);
}
