import type { Flags } from '../../flags';
import type { Rng } from '../core/rng';
import type { DeviceBoot, DevicePartDef, DeviceState, DeviceType } from './types';

/** All registered device types (filled from src/data/devices). */
const REGISTRY = new Map<string, DeviceType>();

export function registerDevice(t: DeviceType): void {
  REGISTRY.set(t.id, t);
}

export function getDeviceType(id: string): DeviceType {
  const t = REGISTRY.get(id);
  if (!t) throw new Error(`Unknown device type: ${id}`);
  return t;
}

/** Device types that are switched on by the given feature flags. */
export function availableDevices(flags: Flags): DeviceType[] {
  return [...REGISTRY.values()].filter((t) => flags[t.flag]);
}

export function newDevice(type: DeviceType): DeviceState {
  const mounts: DeviceState['mounts'] = {};
  for (const s of type.slots) mounts[s.id] = null;
  return { typeId: type.id, mounts };
}

export function partOf(type: DeviceType, partId: string): DevicePartDef {
  const p = type.parts.find((x) => x.id === partId);
  if (!p) throw new Error(`Unknown part ${partId} for ${type.id}`);
  return p;
}

export function mountDevicePart(d: DeviceState, slotId: string, partId: string, fault?: string): { ok: boolean; reason?: string } {
  const type = getDeviceType(d.typeId);
  const slot = type.slots.find((s) => s.id === slotId);
  if (!slot) return { ok: false, reason: 'No such slot' };
  const part = type.parts.find((p) => p.id === partId);
  if (!part) return { ok: false, reason: 'Unknown part' };
  if (part.role !== slot.role) return { ok: false, reason: `A ${part.role} does not go into: ${slot.label}` };
  if (d.mounts[slotId]) return { ok: false, reason: 'That slot is already occupied' };
  d.mounts[slotId] = fault ? { partId, fault } : { partId };
  return { ok: true };
}

export function unmountDevicePart(d: DeviceState, slotId: string): boolean {
  if (!d.mounts[slotId]) return false;
  d.mounts[slotId] = null;
  return true;
}

/** Generic, data-driven boot: every slot filled, then every fault's effect. Worst effect decides the screen. */
export function bootDevice(d: DeviceState): DeviceBoot {
  const type = getDeviceType(d.typeId);
  const messages: string[] = [];
  let screen: DeviceBoot['screen'] = 'ok';
  let ok = true;
  for (const s of type.slots) {
    if (!d.mounts[s.id]) {
      ok = false;
      screen = 'no-power';
      messages.push(`Missing part: ${s.label}`);
    }
  }
  if (ok) {
    for (const s of type.slots) {
      const faultId = d.mounts[s.id]?.fault;
      const f = faultId ? type.faults.find((x) => x.id === faultId) : undefined;
      if (!f) continue;
      messages.push(f.effect.message);
      if (!f.effect.works) ok = false;
      if (screen === 'ok' || !f.effect.works) screen = f.effect.screen;
    }
  }
  if (ok && messages.length === 0) messages.push('Boot OK');
  return { ok: ok && screen !== 'no-power' && screen !== 'black', screen, messages };
}

/** A broken sample device for a job: complete, with one random fault on a part that can carry it. */
export function randomBrokenDevice(type: DeviceType, rng: Rng): DeviceState {
  const d = newDevice(type);
  const fault = rng.pick(type.faults);
  for (const s of type.slots) {
    const part = type.parts.find((p) => p.role === s.role);
    if (part) mountDevicePart(d, s.id, part.id, s.role === fault.role ? fault.id : undefined);
  }
  return d;
}
