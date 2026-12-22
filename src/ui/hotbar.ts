import { TOOLS } from '../data/tools';
import { icon } from './icons';

/** Tool hotbar (1-9 / mouse wheel). */
export class Hotbar {
  private slots: HTMLDivElement[] = [];
  private index = 0;

  constructor(root: HTMLElement, private onChange: (index: number) => void) {
    const bar = document.createElement('div');
    bar.className = 'hotbar';
    TOOLS.forEach((t, i) => {
      const s = document.createElement('div');
      s.className = 'slot';
      s.title = t.name;
      s.innerHTML = `<span class="num">${i + 1}</span><span class="icon">${icon(t.icon)}</span>`;
      s.addEventListener('mousedown', (e) => {
        e.stopPropagation();
        this.select(i);
      });
      bar.appendChild(s);
      this.slots.push(s);
    });
    const label = document.createElement('div');
    label.className = 'tool-name';
    bar.appendChild(label);
    root.appendChild(bar);
    this.render();
  }

  get selected(): number {
    return this.index;
  }

  select(i: number, silent = false): void {
    const n = TOOLS.length;
    this.index = ((i % n) + n) % n;
    this.render();
    if (!silent) this.onChange(this.index);
  }

  cycle(dir: number): void {
    this.select(this.index + dir);
  }

  private render(): void {
    this.slots.forEach((s, i) => s.classList.toggle('active', i === this.index));
    const label = this.slots[0]?.parentElement?.querySelector('.tool-name');
    if (label) label.textContent = TOOLS[this.index]?.name ?? '';
  }
}
