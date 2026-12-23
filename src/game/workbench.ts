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
  pitch = 0.62;
  dist = 1.7;
  /** Named camera presets (key C cycles). */
  view: 'overview' | 'inside' | 'back' | 'front' | 'rear' = 'overview';
  /** Message for the player (e.g. why the panel can not come off). */
  onHint: ((t: string) => void) | null = null;
  private goal: { yaw: number; pitch: number; dist: number; target: THREE.Vector3 } | null = null;
  private t = 0;
  private entering = true;
  private from: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  private playerPose: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  private target = new THREE.Vector3(MACHINE.x - 0.25, 1.02, MACHINE.z + 0.02);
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
    this.view = 'overview';
    this.goal = null;
    this.pitch = 0.62;
    this.dist = 1.7;
    this.target.set(MACHINE.x - 0.25, 1.02, MACHINE.z + 0.02);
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

  /** C: overview -> inside the PC -> behind the board -> front -> rear -> overview. */
  private cycleView(machine: BenchMachine): void {
    const order = ['overview', 'inside', 'back', 'front', 'rear'] as const;
    this.view = order[(order.indexOf(this.view) + 1) % order.length]!;
    const at = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
    switch (this.view) {
      case 'overview':
        machine.showOutside(false);
        this.goal = { yaw: 0, pitch: 0.62, dist: 1.7, target: at(MACHINE.x - 0.25, 1.02, MACHINE.z + 0.02) };
        break;
      case 'inside': {
        const why = machine.showInterior();
        if (why) this.onHint?.(why);
        this.goal = { yaw: 0, pitch: 1.18, dist: 0.65, target: at(MACHINE.x, 1.0, MACHINE.z) };
        break;
      }
      case 'back':
        machine.showBack();
        this.goal = { yaw: 0, pitch: 0.3, dist: 0.75, target: at(MACHINE.x, 1.13, MACHINE.z) };
        break;
      case 'front':
        machine.showOutside(false);
        this.goal = { yaw: 0.25, pitch: 0.38, dist: 0.8, target: at(MACHINE.x, 1.1, MACHINE.z) };
        break;
      case 'rear':
        machine.showOutside(true);
        this.goal = { yaw: -0.2, pitch: 0.42, dist: 0.75, target: at(MACHINE.x - 0.05, 1.1, MACHINE.z) };
        break;
    }
    this.onHint?.({ overview: 'View: whole bench', inside: 'View: inside the PC (top-down)', back: 'View: behind the motherboard (tied cables run here)', front: 'View: front of the PC', rear: 'View: rear of the PC (ports)' }[this.view]);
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
        this.yaw = Math.max(-1.7, Math.min(1.7, this.yaw - input.mouseDX * 0.006));
        this.pitch = Math.max(0.12, Math.min(1.5, this.pitch + input.mouseDY * 0.006));
        this.goal = null;
      }
      if (input.wheel !== 0) {
        this.dist = Math.max(0.3, Math.min(3.2, this.dist * Math.exp(input.wheel * 0.0012)));
        this.goal = null;
      }
      if (input.wasPressed('KeyC')) this.cycleView(machine);
      if (input.wasPressed('Mouse0') && hoverMachine && !holding) this.dragging = true;
      if (!input.isDown('Mouse0')) this.dragging = false;
      if (this.dragging) machine.rotateBy(input.mouseDX * 0.01);
      if (input.wasPressed('KeyF')) machine.toggleLaid();
    }
    if (this.goal) {
      const k = 1 - Math.exp(-5 * dt);
      const g = this.goal;
      this.yaw += (g.yaw - this.yaw) * k;
      this.pitch += (g.pitch - this.pitch) * k;
      this.dist += (g.dist - this.dist) * k;
      this.target.lerp(g.target, k);
      if (Math.abs(g.yaw - this.yaw) + Math.abs(g.pitch - this.pitch) + Math.abs(g.dist - this.dist) + this.target.distanceTo(g.target) < 0.004) this.goal = null;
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
