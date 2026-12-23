import * as THREE from 'three';

export type Mode = 'fps' | 'bench';
export type ActionKey = 'E' | 'LMB' | 'RMB' | 'Q';

export interface Action {
  key: ActionKey;
  label: string;
  modes: Mode[];
  run: () => void;
  enabled?: () => boolean;
}

export interface Interactable {
  id: string;
  name: string;
  object: THREE.Object3D;
  /** Max distance from the camera (meters). */
  range: number;
  /** Modes in which this object can be targeted. */
  modes: Mode[];
  actions: Action[];
}

interface Entry {
  item: Interactable;
  meshes: THREE.Object3D[];
}

const KEY_CODES: Record<ActionKey, string> = { E: 'KeyE', LMB: 'Mouse0', RMB: 'Mouse2', Q: 'KeyQ' };
export { KEY_CODES };

/** Data-driven registry. Objects are targeted by a ray; occluders only block it. */
export class InteractionSystem {
  private entries = new Map<string, Entry>();
  private occluders: THREE.Object3D[] = [];
  private pool: THREE.Object3D[] = [];
  private dirty = true;
  private raycaster = new THREE.Raycaster();
  current: Interactable | null = null;
  /** Distance of the current target from the camera (meters). */
  currentDist = Infinity;

  setOccluders(objs: THREE.Object3D[]): void {
    this.occluders = objs;
    this.dirty = true;
  }

  register(item: Interactable): void {
    const meshes: THREE.Object3D[] = [];
    item.object.traverse((o) => {
      o.userData['interactableId'] = item.id;
      if ((o as THREE.Mesh).isMesh) meshes.push(o);
    });
    this.entries.set(item.id, { item, meshes });
    this.dirty = true;
  }

  unregister(id: string): void {
    const e = this.entries.get(id);
    if (!e) return;
    e.item.object.traverse((o) => delete o.userData['interactableId']);
    this.entries.delete(id);
    this.dirty = true;
  }

  get(id: string): Interactable | undefined {
    return this.entries.get(id)?.item;
  }

  /** The ray used for targeting is exposed so carrying can reuse it. */
  readonly ray = new THREE.Ray();

  /** Walking around (true) or working at the bench with the cursor. */
  firstPerson = true;

  update(camera: THREE.Camera, ndc: THREE.Vector2, mode: Mode): void {
    this.firstPerson = mode === 'fps';
    if (this.dirty) {
      this.pool = [...this.occluders];
      for (const e of this.entries.values()) this.pool.push(...e.meshes);
      this.dirty = false;
    }
    this.raycaster.setFromCamera(ndc, camera);
    this.ray.copy(this.raycaster.ray);
    this.raycaster.far = 14;
    this.current = null;
    this.currentDist = Infinity;
    const hit = this.raycaster.intersectObjects(this.pool, false)[0];
    if (!hit) return;
    const id = hit.object.userData['interactableId'] as string | undefined;
    const e = id ? this.entries.get(id) : undefined;
    if (e && e.item.modes.includes(mode) && (mode === 'bench' || hit.distance <= e.item.range)) {
      this.current = e.item;
      this.currentDist = hit.distance;
    }
  }

  /** Actions of the current target that are usable in this mode. */
  availableActions(mode: Mode): Action[] {
    return (this.current?.actions ?? []).filter((a) => a.modes.includes(mode) && (a.enabled?.() ?? true));
  }

  /** Runs the matching action of the current target. Returns true if one ran. */
  trigger(key: ActionKey, mode: Mode): boolean {
    const a = this.availableActions(mode).find((x) => x.key === key);
    if (!a) return false;
    a.run();
    return true;
  }
}
