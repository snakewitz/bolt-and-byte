import { icon } from './icons';
import { NO_FILTERS, applyFilters, type Filters, type ProductRow, type SortKey } from '../sim/market/storefront';
import { CATS, cart, esc, home, list, orders, product, sell, sidebar, supplies, type OfferRow, type OrderRow, type SellRow, type SupplyRow } from './partportPages';
import type { Category } from '../sim/parts/types';

export interface StoreApi {
  money: () => number;
  atComputer: () => boolean;
  rows: () => ProductRow[];
  /** Name of the PC on the workbench, null when it is empty. */
  pcName: () => string | null;
  offers: (partId: string) => OfferRow[];
  offer: (listingId: string) => OfferRow | null;
  thumb: (partId: string) => string;
  buy: (listingId: string) => string;
  orders: () => OrderRow[];
  returnOrder: (id: string) => string;
  sellables: () => SellRow[];
  sell: (uid: string) => string;
  supplies: () => SupplyRow[];
  buySupply: (id: string) => string;
  click: () => void;
  close: () => void;
}

type Page = { kind: 'home' } | { kind: 'list' } | { kind: 'product'; id: string } | { kind: 'cart' } | { kind: 'orders' } | { kind: 'sell' } | { kind: 'supplies' };
const PAGE_SIZE = 12;

/** Full-screen "PartPort" web store opened at the shop computer (Amazon-style: departments, search, cart). */
export class PartPortStore {
  visible = false;
  private el: HTMLDivElement;
  private body: HTMLDivElement;
  private page: Page = { kind: 'home' };
  private history: Page[] = [];
  private filters: Filters = { ...NO_FILTERS };
  private sort: SortKey = 'featured';
  private shown = PAGE_SIZE;
  private fitsOnly = true;
  private cart: string[] = [];
  private flash: string[] = [];
  private thumbQueue: HTMLImageElement[] = [];
  private raf = 0;

  constructor(root: HTMLElement, private a: StoreApi) {
    this.el = document.createElement('div');
    this.el.className = 'partport';
    this.el.hidden = true;
    this.el.innerHTML = `<header class="pp-head"><div class="pp-logo" data-go="home">Part<b>Port</b></div>
      <form class="pp-search"><select class="pp-dept"><option value="all">All</option>${CATS.map(([c, l]) => `<option value="${c}">${esc(l)}</option>`).join('')}</select><input type="text" placeholder="Search PartPort" autocomplete="off"><button type="submit">Search</button></form>
      <div class="pp-acct"><span class="pp-balance"></span><span data-go="orders">Returns<br><b>&amp; Orders</b></span><span data-go="cart" class="pp-cart">${icon('cart')} <b class="pp-count">0</b></span><button class="pp-x" data-close>Leave computer (Esc)</button></div></header>
      <nav class="pp-nav"><span data-go="list" data-cat="all">\u2630 All</span><span data-go="home">Today's Deals</span>${CATS.map(([c, l]) => `<span data-go="list" data-cat="${c}">${esc(l)}</span>`).join('')}<span data-go="list" data-used>Used &amp; refurbished</span><span data-go="supplies">Workshop &amp; Supplies</span><span data-go="sell">Sell your parts</span></nav>
      <label class="pp-fit" hidden><input type="checkbox" data-fits checked> <span></span></label><div class="pp-flash" hidden></div><div class="pp-body"></div>`;
    root.appendChild(this.el);
    this.body = this.el.querySelector('.pp-body')!;
    this.el.addEventListener('click', (e) => this.onClick(e));
    this.el.addEventListener('change', (e) => this.onChange(e));
    this.el.addEventListener('keydown', (e) => e.stopPropagation());
    const form = this.el.querySelector<HTMLFormElement>('.pp-search')!;
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      this.a.click();
      const cat = form.querySelector<HTMLSelectElement>('.pp-dept')!.value as Category | 'all';
      this.filters = { ...NO_FILTERS, category: cat, query: form.querySelector('input')!.value };
      this.go({ kind: 'list' });
    });
  }

  show(v: boolean): void {
    this.visible = v;
    this.el.hidden = !v;
    if (v) {
      this.flash = [];
      this.render();
    }
  }

  /** Test/automation helpers. */
  get cartSize(): number {
    return this.cart.length;
  }

  private go(p: Page, push = true): void {
    if (push) this.history.push(this.page);
    this.page = p;
    this.shown = PAGE_SIZE;
    this.render();
    this.body.scrollTop = 0;
  }

  private onClick(e: MouseEvent): void {
    const t = e.target as HTMLElement;
    const at = (sel: string): HTMLElement | null => t.closest(sel);
    if (at('[data-close]')) return this.a.close();
    const add = at('[data-add]');
    if (add) {
      e.stopPropagation();
      this.a.click();
      this.cart.push(add.dataset['add']!);
      this.flash = ['Added to cart.'];
      return this.render();
    }
    const buyNow = at('[data-buynow]');
    if (buyNow) {
      this.a.click();
      this.flash = [this.a.buy(buyNow.dataset['buynow']!)];
      return this.render();
    }
    const rm = at('[data-rm]');
    if (rm) {
      this.cart.splice(Number(rm.dataset['rm']), 1);
      this.flash = [];
      return this.render();
    }
    if (at('[data-checkout]')) {
      this.a.click();
      const left: string[] = [];
      const msgs: string[] = [];
      for (const id of this.cart) {
        const m = this.a.buy(id);
        msgs.push(m);
        if (!/^ordered/i.test(m)) left.push(id);
      }
      this.cart = left;
      this.flash = msgs;
      return this.render();
    }
    const ret = at('[data-return]');
    if (ret) return this.say(this.a.returnOrder(ret.dataset['return']!));
    const sl = at('[data-sell]');
    if (sl) return this.say(this.a.sell(sl.dataset['sell']!));
    const sup = at('[data-supply]');
    if (sup) return this.say(this.a.buySupply(sup.dataset['supply']!));
    if (at('[data-more]')) {
      this.shown += PAGE_SIZE;
      return this.render();
    }
    const pr = at('[data-price]');
    if (pr) {
      const [lo, hi] = pr.dataset['price']!.split('-');
      this.filters = { ...this.filters, min: Number(lo), max: hi === 'x' ? Infinity : Number(hi) };
      this.shown = PAGE_SIZE;
      return this.render();
    }
    const mr = at('[data-minrating]');
    if (mr) {
      this.filters = { ...this.filters, minRating: Number(mr.dataset['minrating']) };
      return this.render();
    }
    const go = at('[data-go]');
    if (!go) return;
    this.a.click();
    const kind = go.dataset['go']!;
    if (kind === 'list') {
      const cat = (go.dataset['cat'] as Category | 'all' | undefined) ?? this.filters.category;
      this.filters = { ...NO_FILTERS, category: cat, usedOnly: go.hasAttribute('data-used') };
      this.go({ kind: 'list' });
    } else if (kind === 'product') this.go({ kind: 'product', id: go.dataset['id']! });
    else this.go({ kind } as Page);
  }

  private say(msg: string): void {
    this.a.click();
    this.flash = [msg];
    this.render();
  }

  private onChange(e: Event): void {
    const t = e.target as HTMLInputElement & HTMLSelectElement;
    if (t.hasAttribute('data-fits')) this.fitsOnly = t.checked;
    else if (t.hasAttribute('data-sort')) this.sort = t.value as SortKey;
    else if (t.dataset['brand']) {
      const b = t.dataset['brand'];
      this.filters = { ...this.filters, brands: t.checked ? [...this.filters.brands, b] : this.filters.brands.filter((x) => x !== b) };
    } else if (t.hasAttribute('data-used')) this.filters = { ...this.filters, usedOnly: t.checked };
    else return;
    this.shown = PAGE_SIZE;
    this.render();
  }

  private render(): void {
    if (!this.visible) return;
    const all = this.a.rows();
    const pc = this.a.pcName();
    const rows = pc && this.fitsOnly ? all.filter((r) => !r.unfit) : all;
    const fit = this.el.querySelector<HTMLElement>('.pp-fit')!;
    fit.hidden = pc === null;
    fit.querySelector('span')!.textContent = `Only show parts that fit the PC on your workbench${pc ? ` (${pc})` : ''}`;
    const atComputer = this.a.atComputer();
    this.el.querySelector('.pp-balance')!.innerHTML = `Balance<br><b>$${Math.floor(this.a.money())}</b>`;
    this.el.querySelector('.pp-count')!.textContent = String(this.cart.length);
    const fl = this.el.querySelector<HTMLElement>('.pp-flash')!;
    fl.hidden = this.flash.length === 0;
    fl.innerHTML = this.flash.map(esc).join('<br>');
    const p = this.page;
    let html = '';
    if (p.kind === 'home') html = home(all, rows);
    else if (p.kind === 'list') {
      const scope = applyFilters(rows, { ...this.filters, brands: [], min: 0, max: Infinity, minRating: 0, usedOnly: false }, 'featured');
      const counts = new Map<string, number>();
      for (const r of scope) counts.set(r.brand, (counts.get(r.brand) ?? 0) + 1);
      const brands = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([b]) => b).sort();
      html = list(applyFilters(rows, this.filters, this.sort).sort((a, b) => Number(b.same ?? false) - Number(a.same ?? false)), this.filters, this.sort, this.shown, sidebar(this.filters, brands, scope));
    } else if (p.kind === 'product') {
      const r = all.find((x) => x.id === p.id)!;
      const similar = rows.filter((x) => x.category === r.category && x.id !== r.id).sort((a, b) => Math.abs(a.listPrice - r.listPrice) - Math.abs(b.listPrice - r.listPrice)).slice(0, 5);
      html = product(r, this.a.offers(p.id), similar, atComputer);
    } else if (p.kind === 'cart') {
      html = cart(this.cart.map((id) => ({ id, offer: this.a.offer(id) })), this.a.money(), atComputer);
    } else if (p.kind === 'orders') html = orders(this.a.orders(), atComputer);
    else if (p.kind === 'sell') html = sell(this.a.sellables(), atComputer);
    else html = supplies(this.a.supplies(), atComputer);
    const keep = this.body.scrollTop;
    this.body.innerHTML = html;
    this.body.scrollTop = keep;
    this.queueThumbs();
  }

  /** Product photos are rendered a few per frame so opening a page never freezes the game. */
  private queueThumbs(): void {
    this.thumbQueue = [...this.body.querySelectorAll<HTMLImageElement>('img[data-thumb]')];
    cancelAnimationFrame(this.raf);
    const step = (): void => {
      for (let i = 0; i < 3; i++) {
        const im = this.thumbQueue.shift();
        if (!im) return;
        im.src = this.a.thumb(im.dataset['thumb']!) || im.src;
        im.classList.add('ready');
      }
      this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
}
