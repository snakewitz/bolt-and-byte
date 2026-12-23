/** HTML renderers for the PartPort storefront (Amazon-style). Pure string builders: no DOM access. */
import { icon } from './icons';
import { CATEGORY_LABELS, getPart } from '../data/parts';
import type { Category } from '../sim/parts/types';
import { plainInfo } from './partText';
import { reviewsOf, specsOf, type Filters, type ProductRow, type SortKey } from '../sim/market/storefront';

export interface OfferRow {
  id: string;
  partId: string;
  seller: string;
  kind: string;
  rating: number;
  grade: string;
  price: number;
  hours: number;
  reviews: string[];
}
export interface SupplyRow {
  id: string;
  kind: string;
  name: string;
  desc: string;
  price: number;
  level: number;
  owned: boolean;
}
export interface OrderRow { id: string; name: string; partId: string; seller: string; price: number; status: string; eta: string; canReturn: boolean }
export interface SellRow { uid: string; name: string; value: number; note: string }

export const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const CATS = Object.entries(CATEGORY_LABELS) as [Category, string][];

export const stars = (r: number): string => `<span class="pp-stars" style="--r:${r}" title="${r} out of 5"></span>`;
export const price = (p: number): string => `<span class="pp-price"><sup>$</sup>${p}</span>`;
const delivery = (h: number): string => (h <= 3 ? `<b>Express</b> delivery in about ${h} h` : `FREE delivery in about ${h} h`);
const img = (id: string, cls = ''): string => `<img class="pp-img ${cls}" data-thumb="${esc(id)}" alt="" src="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==">`;

/** Traffic light for people who do not know the specs. */
const fitLine = (r: ProductRow): string => (r.unfit === undefined ? '' : r.unfit ? `<div class="pp-fitline no">\u2717 Doesn't fit your PC: ${esc(r.unfit)}</div>` : `<div class="pp-fitline">\u2713 ${r.same ? 'Same model as in this PC' : 'Fits this PC'}</div>`);

export function card(r: ProductRow): string {
  const badge = r.stats.badge ? `<span class="pp-badge${r.stats.badge === 'Best Seller' ? ' bs' : ''}">${r.stats.badge}</span>` : '';
  return `<div class="pp-card" data-go="product" data-id="${esc(r.id)}">${badge}${img(r.id)}
    <div class="pp-title">${esc(r.name)}</div><div class="pp-small">${esc(plainInfo(getPart(r.id)))}</div>${fitLine(r)}
    <div class="pp-rate">${stars(r.stats.rating)} <span class="pp-link">${r.stats.reviews.toLocaleString('en-US')}</span></div>
    ${r.stats.bought ? `<div class="pp-small">${r.stats.bought}</div>` : ''}
    <div>${price(r.best.price)}${r.deal ? ` <span class="pp-deal">-${r.deal}%</span>` : ''} <span class="pp-small">List: $${r.listPrice}</span></div>
    ${r.usedFrom !== null ? `<div class="pp-small">Used &amp; refurbished from $${r.usedFrom}</div>` : ''}
    <div class="pp-small">${delivery(r.best.hours)}</div>
    <button class="pp-btn" data-add="${esc(r.best.listingId)}">Add to cart</button></div>`;
}

export function row(title: string, rows: ProductRow[]): string {
  if (!rows.length) return '';
  return `<section class="pp-box"><h2>${esc(title)}</h2><div class="pp-row">${rows.map(card).join('')}</div></section>`;
}

export function home(all: ProductRow[], fitting: ProductRow[]): string {
  const best = (c: Category): ProductRow => all.filter((r) => r.category === c).sort((a, b) => b.stats.reviews - a.stats.reviews)[0]!;
  const tiles = CATS.map(([c, label]) => `<div class="pp-tile" data-go="list" data-cat="${c}"><h3>${esc(label)}</h3>${img(best(c).id)}<span class="pp-link">Shop ${esc(label.toLowerCase())}</span></div>`).join('');
  const deals = fitting.filter((r) => r.deal).sort((a, b) => b.deal! - a.deal!).slice(0, 8);
  const sellers = [...fitting].sort((a, b) => b.stats.reviews - a.stats.reviews).slice(0, 8);
  return `<div class="pp-hero"><div><h1>Build it. Fix it. Deliver it.</h1><p>Free delivery on PartPort Direct orders. Express parts in as little as 2 hours.</p><button class="pp-btn big" data-go="list" data-cat="all">Shop all parts</button></div></div>
    <div class="pp-tiles">${tiles}</div>${row("Today's deals", deals)}${row('Best sellers', sellers)}`;
}

export function sidebar(f: Filters, brands: string[], rows: ProductRow[]): string {
  const cats = [['all', 'All departments'] as [string, string], ...CATS].map(([c, l]) => `<div class="pp-side-link${f.category === c ? ' on' : ''}" data-go="list" data-cat="${c}">${esc(l)}</div>`).join('');
  const br = brands.map((b) => `<label><input type="checkbox" data-brand="${esc(b)}"${f.brands.includes(b) ? ' checked' : ''}> ${esc(b)} <span class="pp-small">(${rows.filter((r) => r.brand === b).length})</span></label>`).join('');
  const buckets: [string, number, number][] = [['Any price', 0, Infinity], ['Under $50', 0, 50], ['$50 to $150', 50, 150], ['$150 to $400', 150, 400], ['$400 & above', 400, Infinity]];
  const pr = buckets.map(([l, lo, hi]) => `<div class="pp-side-link${f.min === lo && f.max === hi ? ' on' : ''}" data-price="${lo}-${hi === Infinity ? 'x' : hi}">${l}</div>`).join('');
  const rt = [0, 4].map((v) => `<div class="pp-side-link${f.minRating === v ? ' on' : ''}" data-minrating="${v}">${v ? `${stars(4)} &amp; up` : 'Any rating'}</div>`).join('');
  return `<aside class="pp-side"><h4>Department</h4>${cats}<h4>Brand</h4>${br}<h4>Price</h4>${pr}<h4>Customer reviews</h4>${rt}<h4>Condition</h4><label><input type="checkbox" data-used${f.usedOnly ? ' checked' : ''}> Used &amp; refurbished</label></aside>`;
}

export function list(rows: ProductRow[], f: Filters, sort: SortKey, shown: number, side: string): string {
  const title = f.query ? `"${esc(f.query)}"` : f.usedOnly ? 'Used &amp; refurbished' : f.category === 'all' ? 'All parts' : CATEGORY_LABELS[f.category];
  const opts: [SortKey, string][] = [['featured', 'Featured'], ['price-asc', 'Price: low to high'], ['price-desc', 'Price: high to low'], ['rating', 'Avg. customer review'], ['reviews', 'Most reviews']];
  return `<div class="pp-layout">${side}<div class="pp-main"><div class="pp-bar"><span>${rows.length ? `1-${Math.min(shown, rows.length)} of ${rows.length} results` : 'No results'} for <b>${title}</b></span>
    <label>Sort by <select data-sort>${opts.map(([k, l]) => `<option value="${k}"${k === sort ? ' selected' : ''}>${l}</option>`).join('')}</select></label></div>
    ${rows.length ? `<div class="pp-grid">${rows.slice(0, shown).map(card).join('')}</div>` : '<p class="pp-empty">No parts match your filters. Try removing one, or show parts that do not fit as well.</p>'}
    ${rows.length > shown ? '<button class="pp-btn big center" data-more>Show more results</button>' : ''}</div></div>`;
}

export function product(r: ProductRow, offers: OfferRow[], similar: ProductRow[], atComputer: boolean): string {
  const d = getPart(r.id);
  const best = offers.find((o) => o.id === r.best.listingId) ?? offers[0]!;
  const specs = specsOf(d);
  const table = specs.map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(v)}</td></tr>`).join('');
  const offerRows = offers.sort((a, b) => a.price - b.price).map((o) => `<tr class="${o.kind}"><td>${price(o.price)}</td><td>${o.grade === 'New' ? 'New' : esc(o.grade)}</td><td>${esc(o.seller)}<br>${stars(o.rating)}</td><td>${delivery(o.hours)}</td><td><button class="pp-btn sm" data-add="${esc(o.id)}">Add to cart</button></td></tr>`).join('');
  const reviews = reviewsOf(d).map((v) => `<div class="pp-review"><div><b>${esc(v.author)}</b> ${v.verified ? '<span class="pp-small ok">Verified purchase</span>' : ''}</div><div>${stars(v.stars)} <b>${esc(v.title)}</b></div><p>${esc(v.text)}</p></div>`).join('');
  return `<div class="pp-crumbs"><span class="pp-link" data-go="list" data-cat="${r.category}">\u2039 ${esc(CATEGORY_LABELS[r.category])}</span></div>
    <div class="pp-prod"><div class="pp-prod-img">${img(r.id, 'big')}</div>
      <div class="pp-prod-info"><h1>${esc(r.name)}</h1><div class="pp-link">Brand: ${esc(r.brand)}</div>
        <div class="pp-rate">${stars(r.stats.rating)} <span class="pp-link">${r.stats.reviews.toLocaleString('en-US')} ratings</span> ${r.stats.badge ? `<span class="pp-badge inline">${r.stats.badge}</span>` : ''}</div>
        ${r.stats.bought ? `<div class="pp-small">${r.stats.bought}</div>` : ''}<hr>
        <div>${r.deal ? `<span class="pp-deal">-${r.deal}%</span> ` : ''}${price(best.price)}</div><div class="pp-small">List price: $${r.listPrice}</div><hr>
        <h3>About this item</h3><p>${esc(plainInfo(d))}</p>${fitLine(r)}</div>
      <div class="pp-buybox">${price(best.price)}<div>${delivery(best.hours)}</div><div class="pp-ok">${best.grade === 'New' ? 'In stock' : `Condition: ${esc(best.grade)}`}</div><div class="pp-small">Sold by ${esc(best.seller)} ${stars(best.rating)}</div>
        <button class="pp-btn" data-add="${esc(best.id)}">Add to cart</button><button class="pp-btn buy" data-buynow="${esc(best.id)}"${atComputer ? '' : ' disabled'}>Buy now</button>
        ${atComputer ? '' : '<div class="pp-small">Ordering works at the shop computer.</div>'}</div></div>
    <section class="pp-box"><h2>Other sellers on PartPort</h2><table class="pp-offers">${offerRows}</table></section>
    <section class="pp-box"><details><summary>Technical details (for experts)</summary><table class="pp-specs">${table}</table></details></section>
    <section class="pp-box"><h2>Customer reviews</h2>${reviews}</section>${row('Customers also viewed', similar)}`;
}

export function cart(lines: { offer: OfferRow | null; id: string }[], money: number, atComputer: boolean): string {
  const ok = lines.filter((l) => l.offer);
  const total = ok.reduce((a, l) => a + l.offer!.price, 0);
  const rows = lines.map((l, i) => (l.offer ? `<div class="pp-line">${img(l.offer.partId, 'sm')}<div class="grow"><div class="pp-title">${esc(getPart(l.offer.partId).name)}</div><div class="pp-small ok">${l.offer.grade === 'New' ? 'In stock' : esc(l.offer.grade)} \u00b7 Sold by ${esc(l.offer.seller)}</div><span class="pp-link" data-rm="${i}">Delete</span></div><div>${price(l.offer.price)}</div></div>` : `<div class="pp-line"><div class="grow pp-small">An offer in your cart expired.</div><span class="pp-link" data-rm="${i}">Delete</span></div>`)).join('');
  return `<div class="pp-layout"><div class="pp-main"><section class="pp-box"><h2>Shopping Cart</h2>${rows || '<p class="pp-empty">Your cart is empty.</p>'}<div class="pp-sub">Subtotal (${ok.length} item${ok.length === 1 ? '' : 's'}): <b>$${total}</b></div></section></div>
    <aside class="pp-side buyside"><div>Subtotal: <b>$${total}</b></div><div class="pp-small">Your balance: $${Math.floor(money)}</div><button class="pp-btn buy" data-checkout${ok.length && atComputer && money >= total ? '' : ' disabled'}>Proceed to checkout</button>
      ${!atComputer ? '<div class="pp-small">Checkout works at the shop computer.</div>' : money < total ? '<div class="pp-small bad">Not enough money for everything: remove an item.</div>' : ''}</aside></div>`;
}

export function orders(list: OrderRow[], atComputer: boolean): string {
  const st = (o: OrderRow): string => (o.status === 'shipping' ? `<span class="pp-ok">On its way \u00b7 about ${o.eta}</span>` : o.status === 'arrived' ? '<span class="pp-ok">Delivered: the box is at the delivery spot by the door (pick it up, then F to open).</span>' : o.status === 'unpacked' ? 'Unpacked' : 'Returned');
  const rows = list.map((o) => `<div class="pp-line">${img(o.partId, 'sm')}<div class="grow"><div class="pp-title">${esc(o.name)}</div><div class="pp-small">${esc(o.seller)} \u00b7 $${o.price}</div><div>${st(o)}</div></div>${o.canReturn ? `<button class="pp-btn sm" data-return="${esc(o.id)}"${atComputer ? '' : ' disabled'}>Return item</button>` : ''}</div>`).join('');
  return `<div class="pp-main"><section class="pp-box"><h2>Your Orders</h2>${rows || '<p class="pp-empty">You have not ordered anything yet.</p>'}</section></div>`;
}

export function sell(list: SellRow[], atComputer: boolean): string {
  const rows = list.map((s) => `<div class="pp-line"><div class="grow"><div class="pp-title">${esc(s.name)}</div><div class="pp-small">${esc(s.note)}</div></div><div>Offer ${price(s.value)}</div><button class="pp-btn sm" data-sell="${esc(s.uid)}"${atComputer ? '' : ' disabled'}>Sell</button></div>`).join('');
  return `<div class="pp-main"><section class="pp-box"><h2>Sell your parts</h2><p class="pp-small">Loose parts lying around the shop. Faulty parts only fetch scrap prices.</p>${rows || '<p class="pp-empty">No loose parts to sell.</p>'}</section></div>`;
}

export function supplies(list: SupplyRow[], atComputer: boolean): string {
  const cards = list.map((s) => `<div class="pp-card nocursor"><div class="pp-emoji">${icon(s.id)}</div><div class="pp-title">${esc(s.name)}</div><div class="pp-small">${esc(s.desc)}</div><div>${price(s.price)}</div><div class="pp-small">${s.kind === 'tool' ? 'Tool' : s.kind === 'upgrade' ? 'Shop upgrade' : 'Supplies'} \u00b7 needs shop level ${s.level}</div>${s.owned ? '<div class="pp-ok">Owned</div>' : `<button class="pp-btn" data-supply="${esc(s.id)}"${atComputer ? '' : ' disabled'}>Buy now</button>`}</div>`).join('');
  return `<div class="pp-main"><section class="pp-box"><h2>Workshop &amp; Supplies</h2><div class="pp-grid">${cards}</div></section></div>`;
}
