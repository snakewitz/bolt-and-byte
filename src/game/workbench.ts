import * as THREE from 'three';
import { MACHINE, PANEL_REST, type BenchState } from '../sim/world/bench';
import type { Input } from './input';

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Placeholder PC case on the workbench: can be rotated, laid down and its left side panel removed. */
export class BenchMachine {
  readonly root = new THREE.Group();
  private yawGroup = new THREE.Group();
  private tilt = new THREE.Group();
  private panel: THREE.Mesh;
  private anchor = new THREE.Object3D();
  private lay: number;
  private panelT: number;
  private tmpP = new THREE.Vector3();
  private tmpQ = new THREE.Quaternion();
  private restQ = new THREE.Quaternion();
  private restP = new THREE.Vector3();

  constructor(public state: BenchState) {
    const { w, h, d, panelT: t } = MACHINE;
    this.lay = state.laid ? 1 : 0;
    this.panelT = state.panelOff ? 1 : 0;
    this.root.position.set(MACHINE.x, 0, MACHINE.z);
    this.root.add(this.yawGroup);
    this.yawGroup.add(this.tilt);

    const shell = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.45, metalness: 0.35 });
    const add = (g: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
      const mesh = new THREE.Mesh(g, m);
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.tilt.add(mesh);
      return mesh;
    };
    const B = (a: number, b: number, c: number): THREE.BoxGeometry => new THREE.BoxGeometry(a, b, c);
    add(B(w, t, d), shell, 0, h / 2 - t / 2, 0); // top
    add(B(w, t, d), shell, 0, -h / 2 + t / 2, 0); // bottom
    add(B(t, h, d), shell, w / 2 - t / 2, 0, 0); // right wall (motherboard tray)
    add(B(w, h, t), shell, 0, 0, -d / 2 + t / 2); // back
    // front: mesh-look with two LEDs
    const frontTex = (() => {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 256;
      const g = c.getContext('2d')!;
      g.fillStyle = '#20232a';
      g.fillRect(0, 0, 128, 256);
      g.strokeStyle = '#3a3f49';
      g.lineWidth = 1;
      for (let y = 20; y < 240; y += 6) { g.beginPath(); g.moveTo(14, y); g.lineTo(114, y); g.stroke(); }
      g.fillStyle = '#ffb347';
      g.beginPath(); g.arc(64, 238, 5, 0, 7); g.fill();
      const tx = new THREE.CanvasTexture(c);
      tx.colorSpace = THREE.SRGBColorSpace;
      return tx;
    })();
    add(B(w, h, t), new THREE.MeshStandardMaterial({ map: frontTex, roughness: 0.5, metalness: 0.2 }), 0, 0, d / 2 - t / 2);
    // interior: PCB, PSU and a few components so the open case has something to look at
    add(B(0.008, 0.34, 0.27), new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.6 }), w / 2 - t - 0.005, 0.05, -0.03);
    add(B(0.02, 0.07, 0.07), new THREE.MeshStandardMaterial({ color: 0x777e88, metalness: 0.7, roughness: 0.4 }), w / 2 - t - 0.02, 0.1, -0.02); // CPU cooler
    add(B(0.012, 0.03, 0.1), new THREE.MeshStandardMaterial({ color: 0x20242b, roughness: 0.5 }), w / 2 - t - 0.012, 0.12, 0.09); // RAM
    add(B(w - 0.03, 0.1, 0.16), new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.6 }), 0, -h / 2 + t + 0.05, -d / 2 + 0.1); // PSU
    add(B(0.04, 0.03, 0.2), new THREE.MeshStandardMaterial({ color: 0x1c1f26, roughness: 0.5 }), w / 2 - t - 0.03, -0.12, 0.0); // GPU
    this.anchor.position.set(-w / 2 - t / 2, 0, 0);
    this.tilt.add(this.anchor);

    // Side panel lives next to the rig so it can travel to its resting place on the bench.
    this.panel = new THREE.Mesh(
      new THREE.BoxGeometry(t, h, d),
      new THREE.MeshStandardMaterial({ color: 0x3a3f49, roughness: 0.4, metalness: 0.4 }),
    );
    this.panel.castShadow = true;
    this.panel.receiveShadow = true;
    for (const [sy, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
      const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 10), new THREE.MeshStandardMaterial({ color: 0xb0b6bf, metalness: 0.9, roughness: 0.3 }));
      screw.rotation.z = Math.PI / 2;
      screw.position.set(-t / 2 - 0.002, sy * (h / 2 - 0.02), sz * (d / 2 - 0.02));
      this.panel.add(screw);
    }
    this.root.add(this.panel);

    this.restP.set(PANEL_REST.x - MACHINE.x, MACHINE.benchY + t / 2 + 0.001, PANEL_REST.z - MACHINE.z);
    this.restQ.setFromEuler(new THREE.Euler(0, PANEL_REST.yaw, Math.PI / 2, 'YXZ'));
    this.apply();
  }

  toggleLaid(): void {
    this.state.laid = !this.state.laid;
  }

  togglePanel(): void {
    this.state.panelOff = !this.state.panelOff;
  }

  rotateBy(dx: number): void {
    this.state.yaw += dx;
  }

  update(dt: number): void {
    const k = 1 - Math.exp(-9 * dt);
    this.lay += ((this.state.laid ? 1 : 0) - this.lay) * k;
    this.panelT += ((this.state.panelOff ? 1 : 0) - this.panelT) * k;
    if (Math.abs(this.lay - (this.state.laid ? 1 : 0)) < 0.001) this.lay = this.state.laid ? 1 : 0;
    if (Math.abs(this.panelT - (this.state.panelOff ? 1 : 0)) < 0.001) this.panelT = this.state.panelOff ? 1 : 0;
    this.apply();
  }

  private apply(): void {
    const { w, h } = MACHINE;
    const l = smooth(this.lay);
    this.yawGroup.position.y = MACHINE.benchY + h / 2 + (w / 2 - h / 2) * l;
    this.yawGroup.rotation.y = this.state.yaw;
    this.tilt.rotation.z = -Math.PI / 2 * l;
    // panel: lerp between "attached" and "resting on the bench"
    this.root.updateMatrixWorld(true);
    this.anchor.getWorldPosition(this.tmpP);
    this.anchor.getWorldQuaternion(this.tmpQ);
    const attachedP = this.tmpP.clone().sub(this.root.position);
    const attachedQ = this.tmpQ.clone();
    const t = smooth(this.panelT);
    // lift the panel a little during travel
    this.panel.position.lerpVectors(attachedP, this.restP, t);
    this.panel.position.y += Math.sin(t * Math.PI) * 0.12;
    this.panel.quaternion.slerpQuaternions(attachedQ, this.restQ, t);
  }
}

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
  dist = 1.7;
  private t = 0;
  private entering = true;
  private from: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  private playerPose: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  private target = new THREE.Vector3(MACHINE.x - 0.2, 1.0, MACHINE.z + 0.05);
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
      if (input.wasPressed('KeyX')) machine.togglePanel();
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
