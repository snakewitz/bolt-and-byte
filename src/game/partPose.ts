import * as THREE from 'three';
import type { PartDef } from '../sim/parts/types';
import type { SlotDef } from '../sim/machine/types';

export interface Pose {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

const basis = (x: number[], y: number[], z: number[]): THREE.Quaternion =>
  new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(...(x as [number, number, number])), new THREE.Vector3(...(y as [number, number, number])), new THREE.Vector3(...(z as [number, number, number]))));

const ORIENT = {
  native: new THREE.Quaternion(),
  board: basis([0, 0, 1], [-1, 0, 0], [0, -1, 0]),
  ram: basis([0, 1, 0], [0, 0, -1], [-1, 0, 0]),
  gpu: basis([0, 0, 1], [0, 1, 0], [-1, 0, 0]),
  fanTop: basis([1, 0, 0], [0, 0, -1], [0, 1, 0]),
  bay: basis([0, 0, -1], [0, 1, 0], [1, 0, 0]),
} as const;

const v = new THREE.Vector3();

/** Case-local pose of a part sitting in a slot. The model's native pose is "lying flat" (see models/). */
export function partPose(slot: SlotDef, def: PartDef): Pose {
  const bay = slot.kind === 'bay35' || slot.kind === 'bay25';
  const quat = (bay ? ORIENT.bay : ORIENT[slot.orient]).clone();
  const [w, h] = def.size;
  // native-space point of the model that must land on the slot position
  const anchor = new THREE.Vector3();
  const extra = new THREE.Vector3(); // case-space nudges
  switch (def.category) {
    case 'motherboard':
      anchor.set(0, -h / 2 + 0.0016, 0);
      // the slot has the size of the biggest board: smaller ones sit in its upper rear corner, like the screw holes
      extra.set(0, (slot.size[1] - def.size[2]) / 2, (def.size[0] - slot.size[2]) / 2);
      break;
    case 'cpu': anchor.set(0, -h / 2, 0); break;
    case 'cooler': anchor.set(def.kind === 'aio' ? -0.12 : 0, -h / 2, 0); extra.x = 0.0295; break;
    case 'gpu': anchor.set(-w / 2 + 0.0515, 0, 0); extra.set(-0.0235, -h / 2 + 0.004, 0); break;
    case 'psu': extra.z = (def.size[2] - slot.size[2]) / 2; break;
    case 'storage': if (slot.kind === 'm2') anchor.set(0, -h / 2, 0); break;
    default: break;
  }
  const pos = new THREE.Vector3(...slot.pos).add(extra).sub(v.copy(anchor).applyQuaternion(quat));
  return { pos, quat };
}
