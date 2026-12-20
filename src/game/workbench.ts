import * as THREE from 'three';
import { MACHINE } from '../sim/world/bench';
import type { BenchMachine } from './benchMachine';
import type { Input } from './input';

const smooth = (t: number): number => t * t * (3 - 2 * t);

interface Pose {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
}

/** Workbench mode: camera glides to the bench, orbit (RMB drag) + zoom (wheel); machine can be rotated. */
export class BenchController {
  active = false;
  transitioning = false;
  yaw = 0;
  pitch = 0.75;
  dist = 1.5;
  private t = 0;
  private entering = true;
  private from: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  private playerPose: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  private target = new THREE.Vector3(MACHINE.x - 0.3, 1.05, MACHINE.z + 0.05);
  private tmpM = new THREE.Matrix4();
  private orbitPose: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  private dragging = false;
  /** Called when the leave transition finished. */
  onLeft: (() => void) | null = null;

  get busy(): boolean {
    return this.active || this.transitioning;
  }

  enter(playerPos: THREE.Vector3, playerQuat: THREE.Quaternion): void {
    this.from.pos.copy(playerPos);
    this.from.quat.copy(playerQuat);
    this.playerPose.pos.copy(playerPos);
    this.playerPose.quat.copy(playerQuat);
    this.active = true;
    this.transitioning = true;
    this.entering = true;
    this.t = 0;
  }

  leave(): void {
    if (!this.active || this.transitioning) return;
    this.from.pos.copy(this.orbitPose.pos);
    this.from.quat.copy(this.orbitPose.quat);
    this.transitioning = true;
    this.entering = false;
    this.t = 0;
  }

  private computeOrbit(): void {
    const cp = Math.cos(this.pitch);
    this.orbitPose.pos.set(
      this.target.x + this.dist * cp * Math.sin(this.yaw),
      this.target.y + this.dist * Math.sin(this.pitch),
      this.target.z + this.dist * cp * Math.cos(this.yaw),
    );
    this.tmpM.lookAt(this.orbitPose.pos, this.target, new THREE.Vector3(0, 1, 0));
    this.orbitPose.quat.setFromRotationMatrix(this.tmpM);
  }

  /** Handles input + writes the camera pose. `playerPose` is the live first-person pose (for the way back). */
  update(dt: number, input: Input, camera: THREE.PerspectiveCamera, playerPos: THREE.Vector3, playerQuat: THREE.Quaternion, controls: boolean, machine: BenchMachine, hoverMachine: boolean, holding: boolean): void {
    if (!this.active) return;
    if (controls && !this.transitioning) {
      if (input.isDown('Mouse2')) {
        this.yaw = Math.max(-1.2, Math.min(1.2, this.yaw - input.mouseDX * 0.006));
        this.pitch = Math.max(0.2, Math.min(1.35, this.pitch + input.mouseDY * 0.006));
      }
      if (input.wheel !== 0) this.dist = Math.max(0.7, Math.min(3.2, this.dist * Math.exp(input.wheel * 0.0012)));
      if (input.wasPressed('Mouse0') && hoverMachine && !holding) this.dragging = true;
      if (!input.isDown('Mouse0')) this.dragging = false;
      if (this.dragging) machine.rotateBy(input.mouseDX * 0.01);
      if (input.wasPressed('KeyF')) machine.toggleLaid();
    }
    this.computeOrbit();
    if (this.transitioning) {
      this.t = Math.min(1, this.t + dt / 0.7);
      const k = smooth(this.t);
      const a = this.entering ? this.from : this.from;
      const b = this.entering ? this.orbitPose : { pos: playerPos, quat: playerQuat };
      camera.position.lerpVectors(a.pos, b.pos, k);
      camera.quaternion.slerpQuaternions(a.quat, b.quat, k);
      if (this.t >= 1) {
        this.transitioning = false;
        if (!this.entering) {
          this.active = false;
          this.onLeft?.();
        }
      }
    } else {
      camera.position.copy(this.orbitPose.pos);
      camera.quaternion.copy(this.orbitPose.quat);
    }
  }
}
