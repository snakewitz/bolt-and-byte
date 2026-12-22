import { icon } from './icons';

/** Symbols the game code puts in front of a prompt line -> drawn icons. */
const LINE_ICON: Record<string, string> = { '\u{1F50D}': 'loupe', '\u{1F4DF}': 'multimeter', '\u26A0': 'warn' };

const keyChips = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\[([^\]]+)\]/g, '<kbd>$1</kbd>');

/** DOM HUD: crosshair, interaction prompt, toasts, status (money/clock), carry + mode hints. */
export class Hud {
  private crosshair: HTMLDivElement;
  private prompt: HTMLDivElement;
  private toasts: HTMLDivElement;
  private status: HTMLDivElement;
  private carry: HTMLDivElement;
  private modeHint: HTMLDivElement;
  private objectiveEl: HTMLDivElement;
  private lastObjective: string | null = null;
  private peekUntil = 0;
  private lastPrompt = '';
  private lastStatus = '';

  constructor(root: HTMLElement) {
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="crosshair"></div>
       <div class="prompt" hidden></div>
       <div class="toasts"></div>
       <div class="status"></div>
       <div class="carry-hint" hidden></div>
       <div class="mode-hint" hidden></div>
       <div class="objective" hidden></div>`,
    );
    this.crosshair = root.querySelector('.crosshair')!;
    this.prompt = root.querySelector('.prompt')!;
    this.toasts = root.querySelector('.toasts')!;
    this.status = root.querySelector('.status')!;
    this.carry = root.querySelector('.carry-hint')!;
    this.modeHint = root.querySelector('.mode-hint')!;
    this.objectiveEl = root.querySelector('.objective')!;
  }

  /** Compact goal pill; the steps unfold on hover (or with H). */
  setObjective(info: { title: string; steps: string[] } | null): void {
    const key = info ? JSON.stringify(info) : null;
    if (key === this.lastObjective) return;
    this.lastObjective = key;
    this.objectiveEl.hidden = !info;
    if (!info) return;
    const wasOpen = this.objectiveEl.classList.contains('open');
    this.objectiveEl.replaceChildren();
    const head = document.createElement('div');
    head.className = 'obj-head';
    head.innerHTML = '<span class="obj-dot"></span><span class="obj-label">GOAL</span>';
    const t = document.createElement('span');
    t.className = 'obj-title';
    t.textContent = info.title;
    head.appendChild(t);
    head.insertAdjacentHTML('beforeend', '<kbd class="obj-key">H</kbd>');
    const body = document.createElement('ol');
    body.className = 'obj-steps';
    for (const s of info.steps) {
      const li = document.createElement('li');
      li.innerHTML = keyChips(s);
      body.appendChild(li);
    }
    this.objectiveEl.append(head, body);
    // Never pop open by itself: only hover or H show the steps (an open panel stays open while its text updates).
    this.objectiveEl.classList.toggle('open', wasOpen);
  }

  toggleObjective(): void {
    clearTimeout(this.peekUntil);
    this.objectiveEl.classList.toggle('open');
  }

  setCrosshair(visible: boolean): void {
    this.crosshair.style.display = visible ? 'block' : 'none';
  }

  setPrompt(name: string | null, actions: string[] = []): void {
    const key = name ? `${name}|${actions.join('|')}` : '';
    if (key === this.lastPrompt) return;
    this.lastPrompt = key;
    if (!name) {
      this.prompt.hidden = true;
      return;
    }
    this.prompt.replaceChildren();
    const title = document.createElement('div');
    title.className = 'prompt-name';
    title.textContent = name;
    this.prompt.appendChild(title);
    for (const a of actions) {
      const line = document.createElement('div');
      const sym = Object.keys(LINE_ICON).find((k) => a.startsWith(k));
      line.textContent = sym ? a.slice(sym.length) : a;
      if (sym) line.insertAdjacentHTML('afterbegin', icon(LINE_ICON[sym]!));
      this.prompt.appendChild(line);
    }
    this.prompt.hidden = false;
  }

  setStatus(money: number, clock: string, day: number, open: boolean): void {
    const html = `<span class="money">$${Math.floor(money).toLocaleString('en-US')}</span><span>Day ${day} &middot; ${clock}</span><span class="badge ${open ? 'open' : 'closed'}">${open ? 'OPEN' : 'CLOSED'}</span>`;
    if (html === this.lastStatus) return;
    this.lastStatus = html;
    this.status.innerHTML = html;
  }

  setCarryHint(text: string | null): void {
    this.carry.hidden = !text;
    if (text) this.carry.textContent = text;
  }

  /** Compact pill with a title; the key list unfolds on hover. */
  setModeHint(title: string | null, items: [string, string][] = []): void {
    this.modeHint.hidden = !title;
    if (!title) return;
    this.modeHint.innerHTML = `<div class="mh-head"><span>${title}</span><span class="mh-i">?</span></div><div class="mh-list">${items.map(([k, l]) => `<div><span class="mh-keys">${k.split(' ').map((x) => `<kbd>${x}</kbd>`).join('')}</span><span>${l}</span></div>`).join('')}</div>`;
    this.modeHint.classList.add('open');
    window.setTimeout(() => this.modeHint.classList.remove('open'), 5000);
  }

  toast(text: string): void {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    this.toasts.appendChild(el);
    while (this.toasts.children.length > 4) this.toasts.firstChild?.remove();
    setTimeout(() => el.remove(), 2800);
  }
}
