import * as THREE from 'three';
import { canPickUp, carrySpeedFactor } from '../sim/world/carry';
import { QUARTER, findPlacement, itemAabb, quantizeRot, type Aabb, type ItemKindDef, type ItemState, type PlacementResult, type Surface } from '../sim/world/placement';
import type { SaveGame } from '../sim/core/save';
import type { AudioManager } from './audio';
import type { InteractionSystem, Mode } from './interaction';
import type { ItemsView } from './itemsView';

export interface CarryDeps {
  state: SaveGame;
  items: ItemsView;
  interaction: InteractionSystem;
  kinds: Record<string, ItemKindDef>;
  surfaces: Surface[];
  staticBlockers: Aabb[];
  /** Dynamic blockers (e.g. the machine on the bench). */
  extraBlockers: () => Aabb[];
  audio: AudioManager;
  toast: (text: string) => void;
}

const BENCH_SURFACES = new Set(['bench', 'tray']);
const REASONS = { 'no-surface': 'Nothing to put it on there', overhang: "It doesn't fit on that surface", blocked: 'Something is in the way' } as const;

/** Picking up, carrying, rotating and placing items. Rules live in sim/world; this wires them to 3D. */
export class CarryController {
  rotSteps = 0;
  placement: PlacementResult | null = null;
  private ghost: THREE.Mesh;
  private ghostMat = new THREE.MeshBasicMaterial({ color: 0x4cff7a, transparent: true, opacity: 0.3, depthWrite: false });
  private edgeMat = new THREE.LineBasicMaterial({ color: 0x4cff7a });
  private tmp = new THREE.Vector3();
  private dir = new THREE.Vector3();

  constructor(private d: CarryDeps, scene: THREE.Scene) {
    this.ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), this.ghostMat);
    this.ghost.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), this.edgeMat));
    this.ghost.visible = false;
    this.ghost.renderOrder = 10;
    scene.add(this.ghost);
    scene.add(d.items.root);
    for (const it of d.state.items) {
      d.items.add(it);
      if (it.id !== d.state.heldId) this.registerTarget(it);
    }
  }

  get heldState(): ItemState | undefined {
    return this.d.state.heldId ? this.d.state.items.find((i) => i.id === this.d.state.heldId) : undefined;
  }

  get heldKind(): ItemKindDef | undefined {
    const h = this.heldState;
    return h ? this.d.kinds[h.kind] : undefined;
  }

  get speedFactor(): number {
    return carrySpeedFactor(this.heldKind);
  }

  private registerTarget(it: ItemState): void {
    const kind = this.d.kinds[it.kind]!;
    const mesh = this.d.items.get(it.id)!;
    this.d.interaction.register({
      id: `item:${it.id}`,
      name: `${kind.name} (${kind.weight} kg)`,
      object: mesh,
      range: 2.8,
      modes: ['fps', 'bench'],
      actions: [
        { key: 'E', label: 'Pick up', modes: ['fps'], run: () => this.pickUp(it.id), enabled: () => canPickUp(this.d.state.heldId) },
        { key: 'LMB', label: 'Pick up', modes: ['bench'], run: () => this.pickUp(it.id), enabled: () => canPickUp(this.d.state.heldId) },
      ],
    });
  }

  /** Create an item in the world (optionally straight into the hands). */
  addItem(it: ItemState, hold = false): void {
    this.d.state.items.push(it);
    this.d.items.add(it);
    if (hold) {
      this.d.state.heldId = it.id;
      this.rotSteps = 0;
    } else this.registerTarget(it);
  }

  /** Delete an item from the world (e.g. a part that was just installed). */
  removeItem(id: string): void {
    this.d.interaction.unregister(`item:${id}`);
    this.d.items.remove(id);
    this.d.state.items = this.d.state.items.filter((i) => i.id !== id);
    if (this.d.state.heldId === id) this.d.state.heldId = null;
    this.ghost.visible = false;
    this.placement = null;
  }

  pickUp(id: string): void {
    if (!canPickUp(this.d.state.heldId)) return;
    const it = this.d.state.items.find((i) => i.id === id);
    const kind = it && this.d.kinds[it.kind];
    if (!it || !kind) return;
    this.d.state.heldId = id;
    this.rotSteps = 0;
    this.d.interaction.unregister(`item:${id}`);
    this.d.audio.clack(Math.min(1, kind.weight / 6));
  }

  rotate(): void {
    if (!this.heldState) return;
    this.rotSteps = (this.rotSteps + 1) % 4;
    this.d.audio.uiClick();
  }

  tryPlace(): boolean {
    const it = this.heldState;
    const kind = this.heldKind;
    const p = this.placement;
    if (!it || !kind) return false;
    if (!p || !p.valid) {
      this.d.audio.error();
      this.d.toast(p ? REASONS[p.reason ?? 'blocked'] : REASONS['no-surface']);
      return false;
    }
    it.x = p.x;
    it.y = p.y;
    it.z = p.z;
    it.rotY = this.lastRotY;
    this.d.state.heldId = null;
    this.d.items.moveTo(it.id, this.tmp.set(p.x, p.y, p.z), it.rotY, 22, false);
    this.registerTarget(it);
    this.d.audio.clack(Math.min(1, kind.weight / 6));
    this.ghost.visible = false;
    this.placement = null;
    return true;
  }

  private lastRotY = 0;

  /** Called every frame. `ray` is the targeting ray (camera center in FPS, cursor in bench mode). */
  update(dt: number, ray: THREE.Ray, camera: THREE.PerspectiveCamera, viewYaw: number, mode: Mode): void {
    const it = this.heldState;
    const kind = this.heldKind;
    if (!it || !kind) {
      this.ghost.visible = false;
      this.placement = null;
      return;
    }
    this.lastRotY = quantizeRot(viewYaw + this.rotSteps * QUARTER);
    const blockers: Aabb[] = [...this.d.staticBlockers, ...this.d.extraBlockers()];
    for (const o of this.d.state.items) {
      if (o.id === it.id) continue;
      const k = this.d.kinds[o.kind];
      if (k) blockers.push(itemAabb(k.size, o.x, o.y, o.z, o.rotY));
    }
    const surfaces = mode === 'bench' ? this.d.surfaces.filter((s) => BENCH_SURFACES.has(s.id)) : this.d.surfaces;
    const p = findPlacement({
      origin: ray.origin,
      dir: ray.direction,
      maxDist: mode === 'bench' ? 14 : 3.2,
      size: kind.size,
      rotY: this.lastRotY,
      surfaces,
      blockers,
    });
    this.placement = p;

    if (p.hit) {
      this.ghost.visible = true;
      this.ghost.position.set(p.x, p.y, p.z);
      this.ghost.rotation.y = this.lastRotY;
      this.ghost.scale.set(kind.size[0] + 0.004, kind.size[1] + 0.004, kind.size[2] + 0.004);
      const c = p.valid ? 0x4cff7a : 0xff5a4c;
      this.ghostMat.color.setHex(c);
      this.edgeMat.color.setHex(c);
    } else {
      this.ghost.visible = false;
    }

    const mesh = this.d.items.get(it.id);
    if (!mesh) return;
    if (mode === 'bench' && p.hit) {
      this.d.items.moveTo(it.id, this.tmp.set(p.x, p.y + 0.1, p.z), this.lastRotY, 16, true);
    } else {
      const maxDim = Math.max(...kind.size);
      camera.getWorldDirection(this.dir);
      this.tmp.set(0.2, -0.27 - kind.size[1] * 0.25, -(0.62 + maxDim * 0.85));
      camera.localToWorld(this.tmp);
      this.d.items.moveTo(it.id, this.tmp, viewYaw + this.rotSteps * QUARTER, 16, true);
    }
    void dt;
  }
}
