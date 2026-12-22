import * as THREE from 'three';
import { joints, Y } from './body';
import { eyeCentre, HEAD, type HeadShape } from './head';
import type { Look } from './looks';

/** Skeleton of the nominal body. Order must match `B` in sculpt.ts. Bind pose = no rotations. */
export function buildBones(h: HeadShape, l: Look): THREE.Bone[] {
  const j = joints(l);
  const eye = eyeCentre(h);
  const limb = (sg: number): [number, number, number, number][] => [[2, sg * j.shoulder, Y.shoulder, -0.006], [-1, sg * j.shoulder, Y.elbow, -0.01], [-1, sg * j.shoulder, Y.wrist, -0.003]];
  const leg = (sg: number): [number, number, number, number][] => [[0, sg * j.hip, Y.hip, 0], [-1, sg * j.hip, Y.knee, 0], [-1, sg * j.hip, Y.ankle, 0]];
  // parent (-1 = previous bone), position in body space
  const defs: [number, number, number, number][] = [
    [-2, 0, 0.95, 0], [0, 0, 1.06, -0.01], [1, 0, 1.2, -0.015], [2, 0, Y.neck, -0.012], [3, 0, Y.head, -0.004],
    [4, 0, HEAD.chin + 0.42 * HEAD.h, 0.01], [4, 0, eye.y, eye.z], [4, 0, eye.y, eye.z],
    ...limb(1), ...limb(-1), ...leg(1), ...leg(-1),
  ];
  const bones: THREE.Bone[] = [];
  defs.forEach(([parent, x, y, z], i) => {
    const b = new THREE.Bone();
    b.position.set(x, y, z);
    const pi = parent === -1 ? i - 1 : parent;
    if (pi >= 0) {
      const p = defs[pi]!;
      b.position.set(x - p[1], y - p[2], z - p[3]);
      bones[pi]!.add(b);
    }
    bones.push(b);
  });
  return bones;
}
