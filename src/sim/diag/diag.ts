import { FAULTS } from '../../data/faults';
import { getPart } from '../../data/parts';
import { fastenersFor, mountedDef, slotsFor, type Parts } from '../machine/layout';
import { portById } from '../machine/ports';
import type { MachineState } from '../machine/types';
import type { GpuDef } from '../parts/types';

export type LoupeTarget = { slot: string } | { port: string };

/** What a loupe reveals when pointed at a part (slot id) or a cable/socket (port id). Null = nothing suspicious. */
export function loupeAt(m: MachineState, parts: Parts, target: LoupeTarget): string | null {
  if ('slot' in target) {
    const uid = m.mounts[target.slot];
    const inst = uid ? parts[uid] : undefined;
    if (!inst) return null;
    const fl = inst.fault ? FAULTS[inst.fault as keyof typeof FAULTS] : undefined;
    if (fl?.sign) return fl.sign;
    if (target.slot === 'cooler' && inst.dust > 0.5) return FAULTS.dust.sign;
    if (target.slot === 'cpu' && !m.mounts['cooler'] && m.paste !== null && m.paste < 0.3) return FAULTS['paste-dried'].sign;
    if (target.slot.startsWith('dimm') && (m.quality[target.slot] ?? 1) < 0.5) return FAULTS['ram-loose'].sign;
    return null;
  }
  const p = portById(m, parts, target.port);
  if (!p) return null;
  if (target.port === 'case:fp' && m.damage['fp']) return FAULTS['fp-misplugged'].sign;
  if (p.side === 'src' && !m.cables[p.id]) {
    if (p.type === 'eps8') return FAULTS['eps-missing'].sign;
    if (p.type === 'pcie8' || p.type === 'pcie6' || p.type === 'hpwr') return FAULTS['pcie-missing'].sign;
  }
  return null;
}

/** Everything a loupe could find anywhere in the machine (used by tests and the hints). */
export function allLoupeSigns(m: MachineState, parts: Parts): string[] {
  const out: string[] = [];
  for (const s of slotsFor(m, parts)) {
    const t = loupeAt(m, parts, { slot: s.id });
    if (t) out.push(t);
  }
  const gpu = mountedDef(m, parts, 'pcie-0') as GpuDef | null;
  const ports = ['psu:eps8-0', 'case:fp', ...(gpu ? gpu.power.map((_, i) => `psu:pcie8-${i}`) : [])];
  for (const id of ports) {
    const t = loupeAt(m, parts, { port: id });
    if (t) out.push(t);
  }
  return out;
}

export interface PsuTest {
  level: 'ok' | 'marginal' | 'fail';
  text: string;
}

/** PSU tester: checks the installed PSU's rails on its own. */
export function psuTest(m: MachineState, parts: Parts): PsuTest | null {
  const uid = m.mounts['psu'];
  const inst = uid ? parts[uid] : undefined;
  if (!inst) return null;
  const d = getPart(inst.defId);
  if (inst.fault === 'psu-dead') return { level: 'fail', text: `PSU tester: FAIL - no output on any rail (${d.name})` };
  if (inst.fault === 'psu-weak') return { level: 'marginal', text: 'PSU tester: +12 V rail sags to 11.2 V under test load - marginal' };
  return { level: 'ok', text: 'PSU tester: all rails within tolerance' };
}

export const fastenerCount = (m: MachineState, parts: Parts): number => fastenersFor(m, parts).filter((f) => m.tight[f.id]).length;
