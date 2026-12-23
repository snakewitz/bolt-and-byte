import { icon } from './icons';
import { getPart } from '../data/parts';
import type { BootResult, Rig } from '../sim/boot/boot';
import type { MachineState } from '../sim/machine/types';
import type { PartInstance } from '../sim/parts/types';
import { DRIVER_LABEL, benchmark, bootDriveOf, cleanMalware, cleanUpDisk, sluggish, devices, driverSource, installDriver, installOs, network, ramTest, smart, swOf, type BenchScore, type DriverId } from '../sim/software/software';

export interface MonitorSnapshot {
  rig: Rig;
  res: BootResult | null;
  on: boolean;
  t: number;
  m: MachineState;
  parts: Record<string, PartInstance>;
  biosLines: string[];
  stressRunning: boolean;
}

export interface MonitorCtx {
  snapshot: () => MonitorSnapshot;
  setRig: (p: Partial<Rig>) => void;
  power: () => void;
  stress: () => void;
  /** Software state changed (drivers, OS...): recompute the PC. */
  changed: () => void;
  click: () => void;
  close: () => void;
}

type App = 'tasks' | 'devices' | 'disk' | 'bench' | 'net' | 'sec' | 'stress';
const APPS: { id: App; icon: string; name: string }[] = [
  { id: 'tasks', icon: 'app-tasks', name: 'Task manager' },
  { id: 'devices', icon: 'app-devices', name: 'Devices' },
  { id: 'disk', icon: 'app-disk', name: 'Disk health' },
  { id: 'bench', icon: 'app-bench', name: 'Benchmark' },
  { id: 'net', icon: 'app-net', name: 'Network' },
  { id: 'sec', icon: 'app-sec', name: 'Security' },
  { id: 'stress', icon: 'app-stress', name: 'Stress test' },
];

const esc = (s: string): string => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Full-screen monitor: BIOS, installer, memory test and the fake desktop OS ("Bolt OS"). Rules live in sim/software. */
export class MonitorApp {
  private el: HTMLDivElement;
  private body: HTMLDivElement;
  visible = false;
  private bios = false;
  private app: App | null = null;
  private working: string | null = null;
  private note = '';
  private bench: BenchScore | null = null;
  private scan: 'idle' | 'clean' | 'infected' = 'idle';
  private lastKey = '';

  constructor(root: HTMLElement, private c: MonitorCtx) {
    this.el = document.createElement('div');
    this.el.className = 'monitor-app';
    this.el.hidden = true;
    this.el.innerHTML = '<div class="mon-frame"><div class="mon-top"></div><div class="mon-body"></div></div>';
    root.appendChild(this.el);
    this.body = this.el.querySelector('.mon-body')!;
    this.el.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('[data-a]') as HTMLElement | null;
      if (!b || b.hasAttribute('disabled')) return;
      this.c.click();
      this.act(b.dataset['a']!, b.dataset['v'] ?? '');
    });
  }

  show(v: boolean): void {
    this.visible = v;
    this.el.hidden = !v;
    this.lastKey = '';
    if (v) this.draw();
  }

  /** Called every frame while visible: redraw when the PC state changed. */
  tick(): void {
    if (!this.visible) return;
    const s = this.c.snapshot();
    const key = this.key(s);
    if (key !== this.lastKey) this.draw();
  }

  /** Redraw only when something visible changed (the clock only matters during POST). */
  private key(s: MonitorSnapshot): string {
    return JSON.stringify([s.res?.screen, s.res?.artifacts, s.on, s.rig, s.t < 2.3 ? Math.floor(s.t * 4) : 99, s.stressRunning, s.res?.cpuTempC, s.res?.shutdown]);
  }

  private work(label: string, ms: number, done: () => void): void {
    this.working = label;
    this.draw();
    setTimeout(() => {
      this.working = null;
      done();
      this.c.changed();
      this.draw();
    }, ms);
  }

  private drive(): PartInstance | null {
    const s = this.c.snapshot();
    return bootDriveOf(s.m, s.parts);
  }

  private act(a: string, v: string): void {
    const s = this.c.snapshot();
    if (this.working) return;
    switch (a) {
      case 'close': return this.c.close();
      case 'power': this.bios = false; this.app = null; this.note = ''; return this.c.power();
      case 'bios': this.bios = !this.bios; this.app = null; break;
      case 'xmp': s.m.bios = { xmp: !s.m.bios?.xmp }; this.c.changed(); break;
      case 'cmos': s.m.bios = { xmp: false }; this.note = 'CMOS cleared: settings reset to defaults.'; this.c.changed(); break;
      case 'usb': this.c.setRig({ usb: v as Rig['usb'] }); break;
      case 'app':
        this.note = '';
        if (v && sluggish(s.m, s.parts)) return this.work('Loading... please wait...', 1900, () => { this.app = v as App; });
        this.app = (v || null) as App | null;
        break;
      case 'tidy': return this.work('Cleaning up old files...', 2200, () => { const d = this.drive(); if (d) cleanUpDisk(d); this.note = 'Done! 310 GB of old files are gone. Everything is quick again.'; });
      case 'install': return this.work('Installing Bolt OS...', 3000, () => { const d = this.drive(); if (d) installOs(d); this.note = 'Installation complete. Take out the USB stick (front port of the case), then restart with the power button.'; });
      case 'memtest': return this.work('Testing memory...', 2500, () => { this.note = ramTest(s.m, s.parts).text; });
      case 'driver': return this.work(`Installing ${DRIVER_LABEL[v as DriverId]}...`, 1500, () => { const d = this.drive(); if (d) installDriver(d, v as DriverId); });
      case 'bench': return this.work('Running benchmark...', 2200, () => { this.bench = s.res ? benchmark(s.m, s.parts, s.res) : null; });
      case 'ping': this.note = network(s.rig, s.m, s.parts).ip ? 'Reply from 192.168.1.1: 12 ms (4/4)' : 'Request failed: no network connection.'; break;
      case 'scan': return this.work('Scanning...', 1800, () => { const d = this.drive(); this.scan = d && swOf(d).malware ? 'infected' : 'clean'; });
      case 'clean': return this.work('Removing threats...', 1800, () => { const d = this.drive(); if (d) cleanMalware(d); this.scan = 'clean'; });
      case 'stress': this.c.stress(); break;
    }
    this.draw();
  }

  private draw(): void {
    const s = this.c.snapshot();
    this.lastKey = this.key(s);
    const top = this.el.querySelector('.mon-top')!;
    top.innerHTML = `<button data-a="bios"${s.rig.keyboard ? '' : ' disabled'}>${this.bios ? 'Exit BIOS' : 'BIOS (Del)'}</button><span class="mon-fill"></span><button data-a="close">Close (Esc)</button>`;
    this.body.innerHTML = this.content(s);
    this.body.classList.toggle('mon-glitch', !!s.on && !!s.res?.artifacts && s.res.screen !== 'off' && s.res.screen !== 'no-signal');
  }

  private content(s: MonitorSnapshot): string {
    const src = 'HDMI 1';
    const osd = (t: string): string => `<div class="mon-black"><div class="mon-osd">${t}</div></div>`;
    if (!s.rig.ac || !s.rig.monitorPower || !s.on || !s.res || s.res.screen === 'off') return osd(`No signal<br><small>${src}</small>`);
    const sc = s.res.screen;
    if (sc === 'no-signal') return osd(`No signal<br><small>${src}</small>`);
    if (sc === 'wrong-input') return osd(`Input not found<br><small>Check the cable type and source (${src})</small>`);
    if (s.t < 2.2) return '<div class="mon-post"><b>BOLT-BIOS</b><br>Initializing hardware...<br>Press DEL to enter setup</div>';
    if (this.working) return `<div class="mon-post">${esc(this.working)}<div class="mon-prog"><i></i></div></div>`;
    if (this.bios) return this.biosHtml(s);
    const warn = s.res.warnings.length ? `<br><span class="warn">${s.res.warnings.map(esc).join('<br>')}</span>` : '';
    if (sc === 'no-boot') return `<div class="mon-post"><b>BOLT-BIOS</b>${warn}<br>${esc(s.res.log.slice(-1)[0] ?? 'No bootable device found.')}<br><br>Plug in a USB stick with boot media (front USB port, sticks are in the USB drawer) or open the BIOS.</div>`;
    if (sc === 'installer') return this.installerHtml(s);
    if (sc === 'memtest') return `<div class="mon-post"><b>MemTester 5</b><br>${this.note ? esc(this.note) : 'Ready.'}<br><br>${s.rig.keyboard ? '<button data-a="memtest">Start test</button>' : 'No keyboard detected: cannot start.'}</div>`;
    return this.osHtml(s, warn);
  }

  private biosHtml(s: MonitorSnapshot): string {
    const xmp = !!s.m.bios?.xmp;
    const boot = s.rig.usb === 'none' ? '1. Drive  2. USB' : '1. USB stick  2. Drive';
    return `<div class="mon-bios"><b>Setup utility</b><br>${s.biosLines.map(esc).join('<br>')}<br>${s.res?.warnings.length ? `<b>Warnings: ${s.res.warnings.map(esc).join('; ')}</b><br>` : ''}Boot order: ${boot}<br>Memory profile (XMP/EXPO): <b>${xmp ? 'Enabled' : 'Disabled'}</b><br><br><button data-a="xmp">${xmp ? 'Disable' : 'Enable'} XMP / EXPO</button> <button data-a="cmos">Clear CMOS</button> <button data-a="bios">Save &amp; exit</button>${this.note ? `<p>${esc(this.note)}</p>` : ''}</div>`;
  }

  private installerHtml(s: MonitorSnapshot): string {
    const d = this.drive();
    if (!d) return '<div class="mon-post"><b>Bolt OS Setup</b><br>No drive found to install on.</div>';
    const name = getPart(d.defId).name;
    return `<div class="mon-post"><b>Bolt OS Setup</b><br>Target drive: ${esc(name)}<br>${this.note ? esc(this.note) : 'All data on this drive will be erased.'}<br><br>${s.rig.keyboard ? '<button data-a="install">Install Bolt OS</button>' : 'No keyboard detected: cannot continue.'}</div>`;
  }

  private osHtml(s: MonitorSnapshot, warn: string): string {
    const d = this.drive();
    const sw = d ? swOf(d) : null;
    const low = sw && !sw.drivers.gpu;
    const bar = `<div class="mon-bar">Bolt OS \u00b7 CPU ${s.res!.cpuTempC}\u00b0C \u00b7 ${s.res!.powerW} W${low ? ' \u00b7 640x480 (basic display)' : ''}${warn ? ' \u00b7 <span class="warn">POST warning (see BIOS)</span>' : ''}</div>`;
    if (!s.rig.mouse) return `<div class="mon-os${low ? ' low' : ''}">${bar}<div class="mon-desk"><div class="mon-pop">No mouse detected. Plug the mouse in with a USB cable.</div></div></div>`;
    const tiles = APPS.map((a) => `<button class="mon-tile" data-a="app" data-v="${a.id}"><span>${icon(a.icon)}</span>${a.name}</button>`).join('');
    const spam = sw?.malware ? '<div class="mon-pop bad">CONGRATULATIONS! You won a free prize! Click here!!!</div>' : '';
    const win = this.app ? `<div class="mon-win"><div class="mon-wt">${APPS.find((a) => a.id === this.app)!.name}<button data-a="app" data-v="">x</button></div>${this.appHtml(s, d)}</div>` : '';
    return `<div class="mon-os${low ? ' low' : ''}">${bar}<div class="mon-desk">${spam}<div class="mon-tiles">${tiles}</div>${win}</div></div>`;
  }

  private appHtml(s: MonitorSnapshot, d: PartInstance | null): string {
    const note = this.note ? `<p>${esc(this.note)}</p>` : '';
    switch (this.app) {
      case 'tasks': {
        const ram = Object.entries(s.m.mounts).filter(([k]) => k.startsWith('dimm')).map(([, u]) => getPart(s.parts[u]!.defId)).length;
        return `<p>CPU load: ${s.stressRunning ? '100' : d && swOf(d).malware ? '78' : '9'} %<br>CPU temperature: ${s.res!.cpuTempC}\u00b0C<br>Power draw: ${s.res!.powerW} W<br>Memory sticks: ${ram}<br>Boot drive: ${d ? esc(getPart(d.defId).name) : 'none'}</p>`;
      }
      case 'devices':
        return `<table>${devices(s.m, s.parts).map((dv) => {
          const src = dv.driver ? driverSource(s.rig, s.m, s.parts, dv.driver) : null;
          const btn = dv.ok ? '' : src ? `<button data-a="driver" data-v="${dv.driver}">Install (${src === 'usb' ? 'driver pack' : 'internet'})</button>` : '<small>No source: insert the driver pack stick or fix the network</small>';
          return `<tr><td>${esc(dv.name)}</td><td>${dv.ok ? 'OK' : '<b class="bad">Unknown device</b>'}</td><td>${btn}</td></tr>`;
        }).join('')}</table>`;
      case 'disk': {
        if (!d) return '<p>No drive found.</p>';
        const r = smart(d);
        return `<p>${esc(getPart(d.defId).name)}<br>Health: ${r.health} %<br>${esc(r.text)}</p>${swOf(d).full ? '<p class="bad">Free space: 0.2 GB (almost nothing left!)</p><button data-a="tidy">Clean up old files</button>' : '<p>Free space: plenty</p>'}${note}`;
      }
      case 'bench': {
        const b = this.bench;
        return `<button data-a="bench">Run benchmark</button>${b ? `<p>CPU ${b.cpu} \u00b7 Graphics ${b.gpu} \u00b7 Memory ${b.ram} \u00b7 Disk ${b.disk}<br><b>Total ${b.total}</b></p>${b.notes.map((n) => `<p class="warn">${esc(n)}</p>`).join('')}` : ''}`;
      }
      case 'net': {
        const n = network(s.rig, s.m, s.parts);
        return `<p>Link: ${n.link ? 'up' : 'down'}<br>Address: ${n.ip ?? 'none'}<br>${esc(n.text)}</p><button data-a="ping">Ping gateway</button>${note}`;
      }
      case 'sec':
        return `<button data-a="scan">Scan</button>${this.scan === 'infected' ? '<p class="bad">Threats found!</p><button data-a="clean">Remove threats</button>' : this.scan === 'clean' ? '<p>No threats found.</p>' : ''}`;
      case 'stress':
        return `<p>Pushes the CPU to 100 % for a few seconds. Watch the temperature and the power supply.</p><button data-a="stress"${s.stressRunning ? ' disabled' : ''}>${s.stressRunning ? 'Running...' : 'Start stress test'}</button>`;
      default:
        return '';
    }
  }
}
