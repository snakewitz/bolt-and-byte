import * as THREE from 'three';
import type { ItemKindDef, ItemState } from '../sim/world/placement';

interface Tween {
  pos: THREE.Vector3;
  rotY: number;
  speed: number;
  keep: boolean;
}

/** Creates and animates the 3D meshes for carriable items (placeholder boxes in Phase 1). */
export class ItemsView {
  readonly root = new THREE.Group();
  private meshes = new Map<string, THREE.Group>();
  private tweens = new Map<string, Tween>();
  private textures = new Map<string, THREE.CanvasTexture>();

  constructor(private kinds: Record<string, ItemKindDef>, private modelFor: (kindId: string) => THREE.Object3D | null = () => null) {}

  private labelTexture(kind: ItemKindDef): THREE.CanvasTexture {
    const cached = this.textures.get(kind.id);
    if (cached) return cached;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const hex = `#${kind.color.toString(16).padStart(6, '0')}`;
    g.fillStyle = hex;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = 'rgba(255,255,255,0.18)';
    g.fillRect(0, 52, 128, 24);
    g.fillStyle = 'rgba(0,0,0,0.55)';
    g.font = 'bold 20px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(kind.label, 64, 65);
    g.strokeStyle = 'rgba(0,0,0,0.35)';
    g.lineWidth = 4;
    g.strokeRect(2, 2, 124, 124);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    this.textures.set(kind.id, t);
    return t;
  }

  add(state: ItemState): THREE.Group {
    const kind = this.kinds[state.kind];
    if (!kind) throw new Error(`Unknown item kind ${state.kind}`);
    const g = new THREE.Group();
    const model = this.modelFor(state.kind);
    const mesh = model ?? new THREE.Mesh(
      new THREE.BoxGeometry(...kind.size),
      new THREE.MeshStandardMaterial({ map: this.labelTexture(kind), roughness: kind.id === 'pc-tower' ? 0.4 : 0.85, metalness: kind.id === 'pc-tower' ? 0.3 : 0 }),
    );
    if (!model) {
      const bm = mesh as THREE.Mesh;
      bm.castShadow = true;
      bm.receiveShadow = true;
    }
    g.add(mesh);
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
