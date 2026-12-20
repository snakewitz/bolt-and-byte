/** Minimal DOM HUD: crosshair, interaction prompt, toasts, click-to-play overlay. */
export class Hud {
  private prompt: HTMLDivElement;
  private toasts: HTMLDivElement;
  private overlay: HTMLDivElement;

  constructor(root: HTMLElement, onStart: () => void) {
    root.insertAdjacentHTML(
      'beforeend',
      `<div class="crosshair"></div>
       <div class="prompt" hidden></div>
       <div class="toasts"></div>
       <div class="overlay"><div class="card">
         <h1>Bolt &amp; Byte</h1>
         <p>PC Repair Shop Simulator</p>
         <button type="button">Click to play</button>
         <small>WASD move &middot; Shift sprint &middot; Mouse look &middot; E interact &middot; F3 debug &middot; Esc pause</small>
       </div></div>`,
    );
    this.prompt = root.querySelector('.prompt')!;
    this.toasts = root.querySelector('.toasts')!;
    this.overlay = root.querySelector('.overlay')!;
    this.overlay.addEventListener('click', onStart);
  }

  setPrompt(text: string | null): void {
    if (text) {
      this.prompt.textContent = text;
      this.prompt.hidden = false;
    } else {
      this.prompt.hidden = true;
    }
  }

  toast(text: string): void {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = text;
    this.toasts.appendChild(el);
    setTimeout(() => el.remove(), 2600);
  }

  showOverlay(visible: boolean): void {
    this.overlay.style.display = visible ? 'grid' : 'none';
  }
}
