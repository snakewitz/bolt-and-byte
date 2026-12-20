import * as THREE from 'three';

export interface Interactable {
  id: string;
  object: THREE.Object3D;
  /** Text after the key hint, e.g. "Use workbench". */
  prompt: string;
  range: number;
  onInteract: () => void;
}

/** Data-driven registry; the player looks at objects and presses E. */
export class InteractionSystem {
  private items = new Map<string, Interactable>();
  private meshes: THREE.Object3D[] = [];
  private ray = new THREE.Raycaster();
  private center = new THREE.Vector2(0, 0);
  current: Interactable | null = null;

  register(item: Interactable): void {
    this.items.set(item.id, item);
    item.object.traverse((o) => {
      o.userData['interactableId'] = item.id;
      if ((o as THREE.Mesh).isMesh) this.meshes.push(o);
    });
  }

  update(camera: THREE.Camera): void {
    this.ray.setFromCamera(this.center, camera);
    this.ray.far = 4;
    const hit = this.ray.intersectObjects(this.meshes, false)[0];
    this.current = null;
    if (!hit) return;
    const id = hit.object.userData['interactableId'] as string | undefined;
    const item = id ? this.items.get(id) : undefined;
    if (item && hit.distance <= item.range) this.current = item;
  }

  interact(): void {
    this.current?.onInteract();
  }
}
