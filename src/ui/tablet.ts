import { FAULTS } from '../data/faults';
import { CATEGORY_LABELS, PART_CATALOG } from '../data/parts';
import { DIAGNOSIS_FEE, quoteTotal, type Job, type Quote } from '../sim/jobs/jobs';

/** The shop tablet (Tab): Job / Build / Notes / Catalog tabs. */
export interface JobApi {
  job: () => Job | null;
  stats: () => { xp: number; level: number; rating: number | null; done: number };
  sendQuote: (q: Quote) => string;
  notify: () => string;
  skip: () => string;
  hints: () => 'off' | 'subtle' | 'strong';
  hintCharges: () => number;
  useHint: () => string;
}

export interface ProgressApi {
  info: () => {
    points: number;
    level: number;
    money: number;
    atComputer: boolean;
    perks: { id: string; branch: string; name: string; desc: string; level: number; owned: boolean }[];
    items: { id: string; kind: string; name: string; desc: string; price: number; level: number; owned: boolean }[];
  };
  buyPerk: (id: string) => string;
  buyItem: (id: string) => string;
}

export interface MarketApi {
  money: () => number;
  atComputer: () => boolean;
  categories: () => { id: string; label: string }[];
  search: (cat: string, q: string) => { part: { id: string; name: string; category: string }; listings: { id: string; seller: string; kind: string; rating: number; grade: string; price: number; hours: number; reviews: string[] }[] }[];
  orders: () => { id: string; name: string; seller: string; price: number; status: string; eta: string; canReturn: boolean }[];
  sellables: () => { uid: string; name: string; value: number; note: string }[];
  buy: (listingId: string) => string;
  returnOrder: (orderId: string) => string;
  sell: (uid: string) => string;
}

export interface BuildLine {
  level: 'ok' | 'issue' | 'blocked';
  text: string;
}

export class Tablet {
  private el: HTMLDivElement;
  private body: HTMLDivElement;
  private tab: 'job' | 'build' | 'perks' | 'shop' | 'market' | 'notes' | 'catalog' | 'extra' = 'job';
  private extra: ((body: HTMLElement) => void) | null = null;
  private mkSub: 'browse' | 'orders' | 'sell' = 'browse';
  private mkCat = 'all';
  private mkQuery = '';
  visible = false;

  constructor(root: HTMLElement, private getNotes: () => string, private setNotes: (t: string) => void, private onClick: () => void, private getBuild: () => BuildLine[] = () => [], private jobs?: JobApi, private progress?: ProgressApi, private market?: MarketApi) {
    this.el = document.createElement('div');
    this.el.className = 'tablet';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="tablet-frame">
        <div class="tablet-tabs">
          <button data-tab="job">Job</button><button data-tab="build">Build</button><button data-tab="perks">Perks</button><button data-tab="shop">Shop</button><button data-tab="market">PartPort</button><button data-tab="notes">Notes</button><button data-tab="catalog">Catalog</button>
          <span class="tablet-close">Tab / Esc to close</span>
        </div>
        <div class="tablet-body"></div>
      </div>`;
    root.appendChild(this.el);
    this.body = this.el.querySelector('.tablet-body')!;
    this.el.querySelectorAll('button').forEach((b) =>
      b.addEventListener('click', () => {
        this.onClick();
        this.tab = b.dataset['tab'] as typeof this.tab;
        this.render();
      }),
    );
  }

  /** Adds a feature-flagged tab (see src/flags.ts). */
  setExtraTab(label: string, render: (body: HTMLElement) => void): void {
    this.extra = render;
    const b = document.createElement('button');
    b.dataset['tab'] = 'extra';
    b.textContent = label;
    b.addEventListener('click', () => {
      this.tab = 'extra';
      this.render();
    });
    this.el.querySelector('.tablet-close')!.before(b);
  }

  show(v: boolean, tab?: 'job' | 'shop'): void {
    if (v && tab) this.tab = tab;
    this.visible = v;
    this.el.hidden = !v;
    if (v) this.render();
  }

  private text(parent: HTMLElement, text: string, cls = ''): void {
    const d = document.createElement('div');
    d.className = cls;
    d.textContent = text;
    parent.appendChild(d);
  }

  private btn(parent: HTMLElement, label: string, run: () => void, secondary = false): void {
    const b = document.createElement('button');
    b.textContent = label;
    if (secondary) b.className = 'sec';
    b.addEventListener('click', run);
    parent.appendChild(b);
  }

  private renderJob(): void {
    const api = this.jobs;
    this.body.appendChild(Object.assign(document.createElement('h2'), { textContent: 'Current job' }));
    if (!api) return;
    const st = api.stats();
    const job = api.job();
    this.text(this.body, `Level ${st.level} \u00b7 ${st.xp} XP \u00b7 ${st.done} jobs done \u00b7 rating ${st.rating === null ? '\u2013' : st.rating.toFixed(1)}`, 'muted');
    const card = document.createElement('div');
    card.className = 'job-card';
    this.body.appendChild(card);
    const msg = document.createElement('div');
    msg.className = 'muted';
    const act = (fn: () => string): void => {
      this.onClick();
      const res = fn();
      this.render();
      const m = this.body.querySelector('.job-msg');
      if (m) m.textContent = res;
    };
    if (!job) {
      this.text(card, 'No active job. Customers walk in during opening hours.');
      this.btn(card, 'Skip time until the next customer', () => act(api.skip), true);
    } else {
      this.text(card, `Ticket ${job.id} \u00b7 ${job.customer.name}`);
      this.text(card, `Customer says: \u201C${job.symptom}\u201D`);
      this.text(card, `State: ${job.state}`, 'muted');
      if (job.state === 'diagnosing') {
        const q: Quote = job.quote ?? { diagnosis: DIAGNOSIS_FEE, labor: 0, parts: 0 };
        const row = document.createElement('p');
        const mk = (label: string, id: string, v: number): void => {
          row.append(`${label} $`);
          const i = document.createElement('input');
          i.type = 'number';
          i.min = '0';
          i.id = id;
          i.value = String(v);
          row.append(i, ' ');
        };
        mk('diagnosis', 'q-d', q.diagnosis);
        mk('labor', 'q-l', q.labor);
        mk('parts', 'q-p', q.parts);
        card.appendChild(row);
        this.btn(card, 'Send quote to customer', () => {
          const v = (id: string): number => Math.max(0, Number((card.querySelector(`#${id}`) as HTMLInputElement).value) || 0);
          act(() => api.sendQuote({ diagnosis: v('q-d'), labor: v('q-l'), parts: v('q-p') }));
        });
      } else if (job.quote) this.text(card, `Agreed price: $${quoteTotal(job.quote)}`);
      if (job.state === 'repairing') this.btn(card, 'Repair done: notify customer', () => act(api.notify));
      if (job.state === 'repairing' || job.state === 'waiting-pickup') this.btn(card, 'Skip time', () => act(api.skip), true);
      const h = api.hints();
      if (h === 'off' && api.hintCharges() > 0) this.btn(card, `Use a hint charge (${api.hintCharges()} left)`, () => act(api.useHint), true);
      if (h !== 'off') {
        this.text(card, 'Knowledge base:', 'muted');
        const kb = h === 'strong' ? job.faults.map((f) => FAULTS[f].kb) : [FAULTS[job.faults[0]!].kb];
        for (const t of kb) this.text(card, `\u2022 ${t}`, 'muted');
      }
    }
    msg.className = 'muted job-msg';
    this.body.appendChild(msg);
  }

  private renderMarket(): void {
    const api = this.market;
    if (!api) return;
    const at = api.atComputer();
    this.body.appendChild(Object.assign(document.createElement('h2'), { textContent: `PartPort \u00b7 $${Math.floor(api.money())}` }));
    if (!at) this.text(this.body, 'Ordering, returns and selling work at the shop computer (press E there). Browsing is free.', 'muted');
    const nav = document.createElement('div');
    for (const [id, label] of [['browse', 'Browse'], ['orders', 'My orders'], ['sell', 'Sell parts']] as const) this.btn(nav, label, () => { this.onClick(); this.mkSub = id; this.render(); }, this.mkSub !== id);
    this.body.appendChild(nav);
    const msg = document.createElement('div');
    msg.className = 'muted job-msg';
    const run = (fn: () => string): void => {
      this.onClick();
      const res = fn();
      this.render();
      const m = this.body.querySelector('.job-msg');
      if (m) m.textContent = res;
    };
    if (this.mkSub === 'browse') {
      const bar = document.createElement('div');
      bar.className = 'mk-bar';
      const sel = document.createElement('select');
      sel.innerHTML = [{ id: 'all', label: 'All categories' }, ...api.categories()].map((c) => `<option value="${c.id}"${c.id === this.mkCat ? ' selected' : ''}>${c.label}</option>`).join('');
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.placeholder = 'Search parts...';
      inp.value = this.mkQuery;
      const results = document.createElement('div');
      const fill = (): void => {
        results.replaceChildren();
        const rows = api.search(this.mkCat, this.mkQuery);
        if (!rows.length) this.text(results, 'No parts found.', 'muted');
        for (const r of rows) {
          const card = document.createElement('div');
          card.className = 'job-card';
          this.text(card, r.part.name);
          for (const l of r.listings) {
            const row = document.createElement('div');
            row.className = `mk-row ${l.kind}`;
            row.textContent = `${l.seller} \u2605${l.rating.toFixed(1)} \u00b7 ${l.grade} \u00b7 ~${l.hours} h \u00b7 $${l.price} \u00b7 \u201C${l.reviews.join(' / ')}\u201D `;
            const b = document.createElement('button');
            b.textContent = 'Buy';
            b.disabled = !at;
            b.addEventListener('click', () => run(() => api.buy(l.id)));
            row.appendChild(b);
            card.appendChild(row);
          }
          results.appendChild(card);
        }
      };
      sel.addEventListener('change', () => { this.mkCat = sel.value; fill(); });
      inp.addEventListener('input', () => { this.mkQuery = inp.value; fill(); });
      inp.addEventListener('keydown', (e) => e.stopPropagation());
      bar.append(sel, inp);
      this.body.append(bar, results);
      fill();
    } else if (this.mkSub === 'orders') {
      const list = api.orders();
      if (!list.length) this.text(this.body, 'No orders yet.', 'muted');
      for (const o of list) {
        const card = document.createElement('div');
        card.className = 'job-card';
        this.text(card, `${o.name} \u00b7 $${o.price} \u00b7 ${o.seller}`);
        this.text(card, o.status === 'shipping' ? `On its way, about ${o.eta}` : o.status === 'arrived' ? 'Delivered: the box is at the delivery spot by the door (pick up, then F to open).' : o.status === 'unpacked' ? 'Unpacked' : 'Returned', 'muted');
        if (o.canReturn) {
          this.btn(card, 'Return', () => run(() => api.returnOrder(o.id)), true);
          if (!at) (card.lastChild as HTMLButtonElement).disabled = true;
        }
        this.body.appendChild(card);
      }
    } else {
      const list = api.sellables();
      this.text(this.body, 'Loose parts lying around the shop. Faulty parts only fetch scrap prices.', 'muted');
      if (!list.length) this.text(this.body, 'No loose parts to sell.', 'muted');
      for (const p of list) {
        const card = document.createElement('div');
        card.className = 'job-card';
        this.text(card, `${p.name} \u00b7 offer $${p.value}`);
        this.text(card, p.note, 'muted');
        this.btn(card, 'Sell', () => run(() => api.sell(p.uid)));
        if (!at) (card.lastChild as HTMLButtonElement).disabled = true;
        this.body.appendChild(card);
      }
    }
    this.body.appendChild(msg);
  }

  private renderProgress(tab: 'perks' | 'shop'): void {
    const api = this.progress;
    if (!api) return;
    const info = api.info();
    const msg = document.createElement('div');
    msg.className = 'muted job-msg';
    const buy = (fn: () => string): void => {
      this.onClick();
      const res = fn();
      this.render();
      const m = this.body.querySelector('.job-msg');
      if (m) m.textContent = res;
    };
    if (tab === 'perks') {
      this.body.appendChild(Object.assign(document.createElement('h2'), { textContent: `Perks (${info.points} point${info.points === 1 ? '' : 's'} left, level ${info.level})` }));
      for (const p of info.perks) {
        const card = document.createElement('div');
        card.className = 'job-card';
        this.text(card, `${p.branch.toUpperCase()} \u00b7 ${p.name} (level ${p.level})`);
        this.text(card, p.desc, 'muted');
        if (p.owned) this.text(card, 'Learned', 'muted');
        else this.btn(card, 'Learn', () => buy(() => api.buyPerk(p.id)));
        this.body.appendChild(card);
      }
    } else {
      this.body.appendChild(Object.assign(document.createElement('h2'), { textContent: `Shop \u00b7 $${Math.floor(info.money)}` }));
      if (!info.atComputer) this.text(this.body, 'Orders are placed at the shop computer. Walk over and press E.', 'muted');
      for (const i of info.items) {
        const card = document.createElement('div');
        card.className = 'job-card';
        this.text(card, `${i.name} \u00b7 $${i.price} (level ${i.level})`);
        this.text(card, i.desc, 'muted');
        if (i.owned) this.text(card, 'Owned', 'muted');
        else {
          this.btn(card, 'Buy', () => buy(() => api.buyItem(i.id)));
          if (!info.atComputer) (card.lastChild as HTMLButtonElement).disabled = true;
        }
        this.body.appendChild(card);
      }
    }
    this.body.appendChild(msg);
  }

  private renderCatalog(): void {
    this.body.innerHTML = '<h2>Parts catalog</h2><p class="muted">Every part that exists in the game, with its list price (PartPort prices vary).</p>';
    for (const [cat, label] of Object.entries(CATEGORY_LABELS)) {
      const parts = PART_CATALOG.filter((p) => p.category === cat);
      if (parts.length === 0) continue;
      const det = document.createElement('details');
      const sum = document.createElement('summary');
      sum.textContent = `${label} (${parts.length})`;
      det.appendChild(sum);
      for (const p of parts) {
        const row = document.createElement('div');
        row.className = 'build-line ok';
        row.textContent = `${p.name} - ${p.price} $`;
        det.appendChild(row);
      }
      this.body.appendChild(det);
    }
  }

  private render(): void {
    this.el.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset['tab'] === this.tab));
    this.body.replaceChildren();
    if (this.tab === 'job') {
      this.renderJob();
    } else if (this.tab === 'market') {
      this.renderMarket();
    } else if (this.tab === 'perks' || this.tab === 'shop') {
      this.renderProgress(this.tab);
    } else if (this.tab === 'build') {
      this.body.innerHTML = '<h2>Build check</h2>';
      const lines = this.getBuild();
      if (lines.length === 0) this.body.insertAdjacentHTML('beforeend', '<p class="muted">Nothing on the workbench yet. Take a case from the parts crate and put it on the build spot.</p>');
      for (const l of lines) {
        const d = document.createElement('div');
        d.className = `build-line ${l.level}`;
        d.textContent = l.text;
        this.body.appendChild(d);
      }
    } else if (this.tab === 'extra') {
      this.extra?.(this.body);
    } else if (this.tab === 'catalog') {
      this.renderCatalog();
    } else {
      const ta = document.createElement('textarea');
      ta.placeholder = 'Write your own notes here. They are saved with the game.';
      ta.value = this.getNotes();
      ta.addEventListener('input', () => this.setNotes(ta.value));
      this.body.innerHTML = '<h2>Notes</h2>';
      this.body.appendChild(ta);
    }
  }
}
