/** The shop tablet (Tab): Job / Notes / Catalog tabs. Content is placeholder until later phases. */
export class Tablet {
  private el: HTMLDivElement;
  private body: HTMLDivElement;
  private tab: 'job' | 'notes' | 'catalog' = 'job';
  visible = false;

  constructor(root: HTMLElement, private getNotes: () => string, private setNotes: (t: string) => void, private onClick: () => void) {
    this.el = document.createElement('div');
    this.el.className = 'tablet';
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="tablet-frame">
        <div class="tablet-tabs">
          <button data-tab="job">Job</button><button data-tab="notes">Notes</button><button data-tab="catalog">Catalog</button>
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

  private render(): void {
    this.el.querySelectorAll('button').forEach((b) => b.classList.toggle('active', b.dataset['tab'] === this.tab));
    this.body.replaceChildren();
    if (this.tab === 'job') {
      this.body.innerHTML = '<h2>Current job</h2><p class="muted">No active job.</p><p class="muted">Customers and job tickets arrive in a later update. Your ticket, symptoms and quote will show up here.</p>';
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
