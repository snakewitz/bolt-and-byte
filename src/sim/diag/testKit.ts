/** The shop's own known-good parts: swap one in for a moment and see whether the PC works then. No screws, no money, nothing can go wrong. */
import { getPart } from '../../data/parts';
import { simulateBoot, type Rig } from '../boot/boot';
import type { Parts } from '../machine/layout';
import type { MachineState } from '../machine/types';
import type { PartInstance } from '../parts/types';
import { okSw } from '../software/software';

/** Plain name of the test part for a slot. null = there is no test part for it. */
export function testPartName(slot: string): string | null {
  if (slot === 'psu') return 'power supply';
  if (slot === 'pcie-0') return 'graphics card';
  if (slot.startsWith('dimm')) return 'memory stick';
  return slot.startsWith('m2') || slot.startsWith('bay') ? 'drive' : null;
}

export const isTesting = (m: MachineState, slot: string): boolean => !!m.testing?.[slot];
export const testingSlots = (m: MachineState): string[] => Object.keys(m.testing ?? {});

/** Put a test part in; the PC's own part waits in the kit. */
export function borrowTestPart(m: MachineState, parts: Record<string, PartInstance>, slot: string, nextUid: () => string): boolean {
  const own = parts[m.mounts[slot] ?? ''];
  if (!own || !testPartName(slot) || isTesting(m, slot)) return false;
  const uid = nextUid();
  parts[uid] = { uid, defId: own.defId, condition: 1, dust: 0, serial: 'TEST', origin: 'used' };
  if (getPart(own.defId).category === 'storage') parts[uid].sw = okSw();
  (m.testing ??= {})[slot] = own.uid;
  m.mounts[slot] = uid;
  m.quality[slot] = 1;
  return true;
}

/** Put the PC's own part back. It is pushed in properly on the way, so a part that was only loose is fixed afterwards. */
export function returnTestPart(m: MachineState, parts: Record<string, PartInstance>, slot: string): boolean {
  const own = m.testing?.[slot];
  if (!own || !parts[own]) return false;
  delete parts[m.mounts[slot] ?? ''];
  m.mounts[slot] = own;
  delete m.testing![slot];
  m.quality[slot] = 1;
  return true;
}

/** The PC runs fine right now. Would it still do so with its own part? Returns the slots whose own part is broken. */
export function guiltyParts(m: MachineState, parts: Parts, rig: Rig, stress: boolean): string[] {
  const good = (x: MachineState): boolean => {
    const r = simulateBoot({ m: x, parts, rig, faults: [], pressed: true, stress });
    return r.screen === 'os' && !r.shutdown && !r.artifacts;
  };
  if (!good(m)) return [];
  return testingSlots(m).filter((s) => !good({ ...m, mounts: { ...m.mounts, [s]: m.testing![s]! } }));
}
