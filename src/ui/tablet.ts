import { FAULTS, type FaultDef, type FaultId } from '../data/faults';
import { CATEGORY_LABELS, PART_CATALOG } from '../data/parts';
import { MAX_ROUNDS, quoteTotal, type Job, type Quote } from '../sim/jobs/jobs';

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
  /** Faults that are still in the PC. */
  hintFaults: () => FaultId[];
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

/** The tablet only launches the PartPort store (full-screen overlay). */
export interface MarketApi {
  open: () => void;
}

export interface BuildLine {
  level: 'ok' | 'issue' | 'blocked';
  text: string;
}

export class Tablet {
  private el: HTMLDivElement;
  private body: HTMLDivElement;
  private tab: 'job' | 'build' | 'perks' | 'market' | 'notes' | 'catalog' | 'extra' = 'job';
  private extra: ((body: HTMLElement) => void) | null = null;
  visible = false;

  constructor(root: HTMLElement, private getNotes: () => string, private setNotes: (t: string) => void, private onClick: () => void, private getBuild: () => BuildLine[] = () => [], private jobs?: JobApi, private progress?: ProgressApi, private market?: MarketApi) {
    this.el = document.createElement('div');
    this.el.className = 'tablet';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="tablet-frame">
        <div class="tablet-tabs">
          <button data-tab="job">Job</button><button data-tab="build">Build</button><button data-tab="perks">Perks</button><button data-tab="market">PartPort</button><button data-tab="notes">Notes</button><button data-tab="catalog">Catalog</button>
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

  show(v: boolean, tab?: 'job'): void {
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

  /** A hint explains the fault for people who know nothing about PCs: what it is, how to tell, what to do. */
  private hint(parent: HTMLElement, f: FaultDef): void {
    const box = document.createElement('div');
    box.className = 'job-hint';
    this.text(box, `Hint: ${f.name}`, 'job-hint-name');
    for (const [head, body] of [['What is wrong?', f.what], ['How can I tell?', f.kb], ['What do I do?', f.fix]] as const) {
      this.text(box, head, 'job-hint-head');
      this.text(box, body);
    }
    parent.appendChild(box);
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
      if (job.pc) this.text(card, `PC: ${job.pc}`);
      this.text(card, `State: ${job.state}`, 'muted');
      if (job.state === 'diagnosing') {
        const left = MAX_ROUNDS - (job.rounds ?? 0);
        if (job.lastReply) this.text(card, `\u201C${job.lastReply}\u201D`);
        this.text(card, `Name your price. The customer haggles: ${left} offer${left === 1 ? '' : 's'} left before they walk out. Add up diagnosis, labor and parts.`, 'muted');
        const row = document.createElement('p');
        row.append('Your price $');
        const i = document.createElement('input');
        i.type = 'number';
        i.min = '1';
        i.id = 'q-price';
        i.value = String(job.counter ?? '');
        i.placeholder = 'price';
        row.append(i);
        card.appendChild(row);
        if (job.counter) this.btn(card, `Accept the customer's $${job.counter}`, () => act(() => api.sendQuote({ price: job.counter! })));
        this.btn(card, 'Make offer', () => {
          const v = Math.max(0, Number((card.querySelector('#q-price') as HTMLInputElement).value) || 0);
          act(() => api.sendQuote({ price: v }));
        });
      } else if (job.quote) this.text(card, `Agreed price: $${quoteTotal(job.quote)}`);
      if (job.state === 'repairing') this.btn(card, 'Repair done: notify customer', () => act(api.notify));
      if (job.state === 'repairing' || job.state === 'waiting-pickup') this.btn(card, 'Skip time', () => act(api.skip), true);
      const h = api.hints();
      if (h === 'off' && api.hintCharges() > 0) this.btn(card, `Give me a hint (${api.hintCharges()} left)`, () => act(api.useHint), true);
      if (h !== 'off' || job.hinted) {
        const left = api.hintFaults();
        if (!left.length) this.text(card, 'Hint: everything is fixed. Close the PC and notify the customer.', 'muted');
        for (const f of h === 'strong' ? left : left.slice(0, 1)) this.hint(card, FAULTS[f]);
        if (h !== 'strong' && left.length > 1) this.text(card, 'There is one more problem. Its hint shows up when this one is fixed.', 'muted');
      }
    }
    msg.className = 'muted job-msg';
    this.body.appendChild(msg);
  }

  private renderMarket(): void {
    this.body.innerHTML = '<h2>PartPort</h2><p class="muted">Order parts, supplies and shop upgrades from the PartPort web store. Browsing works anywhere; checkout works at the shop computer.</p>';
    this.btn(this.body, 'Open PartPort', () => { this.onClick(); this.market?.open(); }, false);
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
    } else if (this.tab === 'perks') {
      this.renderProgress('perks');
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
