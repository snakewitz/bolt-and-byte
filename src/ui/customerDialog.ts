export interface DialogButton {
  label: string;
  run: () => void;
  disabled?: boolean;
}

/** Customer speech bubble with buttons (offer a job, summary at pickup). */
export class CustomerDialog {
  private el: HTMLDivElement;
  visible = false;

  constructor(root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'cust-dlg';
    this.el.hidden = true;
    root.appendChild(this.el);
  }

  show(name: string, color: number, text: string, buttons: DialogButton[], note = ''): void {
    this.visible = true;
    this.el.hidden = false;
    this.el.replaceChildren();
    const box = document.createElement('div');
    box.className = 'cust-box';
    const head = document.createElement('div');
    head.className = 'cust-head';
    const dot = document.createElement('span');
    dot.className = 'cust-dot';
    dot.style.background = `#${color.toString(16).padStart(6, '0')}`;
    const who = document.createElement('b');
    who.textContent = name;
    head.append(dot, who);
    const p = document.createElement('p');
    p.textContent = `\u201C${text}\u201D`;
    box.append(head, p);
    if (note) {
      const n = document.createElement('div');
      n.className = 'muted';
      n.textContent = note;
      box.appendChild(n);
    }
    const row = document.createElement('div');
    row.className = 'cust-btns';
    for (const b of buttons) {
      const el = document.createElement('button');
      el.textContent = b.label;
      el.disabled = !!b.disabled;
      el.addEventListener('click', () => b.run());
      row.appendChild(el);
    }
    box.appendChild(row);
    this.el.appendChild(box);
  }

  hide(): void {
    this.visible = false;
    this.el.hidden = true;
  }
}
