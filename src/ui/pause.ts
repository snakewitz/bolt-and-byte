import type { Quality, Settings, SettingsStore } from '../settings';
import { checkLatest, describeVersion } from '../version';

interface Callbacks {
  onResume: () => void;
  onSave: () => void;
  onNewGame: () => void;
  onExport: () => void;
  onImport: (json: string) => void;
  onClick: () => void;
}

/** Title / pause menu with all settings. */
export class PauseMenu {
  private el: HTMLDivElement;
  private resumeBtn: HTMLButtonElement;
  visible = true;

  constructor(root: HTMLElement, private settings: SettingsStore, cb: Callbacks) {
    this.el = document.createElement('div');
    this.el.className = 'overlay';
    this.el.innerHTML = `<div class="card">
      <h1>Bolt &amp; Byte</h1>
      <p class="sub">PC Repair Shop Simulator</p>
      <div class="version"><span class="vtext"></span> <span class="vstatus">checking for updates...</span> <button type="button" class="vreload" hidden>Reload</button></div>
      <button type="button" class="primary resume">Click to play</button>
      <div class="menu-row"><button type="button" class="save">Save game</button><button type="button" class="newgame">New game</button></div>
      <div class="menu-row"><button type="button" class="export">Export save</button><button type="button" class="import">Import save</button><input type="file" class="importfile" accept=".json,application/json" hidden></div>
      <div class="settings"></div>
      <small class="controls">WASD move &middot; Shift sprint &middot; E interact/pick up &middot; Q or LMB place &middot; R rotate &middot; Space workbench<br>Tab tablet &middot; 1-9/wheel tools &middot; F3 debug &middot; F4 +1 hour &middot; Esc pause</small>
    </div>`;
    root.appendChild(this.el);
    this.el.querySelector('.vtext')!.textContent = describeVersion();
    const vstatus = this.el.querySelector<HTMLElement>('.vstatus')!;
    const vreload = this.el.querySelector<HTMLButtonElement>('.vreload')!;
    vreload.addEventListener('click', () => {
      if (location.protocol !== 'bolt:') location.reload();
    });
    // Automated test browsers skip the network check (keeps the smoke test independent of the website).
    if (navigator.webdriver) vstatus.textContent = '';
    else void checkLatest().then((r) => {
      if (r.state === 'latest') vstatus.textContent = '\u2714 newest version';
      else if (r.state === 'update') {
        vstatus.textContent = `\u2B06 newer version ${r.version} available`;
        vstatus.classList.add('new');
        if (location.protocol === 'bolt:') {
          vreload.textContent = 'Open website';
          vreload.onclick = () => window.open('https://snakewitz.github.io/bolt-and-byte/', '_blank');
        }
      } else vstatus.textContent = '(could not check for updates)';
    });
    this.resumeBtn = this.el.querySelector('.resume')!;
    this.resumeBtn.addEventListener('click', () => {
      cb.onClick();
      cb.onResume();
    });
    this.el.querySelector('.save')!.addEventListener('click', () => {
      cb.onClick();
      cb.onSave();
    });
    this.el.querySelector('.export')!.addEventListener('click', () => {
      cb.onClick();
      cb.onExport();
    });
    const file = this.el.querySelector<HTMLInputElement>('.importfile')!;
    this.el.querySelector('.import')!.addEventListener('click', () => {
      cb.onClick();
      file.click();
    });
    file.addEventListener('change', () => {
      const f = file.files?.[0];
      if (!f) return;
      void f.text().then((t) => cb.onImport(t));
      file.value = '';
    });
    const ng = this.el.querySelector<HTMLButtonElement>('.newgame')!;
    ng.addEventListener('click', () => {
      cb.onClick();
      if (ng.dataset['confirm'] === '1') cb.onNewGame();
      else {
        ng.dataset['confirm'] = '1';
        ng.textContent = 'Really erase save?';
        setTimeout(() => {
          ng.dataset['confirm'] = '';
          ng.textContent = 'New game';
        }, 3000);
      }
    });
    this.buildSettings(this.el.querySelector('.settings')!);
  }

  show(v: boolean, started = true): void {
    this.visible = v;
    this.el.style.display = v ? 'grid' : 'none';
    this.resumeBtn.textContent = started ? 'Resume' : 'Click to play';
  }

  private buildSettings(host: HTMLElement): void {
    const s = this.settings;
    const row = (label: string, control: HTMLElement, value?: HTMLElement): void => {
      const r = document.createElement('label');
      r.className = 'setting';
      const l = document.createElement('span');
      l.textContent = label;
      r.append(l, control);
      if (value) r.append(value);
      host.appendChild(r);
    };
    const slider = (label: string, key: keyof Settings, min: number, max: number, step: number, fmt: (v: number) => string): void => {
      const i = document.createElement('input');
      i.type = 'range';
      i.min = String(min);
      i.max = String(max);
      i.step = String(step);
      i.value = String(s.get()[key]);
      const v = document.createElement('span');
      v.className = 'val';
      v.textContent = fmt(Number(i.value));
      i.addEventListener('input', () => {
        v.textContent = fmt(Number(i.value));
        s.set({ [key]: Number(i.value) } as Partial<Settings>);
      });
      row(label, i, v);
    };
    const select = <T extends string>(label: string, key: keyof Settings, options: [T, string][]): void => {
      const sel = document.createElement('select');
      for (const [val, text] of options) sel.add(new Option(text, val));
      sel.value = String(s.get()[key]);
      sel.addEventListener('change', () => s.set({ [key]: sel.value } as Partial<Settings>));
      row(label, sel);
    };
    const check = (label: string, key: keyof Settings): void => {
      const c = document.createElement('input');
      c.type = 'checkbox';
      c.checked = Boolean(s.get()[key]);
      c.addEventListener('change', () => s.set({ [key]: c.checked } as Partial<Settings>));
      row(label, c);
    };
    const h = (t: string): void => {
      const e = document.createElement('h3');
      e.textContent = t;
      host.appendChild(e);
    };
    const pct = (v: number): string => `${Math.round(v * 100)}%`;
    h('Graphics');
    select<Quality>('Quality', 'quality', [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']]);
    slider('Render scale', 'renderScale', 0.5, 1.5, 0.05, pct);
    slider('Field of view', 'fov', 60, 100, 1, (v) => `${v}\u00b0`);
    h('Controls');
    slider('Mouse sensitivity', 'mouseSensitivity', 0.2, 3, 0.05, (v) => v.toFixed(2));
    check('Invert Y', 'invertY');
    h('Audio');
    slider('Master', 'volumeMaster', 0, 1, 0.05, pct);
    slider('Effects', 'volumeSfx', 0, 1, 0.05, pct);
    slider('Ambience', 'volumeAmbience', 0, 1, 0.05, pct);
    slider('Music', 'volumeMusic', 0, 1, 0.05, pct);
    h('Gameplay');
    select('Hints', 'hints', [['off', 'Off'], ['subtle', 'Subtle'], ['strong', 'Strong']]);
    check('Assist overlays (slot hints)', 'assistOverlays');
    check('Show screws of the part you point at', 'screwHints');
    check('Tutorial objectives', 'tutorial');
    select('Minigames', 'minigames', [['auto', 'Auto (quick after 3 wins)'], ['full', 'Always full'], ['quick', 'Always quick']]);
  }
}
