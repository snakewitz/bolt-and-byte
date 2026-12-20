import type { BootResult, Rig, Screen } from '../sim/boot/boot';

export interface PowerPanelView {
  rig: Rig;
  /** Debug-style monitor content lines for the BIOS screen. */
  biosLines: string[];
  res: BootResult | null;
  on: boolean;
  /** Seconds since the PC was switched on. */
  t: number;
  hints: boolean;
  stressRunning: boolean;
}

export interface PowerPanelActions {
  rig: (patch: Partial<Rig>) => void;
  power: () => void;
  stress: () => void;
  open: () => void;
  click: () => void;
}

/** Bench-mode panel: wall socket, PSU switch, case power button, monitor cable/source + a small monitor view. */
export class PowerPanel {
  private el: HTMLDivElement;
  private screen: HTMLDivElement;
  private ctrl: HTMLDivElement;
  private last = '';
  private bios = false;
  private lastKey = '';

  constructor(root: HTMLElement, private a: PowerPanelActions) {
    this.el = document.createElement('div');
    this.el.className = 'pcpanel';
    this.el.hidden = true;
    this.el.innerHTML = '<div class="pc-screen"></div><div class="pc-ctrl"></div>';
    root.appendChild(this.el);
    this.screen = this.el.querySelector('.pc-screen')!;
    this.ctrl = this.el.querySelector('.pc-ctrl')!;
    this.ctrl.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
      if (!b) return;
      this.a.click();
      const act = b.dataset['act']!;
      const v = b.dataset['v'] ?? '';
      if (act === 'ac') this.a.rig({ ac: v === '1' });
      else if (act === 'sw') this.a.rig({ psuSwitch: v === '1' });
      else if (act === 'kb') this.a.rig({ keyboard: v === '1' });
      else if (act === 'mouse') this.a.rig({ mouse: v === '1' });
      else if (act === 'lan') this.a.rig({ lan: v === '1' });
      else if (act === 'power') this.a.power();
      else if (act === 'stress') this.a.stress();
      else if (act === 'open') this.a.open();
      else if (act === 'bios') {
        this.bios = !this.bios;
        this.last = '';
      }
    });
    this.ctrl.addEventListener('change', (e) => {
      const t = e.target as HTMLSelectElement;
      this.a.click();
      if (t.dataset['sel'] === 'cable') {
        const [cable, port] = t.value.split(':') as [Rig['monitorCable'], Rig['monitorPort']];
        this.a.rig(cable === 'none' ? { monitorCable: 'none' } : { monitorCable: cable, monitorPort: port });
      } else if (t.dataset['sel'] === 'usb') this.a.rig({ usb: t.value as Rig['usb'] });
      else if (t.dataset['sel'] === 'src') this.a.rig({ monitorSource: t.value as Rig['monitorSource'] });
    });
  }

  show(v: boolean): void {
    this.el.hidden = !v;
  }

  private screenHtml(s: Screen, v: PowerPanelView): string {
    const src = v.rig.monitorSource === 'hdmi' ? 'HDMI 1' : 'DisplayPort 1';
    if (!v.rig.ac) return '';
    if (!v.on || !v.res || s === 'off') return `<div class="mon-osd">No signal<br><small>${src}</small></div>`;
    if (s === 'no-signal') return `<div class="mon-osd">No signal<br><small>${src}</small></div>`;
    if (s === 'wrong-input') return `<div class="mon-osd">Input not found<br><small>Check the cable type and source (${src})</small></div>`;
    if (v.t < 2.2) return '<div class="mon-post"><b>BOLT-BIOS</b><br>Initializing hardware...<br>Press DEL to enter setup</div>';
    if (s === 'installer') return '<div class="mon-post"><b>Bolt OS Setup</b><br>Use the full screen to continue.</div>';
    if (s === 'memtest') return '<div class="mon-post"><b>MemTester 5</b><br>Use the full screen to continue.</div>';
    if (this.bios) return `<div class="mon-bios"><b>Setup utility</b><br>${v.biosLines.join('<br>')}</div>`;
    if (s === 'no-boot') return '<div class="mon-post">No bootable device found.<br>Insert boot media and press any key.</div>';
    return `<div class="mon-os"><div class="mon-bar">Bolt OS \u00b7 CPU ${v.res.cpuTempC}\u00b0C \u00b7 ${v.res.powerW} W</div><div class="mon-desk">${v.stressRunning ? 'Stress test running...' : 'Desktop ready.<br><small>Press "Use PC" for the full screen.</small>'}</div></div>`;
  }

  render(v: PowerPanelView): void {
    const key = JSON.stringify([v.rig, v.on, v.res?.screen, v.res?.cpuTempC, v.res?.shutdown, Math.floor(v.t * 2) / 2, this.bios, v.stressRunning, v.hints, v.res?.log]);
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.screen.innerHTML = this.screenHtml(v.res?.screen ?? 'off', v);
    const cable = v.rig.monitorCable === 'none' ? 'none' : `${v.rig.monitorCable}:${v.rig.monitorPort}`;
    const opt = (val: string, text: string): string => `<option value="${val}"${cable === val ? ' selected' : ''}>${text}</option>`;
    const ctrlKey = JSON.stringify([v.rig, v.on, v.res?.screen, v.hints, v.stressRunning]);
    if (ctrlKey !== this.last) {
      this.last = ctrlKey;
      this.ctrl.innerHTML = `
        <div class="pc-row"><button data-act="ac" data-v="${v.rig.ac ? 0 : 1}">AC cord: ${v.rig.ac ? 'plugged in' : 'unplugged'}</button>
        <button data-act="sw" data-v="${v.rig.psuSwitch ? 0 : 1}">PSU switch: ${v.rig.psuSwitch ? 'I (on)' : 'O (off)'}</button></div>
        <div class="pc-row"><button data-act="power" class="pwr">Power button</button>
        <button data-act="open">Use PC (full screen)</button>
        <button data-act="bios">BIOS (Del)</button>
        <button data-act="stress"${v.res?.screen === 'os' && v.on ? '' : ' disabled'}>Stress test</button></div>
        <div class="pc-row"><label>Monitor cable <select data-sel="cable">${opt('none', 'not connected')}${opt('hdmi:gpu', 'HDMI \u2192 graphics card')}${opt('hdmi:mobo', 'HDMI \u2192 motherboard')}${opt('dp:gpu', 'DisplayPort \u2192 graphics card')}${opt('dp:mobo', 'DisplayPort \u2192 motherboard')}</select></label></div>
        <div class="pc-row"><label>Monitor source <select data-sel="src"><option value="hdmi"${v.rig.monitorSource === 'hdmi' ? ' selected' : ''}>HDMI 1</option><option value="dp"${v.rig.monitorSource === 'dp' ? ' selected' : ''}>DisplayPort 1</option></select></label></div>
        <div class="pc-row"><button data-act="kb" data-v="${v.rig.keyboard ? 0 : 1}">Keyboard: ${v.rig.keyboard ? 'plugged' : 'unplugged'}</button>
        <button data-act="mouse" data-v="${v.rig.mouse ? 0 : 1}">Mouse: ${v.rig.mouse ? 'plugged' : 'unplugged'}</button>
        <button data-act="lan" data-v="${v.rig.lan ? 0 : 1}">LAN cable: ${v.rig.lan ? 'plugged' : 'unplugged'}</button>
        <span class="lan-led ${v.rig.lan && v.on && v.res?.powered ? 'on' : ''}" title="Network link LED"></span></div>
        <div class="pc-row"><label>USB stick <select data-sel="usb">${(['none', 'os', 'drivers', 'memtest'] as const).map((u) => `<option value="${u}"${v.rig.usb === u ? ' selected' : ''}>${{ none: 'none', os: 'Bolt OS installer', drivers: 'Driver pack', memtest: 'Memory test' }[u]}</option>`).join('')}</select></label></div>
        ${v.hints && v.res ? `<div class="pc-hint">Hint: ${v.res.log.slice(-1)[0] ?? ''}</div>` : ''}`;
    }
  }
}
