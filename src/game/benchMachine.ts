import * as THREE from 'three';
import type { CaseDef } from '../sim/parts/types';
import { MACHINE, PANEL_REST, type BenchState, type Dims } from '../sim/world/bench';
import { buildCaseShell, WALL } from './models/caseModel';
import { cloneModel } from './models/kit';

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Corner brackets and a case outline that mark the empty build spot. */
function spotTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 490;
  const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(255,179,71,0.10)';
  g.fillRect(6, 6, 244, 478);
  g.strokeStyle = '#ffb347';
  g.lineWidth = 8;
  for (const [x, y, sx, sy] of [[8, 8, 1, 1], [248, 8, -1, 1], [8, 482, 1, -1], [248, 482, -1, -1]] as const) {
    g.beginPath();
    g.moveTo(x + sx * 46, y);
    g.lineTo(x, y);
    g.lineTo(x, y + sy * 46);
    g.stroke();
  }
  g.fillStyle = '#ffd59a';
  g.textAlign = 'center';
  g.font = 'bold 30px system-ui, sans-serif';
  g.fillText('PLACE', 128, 232);
  g.fillText('CASE HERE', 128, 270);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** The PC on the workbench: an empty build spot, or the installed case with its removable side panel. */
export class BenchMachine {
  readonly root = new THREE.Group();
  /** Case-local space (front = +z, tray = +x, side panel = -x). BuildView attaches its content here. */
  readonly tilt = new THREE.Group();
  dims: Dims = { ...MACHINE.empty };
  caseDef: CaseDef | null = null;
  /** Returns a reason when the panel may not be toggled right now. */
  panelBlocked: () => string | null = () => null;
  private yawGroup = new THREE.Group();
  private pad: THREE.Mesh;
  /** Soft light so the inside of the open case is readable. */
  private fill = new THREE.PointLight(0xfff0dd, 1.6, 1.2, 1.6);
  private body: THREE.Object3D | null = null;
  private panel: THREE.Mesh | null = null;
  private anchor = new THREE.Object3D();
  private lay: number;
  private panelT: number;
  private tmpP = new THREE.Vector3();
  private tmpQ = new THREE.Quaternion();
  private restQ = new THREE.Quaternion();
  private restP = new THREE.Vector3();

  constructor(public state: BenchState) {
    this.lay = state.laid ? 1 : 0;
    this.panelT = state.panelOff ? 1 : 0;
    this.root.position.set(MACHINE.x, 0, MACHINE.z);
    this.root.add(this.yawGroup);
    this.yawGroup.add(this.tilt);
    this.tilt.add(this.anchor);
    this.fill.visible = false;
    this.tilt.add(this.fill);
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: spotTexture(), transparent: true, depthWrite: false }));
    pad.scale.set(this.dims.w, 1, this.dims.d);
    this.pad = pad;
    this.yawGroup.add(pad);
  }

  /** Install (or clear) the case model. */
  setCase(def: CaseDef | null): void {
    if (this.body) this.tilt.remove(this.body);
    if (this.panel) this.root.remove(this.panel);
    this.body = this.panel = null;
    this.caseDef = def;
    this.pad.visible = !def;
    this.fill.visible = !!def;
    if (!def) {
      this.dims = { ...MACHINE.empty };
      this.state.laid = false;
      this.state.panelOff = false;
      this.lay = this.panelT = 0;
      this.apply();
      return;
    }
    const [w, h, d] = def.size;
    this.dims = { w, h, d };
    const shell = buildCaseShell(def);
    this.body = shell.body;
    this.tilt.add(shell.body);
    this.panel = shell.panel;
    this.root.add(shell.panel);
    this.anchor.position.copy(shell.panelAnchor);
    this.fill.position.set(-w / 2 - 0.12, 0.02, 0);
    this.fill.visible = true;
    this.restP.set(PANEL_REST.x - MACHINE.x, MACHINE.benchY + WALL / 2 + 0.001, PANEL_REST.z - MACHINE.z);
    this.restQ.setFromEuler(new THREE.Euler(0, PANEL_REST.yaw, Math.PI / 2, 'YXZ'));
    this.apply();
  }

  /** Parts and fasteners of the build live in the tilt group; the shell is picked as 'shell'. */
  get shellMeshes(): THREE.Object3D[] {
    const out: THREE.Object3D[] = [];
    this.body?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) out.push(o);
    });
    if (this.panel) out.push(this.panel);
    return out;
  }

  /** A ghost-able copy of the shell used when previewing a case on the build spot. */
  static ghostOf(def: CaseDef): THREE.Object3D {
    return cloneModel(buildCaseShell(def).body);
  }

  toggleLaid(): void {
    if (!this.caseDef) return;
    this.state.laid = !this.state.laid;
  }

  /** Prepare the "look inside" view: lay the case down with the open side up. Returns a message when the panel is still on. */
  showInterior(): string | null {
    if (!this.caseDef) return null;
    this.state.laid = true;
    this.spinTo = Math.round(this.state.yaw / Math.PI) * Math.PI;
    if (this.state.panelOff) return null;
    const why = this.panelBlocked();
    if (why) return why;
    this.state.panelOff = true;
    return null;
  }

  /** Stand the case up and turn its front or rear toward the camera. */
  showOutside(rear: boolean): void {
    if (!this.caseDef) return;
    this.state.laid = false;
    this.spinTo = Math.round(this.state.yaw / (Math.PI * 2)) * Math.PI * 2 + (rear ? Math.PI : 0);
  }

  /** Returns false (and does nothing) when blocked, e.g. thumbscrews are in. */
  togglePanel(): boolean {
    if (!this.caseDef || this.panelBlocked()) return false;
    this.state.panelOff = !this.state.panelOff;
    return true;
  }

  rotateBy(dx: number): void {
    this.state.yaw += dx;
    this.spinTo = null;
  }

  private spinTo: number | null = null;

  /** Smoothly turn the PC half a turn (front <-> rear). */
  turnAround(): void {
    if (!this.caseDef) return;
    this.spinTo = (Math.round(this.state.yaw / Math.PI) + 1) * Math.PI;
  }

  update(dt: number): void {
    const k = 1 - Math.exp(-9 * dt);
    if (this.spinTo !== null) {
      this.state.yaw += (this.spinTo - this.state.yaw) * k;
      if (Math.abs(this.spinTo - this.state.yaw) < 0.002) {
        this.state.yaw = this.spinTo;
        this.spinTo = null;
      }
    }
    this.lay += ((this.state.laid ? 1 : 0) - this.lay) * k;
    this.panelT += ((this.state.panelOff ? 1 : 0) - this.panelT) * k;
    if (Math.abs(this.lay - (this.state.laid ? 1 : 0)) < 0.001) this.lay = this.state.laid ? 1 : 0;
    if (Math.abs(this.panelT - (this.state.panelOff ? 1 : 0)) < 0.001) this.panelT = this.state.panelOff ? 1 : 0;
    this.apply();
  }

  /** True while the side panel is (nearly) attached - interior is not reachable then. */
  get panelClosed(): boolean {
    return this.panelT < 0.5;
  }

  private apply(): void {
    const { w, h } = this.dims;
    const l = smooth(this.lay);
    this.yawGroup.position.y = MACHINE.benchY + h / 2 + (w / 2 - h / 2) * l;
    this.yawGroup.rotation.y = this.state.yaw;
    this.tilt.rotation.z = (-Math.PI / 2) * l;
    this.pad.position.y = -h / 2 + 0.002;
    this.pad.scale.set(w, 1, this.dims.d);
    if (!this.panel) return;
    this.root.updateMatrixWorld(true);
    this.anchor.getWorldPosition(this.tmpP);
    this.anchor.getWorldQuaternion(this.tmpQ);
    const t = smooth(this.panelT);
    this.panel.position.copy(this.tmpP).sub(this.root.position).lerp(this.restP, t);
    this.panel.position.y += Math.sin(t * Math.PI) * 0.12;
    this.panel.quaternion.slerpQuaternions(this.tmpQ, this.restQ, t);
  }
}
