import { CATEGORY_LABELS, PART_CATALOG } from '../data/parts';
import { isSameModel, unfitReason, type PcRef } from '../sim/machine/fits';
import type { Category } from '../sim/parts/types';
import { plainInfo } from './partText';

const ORDER: Category[] = ['case', 'psu', 'motherboard', 'cpu', 'cooler', 'ram', 'gpu', 'storage', 'fan', 'paste'];

/** Parts crate: free test stock. Shows only what fits the PC on the workbench unless the player asks for everything. */
export class CrateOverlay {
  private el: HTMLDivElement;
  private frame: HTMLDivElement;
  private fitsOnly = true;
  visible = false;

  constructor(root: HTMLElement, private take: (defId: string) => void, private pc: () => PcRef | null) {
    this.el = document.createElement('div');
    this.el.className = 'crate';
    this.el.hidden = true;
    this.frame = document.createElement('div');
    this.frame.className = 'crate-frame';
    this.el.appendChild(this.frame);
    root.appendChild(this.el);
  }

  show(v: boolean): void {
    if (v && !this.visible) this.render();
    this.visible = v;
    this.el.hidden = !v;
  }

  private render(): void {
    const pc = this.pc();
    const f = this.frame;
    f.innerHTML = '<h2>Parts crate</h2><p class="muted">Free test stock: take what you need (Esc to close).</p>';
    if (pc) {
      const label = document.createElement('label');
      label.className = 'crate-fit';
      const box = document.createElement('input');
      box.type = 'checkbox';
      box.checked = this.fitsOnly;
      box.addEventListener('change', () => {
        this.fitsOnly = box.checked;
        this.render();
      });
      label.append(box, `Only show parts that fit the PC on the workbench${pc.case ? ` (${pc.case.name})` : ''}`);
      f.appendChild(label);
    }
    for (const cat of ORDER) {
      const rows = PART_CATALOG.filter((x) => x.category === cat)
        .map((p) => ({ p, why: pc ? unfitReason(p, pc) : null, same: pc ? isSameModel(p, pc) : false }))
        .filter((r) => !pc || !this.fitsOnly || !r.why)
        .sort((a, b) => Number(b.same) - Number(a.same));
      if (!rows.length) continue;
      const h = document.createElement('h4');
      h.textContent = CATEGORY_LABELS[cat];
      f.appendChild(h);
      for (const { p, why, same } of rows) {
        const row = document.createElement('div');
        row.className = `crate-row${why ? ' unfit' : ''}`;
        const name = document.createElement('b');
        name.textContent = p.name;
        row.append(name);
        if (same) {
          const tag = document.createElement('i');
          tag.className = 'crate-same';
          tag.textContent = 'Same as in this PC';
          row.append(tag);
        }
        const sp = document.createElement('span');
        sp.className = 'sp';
        sp.textContent = why ? `Doesn't fit: ${why.charAt(0).toLowerCase()}${why.slice(1)}` : plainInfo(p);
        const b = document.createElement('button');
        b.textContent = 'Take';
        b.addEventListener('click', () => this.take(p.id));
        row.append(sp, b);
        f.appendChild(row);
      }
    }
  }
}
