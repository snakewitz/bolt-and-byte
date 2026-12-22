import * as THREE from 'three';
import type { ItemKindDef, ItemState } from '../sim/world/placement';
import { itemModel } from './models/items';

interface Tween {
  pos: THREE.Vector3;
  rotY: number;
  speed: number;
  keep: boolean;
}

/** Creates and animates the 3D meshes for carriable items. */
export class ItemsView {
  readonly root = new THREE.Group();
  private meshes = new Map<string, THREE.Group>();
  private tweens = new Map<string, Tween>();

  constructor(private kinds: Record<string, ItemKindDef>, private modelFor: (kindId: string) => THREE.Object3D | null = () => null) {}

  add(state: ItemState): THREE.Group {
    const kind = this.kinds[state.kind];
    if (!kind) throw new Error(`Unknown item kind ${state.kind}`);
    const g = new THREE.Group();
    const model = itemModel(state.kind) ?? this.modelFor(state.kind);
    if (!model) throw new Error(`No model for item kind ${state.kind}`);
    g.add(model);
    g.position.set(state.x, state.y, state.z);
    g.rotation.y = state.rotY;
    g.userData['itemId'] = state.id;
    this.root.add(g);
    this.meshes.set(state.id, g);
    return g;
  }

  remove(id: string): void {
    const m = this.meshes.get(id);
    if (m) this.root.remove(m);
    this.meshes.delete(id);
    this.tweens.delete(id);
  }

  get(id: string): THREE.Group | undefined {
    return this.meshes.get(id);
  }

  /** Smoothly move an item to a pose. keep=true keeps following (held items); false removes the tween on arrival. */
  moveTo(id: string, pos: THREE.Vector3, rotY: number, speed = 18, keep = false): void {
    this.tweens.set(id, { pos: pos.clone(), rotY, speed, keep });
  }

  snap(id: string, pos: THREE.Vector3, rotY: number): void {
    const m = this.meshes.get(id);
    if (!m) return;
    m.position.copy(pos);
    m.rotation.y = rotY;
    this.tweens.delete(id);
  }

  update(dt: number): void {
    for (const [id, tw] of this.tweens) {
      const m = this.meshes.get(id);
      if (!m) {
        this.tweens.delete(id);
        continue;
      }
      const k = 1 - Math.exp(-tw.speed * dt);
      m.position.lerp(tw.pos, k);
      let d = tw.rotY - m.rotation.y;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      m.rotation.y += d * k;
      if (!tw.keep && m.position.distanceToSquared(tw.pos) < 1e-6 && Math.abs(d) < 1e-3) {
        m.position.copy(tw.pos);
        m.rotation.y = tw.rotY;
        this.tweens.delete(id);
      }
    }
  }
}
