import { CATEGORY_LABELS, PART_CATALOG } from '../data/parts';
import type { Category, PartDef } from '../sim/parts/types';

const ORDER: Category[] = ['case', 'psu', 'motherboard', 'cpu', 'cooler', 'ram', 'gpu', 'storage', 'fan', 'paste'];

export function partSummary(p: PartDef): string {
  switch (p.category) {
    case 'case': return `${p.formFactors.join('/').toUpperCase()} \u00b7 GPU \u2264 ${p.maxGpuMm} mm \u00b7 cooler \u2264 ${p.maxCoolerMm} mm`;
    case 'psu': return `${p.watts} W \u00b7 ${p.efficiency} \u00b7 ${p.formFactor.toUpperCase()}`;
    case 'motherboard': return `${p.socket} \u00b7 ${p.chipset} \u00b7 ${p.formFactor.toUpperCase()} \u00b7 ${p.ramType}`;
    case 'cpu': return `${p.socket} \u00b7 ${p.cores}C/${p.threads}T \u00b7 ${p.tdp} W`;
    case 'cooler': return `${p.kind} \u00b7 ${p.heightMm} mm \u00b7 ${p.sockets.join('/')}`;
    case 'ram': return `${p.gb} GB ${p.type}-${p.mts}`;
    case 'gpu': return `${p.vramGb} GB \u00b7 ${p.lengthMm} mm \u00b7 ${p.tdp} W`;
    case 'storage': return `${p.gb >= 1000 ? p.gb / 1000 + ' TB' : p.gb + ' GB'} \u00b7 ${p.kind}`;
    case 'fan': return `${p.mm} mm \u00b7 ${p.rpm} rpm`;
    case 'paste': return `${p.uses} uses`;
  }
}

/** Parts crate: free test stock until the PartPort marketplace arrives. */
export class CrateOverlay {
  private el: HTMLDivElement;
  visible = false;

  constructor(root: HTMLElement, private take: (defId: string) => void) {
    this.el = document.createElement('div');
    this.el.className = 'crate';
    this.el.hidden = true;
    const frame = document.createElement('div');
    frame.className = 'crate-frame';
    frame.innerHTML = '<h2>Parts crate</h2><p class="muted">Free test stock - take what you need (Esc to close). Paid orders arrive with the PartPort marketplace.</p>';
    for (const cat of ORDER) {
      const h = document.createElement('h4');
      h.textContent = CATEGORY_LABELS[cat];
      frame.appendChild(h);
      for (const p of PART_CATALOG.filter((x) => x.category === cat)) {
        const row = document.createElement('div');
        row.className = 'crate-row';
        const name = document.createElement('b');
        name.textContent = p.name;
        const sp = document.createElement('span');
        sp.className = 'sp';
        sp.textContent = partSummary(p);
        const b = document.createElement('button');
        b.textContent = 'Take';
        b.addEventListener('click', () => this.take(p.id));
        row.append(name, sp, b);
        frame.appendChild(row);
      }
    }
    this.el.appendChild(frame);
    root.appendChild(this.el);
  }

  show(v: boolean): void {
    this.visible = v;
    this.el.hidden = !v;
  }
}
