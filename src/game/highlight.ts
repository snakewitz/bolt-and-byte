import * as THREE from 'three';

/** Hover highlight: adds a soft warm emissive glow to all (non-emissive) materials of an object. */
export class Highlighter {
  private current: THREE.Object3D | null = null;
  private saved = new Map<THREE.MeshStandardMaterial, { color: number; intensity: number }>();

  set(obj: THREE.Object3D | null): void {
    if (obj === this.current) return;
    this.clear();
    this.current = obj;
    if (!obj) return;
    obj.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      if (!m) return;
      for (const mm of Array.isArray(m) ? m : [m]) {
        const sm = mm as THREE.MeshStandardMaterial;
        if (!sm.emissive || this.saved.has(sm) || sm.emissive.getHex() !== 0) continue;
        this.saved.set(sm, { color: sm.emissive.getHex(), intensity: sm.emissiveIntensity });
        sm.emissive.setHex(0xffa530);
        sm.emissiveIntensity = 0.28;
      }
    });
  }

  clear(): void {
    for (const [m, s] of this.saved) {
      m.emissive.setHex(s.color);
      m.emissiveIntensity = s.intensity;
    }
    this.saved.clear();
    this.current = null;
  }
}
