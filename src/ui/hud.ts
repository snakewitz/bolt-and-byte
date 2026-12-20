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

  setObjective(text: string | null): void {
    if (text === this.lastObjective) return;
    this.lastObjective = text;
    this.objectiveEl.hidden = !text;
    this.objectiveEl.textContent = text ?? '';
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
      line.textContent = a;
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

  setModeHint(text: string | null): void {
    this.modeHint.hidden = !text;
    if (text) this.modeHint.textContent = text;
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
