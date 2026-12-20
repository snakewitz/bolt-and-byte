import * as THREE from 'three';
import type { Input } from './input';

/** Axis-aligned box in the XZ plane used for collision (height ignored for now). */
export interface Collider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

const EYE_HEIGHT = 1.7;
const RADIUS = 0.3;
const WALK = 2.6;
const SPRINT = 4.4;

export class PlayerController {
  readonly camera: THREE.PerspectiveCamera;
  position = new THREE.Vector3(0, 0, 2.2);
  yaw = 0;
  pitch = 0;
  private vel = new THREE.Vector3();
  private tmp = new THREE.Vector3();
  sensitivity = 1;
  invertY = false;
  /** Disabled while in menus / workbench mode (later phases). */
  enabled = true;

  constructor(
    camera: THREE.PerspectiveCamera,
    private colliders: Collider[],
  ) {
    this.camera = camera;
  }

  update(dt: number, input: Input): void {
    if (this.enabled && input.locked) {
      const k = 0.0022 * this.sensitivity;
      this.yaw -= input.mouseDX * k;
      this.pitch -= input.mouseDY * k * (this.invertY ? -1 : 1);
      this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch));
    }

    let fx = 0;
    let fz = 0;
    if (this.enabled && input.locked) {
      if (input.isDown('KeyW')) fz -= 1;
      if (input.isDown('KeyS')) fz += 1;
      if (input.isDown('KeyA')) fx -= 1;
      if (input.isDown('KeyD')) fx += 1;
    }
    const speed = input.isDown('ShiftLeft') ? SPRINT : WALK;
    const len = Math.hypot(fx, fz) || 1;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wx = (fx * cos + fz * sin) / len;
    const wz = (-fx * sin + fz * cos) / len;
    // Smooth acceleration
    const target = this.tmp.set(wx * speed, 0, wz * speed);
    this.vel.lerp(target, 1 - Math.exp(-14 * dt));

    this.moveAxis('x', this.vel.x * dt);
    this.moveAxis('z', this.vel.z * dt);

    this.camera.position.set(this.position.x, EYE_HEIGHT, this.position.z);
    this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }

  private moveAxis(axis: 'x' | 'z', delta: number): void {
    if (delta === 0) return;
    const old = this.position[axis];
    this.position[axis] += delta;
    for (const c of this.colliders) {
      if (
        this.position.x > c.minX - RADIUS &&
        this.position.x < c.maxX + RADIUS &&
        this.position.z > c.minZ - RADIUS &&
        this.position.z < c.maxZ + RADIUS
      ) {
        this.position[axis] = old;
        this.vel[axis] = 0;
        return;
      }
    }
  }
}
