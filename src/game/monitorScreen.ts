import type { BootResult, Rig } from '../sim/boot/boot';

export interface MonitorFrameInput {
  rig: Rig;
  res: BootResult | null;
  /** The PC is switched on. */
  on: boolean;
  /** Seconds since power-on. */
  t: number;
}

export interface MonitorFrame {
  /** Panel is dark (monitor off or without power). */
  dark: boolean;
  bg: string;
  fg: string;
  title: string;
  lines: string[];
}

const src = (r: Rig): string => (r.monitorSource === 'hdmi' ? 'HDMI 1' : 'DisplayPort 1');

/** What the physical monitor shows (the same states as the full-screen app, as text). */
export function monitorFrame(v: MonitorFrameInput): MonitorFrame {
  const dark: MonitorFrame = { dark: true, bg: '#050607', fg: '#050607', title: '', lines: [] };
  if (!v.rig.monitorPower) return dark;
  const osd = (title: string, lines: string[]): MonitorFrame => ({ dark: false, bg: '#10131a', fg: '#9fb6d6', title, lines });
  const s = v.res?.screen ?? 'off';
  const noSignal = osd('No signal', [src(v.rig)]);
  if (!v.on || !v.res || s === 'off' || s === 'no-signal') return noSignal;
  if (s === 'wrong-input') return osd('Input not found', ['Check the cable type and the source', `(${src(v.rig)})`]);
  const post = (title: string, lines: string[]): MonitorFrame => ({ dark: false, bg: '#000000', fg: '#d8d8d8', title, lines });
  if (v.t < 2.2) return post('BOLT-BIOS', ['Initializing hardware...', 'Press DEL to enter setup']);
  if (s === 'installer') return post('Bolt OS Setup', ['Press E on the monitor to continue.']);
  if (s === 'memtest') return post('MemTester 5', ['Press E on the monitor to continue.']);
  if (s === 'no-boot') return post('', ['No bootable device found.', 'Insert boot media and press any key.']);
  return { dark: false, bg: '#16324d', fg: '#e8f1fb', title: `Bolt OS \u00b7 CPU ${v.res.cpuTempC}\u00b0C \u00b7 ${v.res.powerW} W`, lines: ['Desktop ready.', 'Press E on the monitor for the full screen.'] };
}

/** Draws a frame onto a canvas (keeps it cheap: only called when the frame changed). */
export function drawFrame(g: CanvasRenderingContext2D, w: number, h: number, f: MonitorFrame, osd: string | null): void {
  g.fillStyle = f.bg;
  g.fillRect(0, 0, w, h);
  if (f.dark) return;
  g.textBaseline = 'top';
  g.fillStyle = f.fg;
  let y = 24;
  if (f.title) {
    g.font = 'bold 30px monospace';
    g.fillText(f.title, 24, y);
    y += 52;
  }
  g.font = '24px monospace';
  for (const l of f.lines) {
    g.fillText(l, 24, y);
    y += 34;
  }
  if (osd) {
    g.fillStyle = 'rgba(0,0,0,0.75)';
    g.fillRect(w - 250, h - 56, 238, 44);
    g.fillStyle = '#7dff9a';
    g.font = 'bold 22px monospace';
    g.fillText(osd, w - 238, h - 46);
  }
}
