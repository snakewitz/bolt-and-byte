import { FAULTS } from '../data/faults';
import { DIAGNOSIS_FEE, quoteTotal, type Job, type Quote } from '../sim/jobs/jobs';

/** The shop tablet (Tab): Job / Build / Notes / Catalog tabs. */
export interface JobApi {
  job: () => Job | null;
  stats: () => { xp: number; level: number; rating: number | null; done: number };
  sendQuote: (q: Quote) => string;
  notify: () => string;
  skip: () => string;
  hints: () => 'off' | 'subtle' | 'strong';
}

export interface BuildLine {
  level: 'ok' | 'issue' | 'blocked';
  text: string;
}

export class Tablet {
  private el: HTMLDivElement;
  private body: HTMLDivElement;
  private tab: 'job' | 'build' | 'notes' | 'catalog' = 'job';
  visible = false;

  constructor(root: HTMLElement, private getNotes: () => string, private setNotes: (t: string) => void, private onClick: () => void, private getBuild: () => BuildLine[] = () => [], private jobs?: JobApi) {
    this.el = document.createElement('div');
    this.el.className = 'tablet';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="tablet-frame">
        <div class="tablet-tabs">
          <button data-tab="job">Job</button><button data-tab="build">Build</button><button data-tab="notes">Notes</button><button data-tab="catalog">Catalog</button>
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

  show(v: boolean): void {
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
      if (h !== 'off') {
        this.text(card, 'Knowledge base:', 'muted');
        const kb = h === 'strong' ? job.faults.map((f) => FAULTS[f].kb) : [FAULTS[job.faults[0]!].kb];
        for (const t of kb) this.text(card, `\u2022 ${t}`, 'muted');
      }
    }
    msg.className = 'muted job-msg';
    this.body.appendChild(msg);
  }

  private render(): void {
    this.el.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset['tab'] === this.tab));
    this.body.replaceChildren();
    if (this.tab === 'job') {
      this.renderJob();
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
    } else if (this.tab === 'catalog') {
      this.body.innerHTML = '<h2>Parts catalog</h2><p class="muted">The searchable parts catalog (CPUs, RAM, GPUs ...) arrives with the parts update.</p>';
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
