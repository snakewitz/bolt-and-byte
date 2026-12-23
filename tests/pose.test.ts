import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { BOARD_LAYOUTS, type Pt } from '../src/data/boardLayouts';
import { PART_CATALOG, getPart } from '../src/data/parts';
import { partPose } from '../src/game/partPose';
import { fastenersFor, slotsFor } from '../src/sim/machine/layout';
import { installCase, newMachine } from '../src/sim/machine/machine';
import type { CaseDef, MotherboardDef, PartInstance } from '../src/sim/parts/types';

const cases = PART_CATALOG.filter((p): p is CaseDef => p.category === 'case');
const boards = PART_CATALOG.filter((p): p is MotherboardDef => p.category === 'motherboard');

describe('parts sit exactly on the sockets of the drawn board', () => {
  it.each(cases.map((c) => [c.id, c] as const))('%s with every board that fits', (_id, c) => {
    for (const b of boards.filter((x) => c.formFactors.includes(x.formFactor))) {
      const parts: Record<string, PartInstance> = {};
      const mk = (defId: string): string => {
        const uid = `p${Object.keys(parts).length}`;
        parts[uid] = { uid, defId, condition: 1, dust: 0, serial: '', origin: 'new' };
        return uid;
      };
      const m = newMachine();
      installCase(m, mk(c.id), parts);
      const empty = slotsFor(m, parts).find((s) => s.id === 'mobo')!;
      m.mounts['mobo'] = mk(b.id);
      m.mounts['cpu'] = mk('cpu-amd-ryzen-5-3600');
      const slots = slotsFor(m, parts);
      const slot = (id: string) => slots.find((s) => s.id === id)!;
      const pose = partPose(slot('mobo'), b);
      expect(partPose(empty, b).pos.distanceTo(pose.pos), 'preview = final place').toBeLessThan(1e-9);
      const L = BOARD_LAYOUTS[b.formFactor];
      /** Where the drawn board has this spot (y / z in the case). */
      const drawn = (p: Pt): THREE.Vector3 => new THREE.Vector3(p.u / 1000 - b.size[0] / 2, -b.size[1] / 2 + 0.0016, p.v / 1000 - b.size[2] / 2).applyQuaternion(pose.quat).add(pose.pos);
      const same = (name: string, p: Pt, at: readonly number[]): void => {
        const d = drawn(p);
        expect(Math.hypot(d.y - at[1]!, d.z - at[2]!), `${name} on ${b.id}`).toBeLessThan(0.0005);
      };
      same('cpu slot', L.cpu, slot('cpu').pos);
      same('cooler slot', L.cpu, slot('cooler').pos);
      same('cpu', L.cpu, partPose(slot('cpu'), getPart('cpu-amd-ryzen-5-3600')).pos.toArray());
      L.dimms.slice(0, b.dimmSlots).forEach((p, i) => same(`ram ${i}`, p, partPose(slot(`dimm-${i}`), getPart('ram-corsair-vengeance-lpx-8-3200')).pos.toArray()));
      L.m2.slice(0, b.m2Slots).forEach((p, i) => same(`m2 ${i}`, p, slot(`m2-${i}`).pos));
      same('graphics slot', { u: L.pcie.u + 44, v: L.pcie.v }, slot('pcie-0').pos);
      const screws = fastenersFor(m, parts);
      L.holes.forEach((p, i) => same(`screw ${i}`, p, screws.find((f) => f.id === `mb-${i}`)!.pos));
    }
  });
});
