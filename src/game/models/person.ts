import * as THREE from 'three';
import { PersonAnim, wrap } from './person/anim';
import { peopleAtlas } from './person/atlas';
import { buildArms, buildLegs, buildNeck } from './person/body';
import { buildHair } from './person/hair';
import { buildHead, HeadShape } from './person/head';
import { lookOf, type Look } from './person/looks';
import { buildTop } from './person/outfit';
import { buildBones } from './person/rig';
import { Sculpt } from './person/sculpt';

const NOMINAL = 1.755;
const hitMat = new THREE.MeshBasicMaterial({ visible: false });

function skinned(l: Look): { mesh: THREE.SkinnedMesh; bones: THREE.Bone[] } {
  const s = new Sculpt();
  const head = new HeadShape(l);
  buildHead(s, head, l);
  buildHair(s, head, l);
  buildNeck(s, l);
  buildTop(s, l);
  buildArms(s, l);
  buildLegs(s, l);
  const a = peopleAtlas();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, map: a.map, alphaTest: 0.5, roughness: 1, roughnessMap: a.rough, metalness: 1, metalnessMap: a.rough, bumpMap: a.bump, bumpScale: 0.35, emissiveMap: a.glow });
  const mesh = new THREE.SkinnedMesh(s.build(), m);
  const bones = buildBones(head, l);
  mesh.add(bones[0]!);
  mesh.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.2);
  mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-0.5, 0, -0.6), new THREE.Vector3(0.5, 1.85, 0.6));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.raycast = () => {}; // targeted through the simple hit shape below
  return { mesh, bones };
}

/** A customer: one skinned mesh (one draw call) plus its animation. Front = +z, origin on the floor. */
export class Person {
  readonly group = new THREE.Group();
  private mesh: THREE.SkinnedMesh;
  private hit: THREE.Mesh;
  private anim: PersonAnim;
  private scale: number;
  private lastX = 0;
  private lastZ = 0;
  private lastYaw = 0;
  private headY: number;

  constructor(customer: { name: string; color: number }) {
    const l = lookOf(customer);
    this.scale = l.height / NOMINAL;
    this.headY = l.height - 0.13;
    const { mesh, bones } = skinned(l);
    mesh.scale.setScalar(this.scale);
    this.mesh = mesh;
    this.hit = new THREE.Mesh(new THREE.CapsuleGeometry(0.25, l.height - 0.5, 4, 10).translate(0, l.height / 2, 0), hitMat);
    this.group.add(mesh, this.hit);
    this.anim = new PersonAnim(bones, l.build, customer.name.length * 31 + customer.name.charCodeAt(0));
    this.anim.update(0, 0, 0, 0, 0, false);
  }

  /** Put the person somewhere without walking there. */
  place(x: number, z: number, yaw: number): void {
    this.group.position.set(x, 0, z);
    this.group.rotation.y = yaw;
    this.lastX = x;
    this.lastZ = z;
    this.lastYaw = yaw;
  }

  talk(): void {
    this.anim.talk();
  }

  /** Angle from straight ahead to a point. */
  angleTo(x: number, z: number): number {
    const p = this.group.position;
    return wrap(Math.atan2(x - p.x, z - p.z) - this.group.rotation.y);
  }

  /** Turn towards an absolute angle; returns how far it still has to turn. */
  turnTo(yaw: number, dt: number, rate = 7): number {
    const d = wrap(yaw - this.group.rotation.y);
    this.group.rotation.y += d * (1 - Math.exp(-rate * dt));
    return Math.abs(d);
  }

  /** Call once per frame after moving the group. `eye` = camera position to look at, or null. */
  update(dt: number, eye: THREE.Vector3 | null): void {
    const p = this.group.position;
    const moved = Math.hypot(p.x - this.lastX, p.z - this.lastZ) / this.scale;
    const turned = wrap(this.group.rotation.y - this.lastYaw);
    this.lastX = p.x;
    this.lastZ = p.z;
    this.lastYaw = this.group.rotation.y;
    let yaw = 0;
    let pitch = 0;
    if (eye) {
      yaw = this.angleTo(eye.x, eye.z);
      if (Math.abs(yaw) > 1.9) yaw = 0;
      else pitch = Math.atan2(eye.y - this.headY, Math.hypot(eye.x - p.x, eye.z - p.z));
    }
    this.anim.update(dt, moved, turned, yaw, pitch, !!eye);
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.skeleton.dispose();
    this.hit.geometry.dispose();
  }
}
