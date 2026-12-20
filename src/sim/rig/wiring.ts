/** Physical wiring around the PC: which cable plugs into which port. Pure data + rules (no 3D). */
import type { Rig } from '../boot/boot';

export type CableKind = 'power' | 'hdmi' | 'dp' | 'lan' | 'usb';
export type StickKind = 'os' | 'drivers' | 'memtest';
/** What a port is, used to decide which two ports a cable may join. */
export type PortRole = 'outlet' | 'pc-ac' | 'mon-ac' | 'pc-hdmi' | 'mon-hdmi' | 'pc-dp' | 'mon-dp' | 'pc-lan' | 'wall-lan' | 'pc-usb' | 'dev-usb';

export interface PortDef {
  id: string;
  label: string;
  kind: CableKind;
  role: PortRole;
}

export const CABLE_LABEL: Record<CableKind, string> = { power: 'Power cable', hdmi: 'HDMI cable', dp: 'DisplayPort cable', lan: 'LAN cable', usb: 'USB cable' };

/** Cable lengths in meters: a cable can not be plugged (or stay plugged) when its ends are further apart. */
export const CABLE_LENGTH: Record<CableKind, number> = { power: 1.8, hdmi: 1.5, dp: 1.5, lan: 3, usb: 1.2 };
export const withinReach = (kind: CableKind, distance: number): boolean => distance <= CABLE_LENGTH[kind];

/** Every port that can exist in the shop. The PC ports only exist while the matching part is installed. */
export const PORTS: readonly PortDef[] = [
  { id: 'strip-0', label: 'Power strip socket 1', kind: 'power', role: 'outlet' },
  { id: 'strip-1', label: 'Power strip socket 2', kind: 'power', role: 'outlet' },
  { id: 'strip-2', label: 'Power strip socket 3', kind: 'power', role: 'outlet' },
  { id: 'pc-ac', label: 'PSU power inlet', kind: 'power', role: 'pc-ac' },
  { id: 'mon-ac', label: 'Monitor power inlet', kind: 'power', role: 'mon-ac' },
  { id: 'pc-hdmi-gpu', label: 'Graphics card HDMI', kind: 'hdmi', role: 'pc-hdmi' },
  { id: 'pc-dp-gpu', label: 'Graphics card DisplayPort', kind: 'dp', role: 'pc-dp' },
  { id: 'pc-hdmi-mobo', label: 'Motherboard HDMI', kind: 'hdmi', role: 'pc-hdmi' },
  { id: 'pc-dp-mobo', label: 'Motherboard DisplayPort', kind: 'dp', role: 'pc-dp' },
  { id: 'mon-hdmi', label: 'Monitor HDMI input', kind: 'hdmi', role: 'mon-hdmi' },
  { id: 'mon-dp', label: 'Monitor DisplayPort input', kind: 'dp', role: 'mon-dp' },
  { id: 'pc-lan', label: 'Network port', kind: 'lan', role: 'pc-lan' },
  { id: 'wall-lan', label: 'Wall network socket', kind: 'lan', role: 'wall-lan' },
  { id: 'pc-usb-0', label: 'USB port 1', kind: 'usb', role: 'pc-usb' },
  { id: 'pc-usb-1', label: 'USB port 2', kind: 'usb', role: 'pc-usb' },
  { id: 'pc-usb-2', label: 'USB port 3', kind: 'usb', role: 'pc-usb' },
  { id: 'kb-dev', label: 'Keyboard USB socket', kind: 'usb', role: 'dev-usb' },
  { id: 'mouse-dev', label: 'Mouse USB socket', kind: 'usb', role: 'dev-usb' },
];

const PORT_BY_ID: Readonly<Record<string, PortDef>> = Object.fromEntries(PORTS.map((p) => [p.id, p]));
export const getPort = (id: string): PortDef | undefined => PORT_BY_ID[id];

/** Which two roles each cable kind may join (unordered). */
const PAIRS: Record<CableKind, readonly [PortRole, PortRole][]> = {
  power: [['outlet', 'pc-ac'], ['outlet', 'mon-ac']],
  hdmi: [['pc-hdmi', 'mon-hdmi']],
  dp: [['pc-dp', 'mon-dp']],
  lan: [['pc-lan', 'wall-lan']],
  usb: [['pc-usb', 'dev-usb']],
};

export interface Wire {
  id: string;
  kind: CableKind;
  a: string;
  b: string;
}

export interface Monitor {
  on: boolean;
  source: 'hdmi' | 'dp';
}
export const MONITOR_DEFAULT: Monitor = { on: false, source: 'hdmi' };

export function pairOk(kind: CableKind, a: string, b: string): boolean {
  const pa = getPort(a);
  const pb = getPort(b);
  if (!pa || !pb || a === b) return false;
  return PAIRS[kind].some(([x, y]) => (pa.role === x && pb.role === y) || (pa.role === y && pb.role === x));
}

export function wireAt(wires: readonly Wire[], portId: string): Wire | undefined {
  return wires.find((w) => w.a === portId || w.b === portId);
}

export type PlugResult = { ok: true; wire: Wire } | { ok: false; reason: string };

/** Plug a cable between two ports. Does not modify `wires`: the caller pushes the returned wire. */
export function connect(wires: readonly Wire[], id: string, kind: CableKind, a: string, b: string): PlugResult {
  const pa = getPort(a);
  const pb = getPort(b);
  if (!pa || !pb) return { ok: false, reason: 'No such port' };
  if (pa.kind !== kind) return { ok: false, reason: `A ${CABLE_LABEL[kind].toLowerCase()} does not fit: ${pa.label}` };
  if (pb.kind !== kind) return { ok: false, reason: `A ${CABLE_LABEL[kind].toLowerCase()} does not fit: ${pb.label}` };
  if (wireAt(wires, a)) return { ok: false, reason: `${pa.label} is already in use` };
  if (wireAt(wires, b)) return { ok: false, reason: `${pb.label} is already in use` };
  if (!pairOk(kind, a, b)) return { ok: false, reason: 'That cable cannot join those two ports' };
  return { ok: true, wire: { id, kind, a, b } };
}

/** Wires whose ports are not in `available` (e.g. the part holding the port was removed). */
export function strandedWires(wires: readonly Wire[], available: ReadonlySet<string>): Wire[] {
  const exists = (p: string): boolean => !p.startsWith('pc-') || available.has(p);
  return wires.filter((w) => !(exists(w.a) && exists(w.b)));
}

function link(wires: readonly Wire[], kind: CableKind, fn: (a: PortDef, b: PortDef) => boolean): Wire | undefined {
  return wires.find((w) => w.kind === kind && fn(getPort(w.a)!, getPort(w.b)!) );
}
const hasRole = (a: PortDef, b: PortDef, r1: PortRole, r2: PortRole): boolean => (a.role === r1 && b.role === r2) || (a.role === r2 && b.role === r1);

/** What the machines "see" given the cables: the PC part of Rig plus whether the monitor is on. */
export function deriveRig(base: Rig, wires: readonly Wire[], mon: Monitor): Rig {
  const rig: Rig = { ...base };
  rig.ac = !!link(wires, 'power', (a, b) => hasRole(a, b, 'outlet', 'pc-ac'));
  rig.monitorPower = !!link(wires, 'power', (a, b) => hasRole(a, b, 'outlet', 'mon-ac')) && mon.on;
  const video = wires.find((w) => (w.kind === 'hdmi' || w.kind === 'dp') && getPort(w.a) && getPort(w.b));
  if (video) {
    const pcPort = [video.a, video.b].find((p) => p.startsWith('pc-'))!;
    rig.monitorCable = video.kind as 'hdmi' | 'dp';
    rig.monitorPort = pcPort.endsWith('gpu') ? 'gpu' : 'mobo';
  } else rig.monitorCable = 'none';
  rig.monitorSource = mon.source;
  rig.lan = !!link(wires, 'lan', () => true);
  const usbOf = (dev: string): boolean => wires.some((w) => w.kind === 'usb' && (w.a === dev || w.b === dev));
  rig.keyboard = usbOf('kb-dev');
  rig.mouse = usbOf('mouse-dev');
  return rig;
}
