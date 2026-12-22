import * as THREE from 'three';
import { studioEnvironment } from './gfx';
import type { PartDef } from '../sim/parts/types';
import type { PartModels } from './models';

const W = 480;
const H = 360;

/** Product photos for the store: renders the procedural part models to small transparent PNGs (cached). */
export class PartThumbs {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, W / H, 0.01, 20);
  private cache = new Map<string, string>();

  constructor(private models: PartModels) {
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f99, 0.7));
    const key = new THREE.DirectionalLight(0xffffff, 2.6);
    key.position.set(1, 2, 1.5);
    this.scene.add(key);
    const fill = new THREE.DirectionalLight(0xbfd4ff, 1.1);
    fill.position.set(-2, 0.5, -1);
    this.scene.add(fill);
  }

  private ensure(): THREE.WebGLRenderer {
    if (!this.renderer) {
      const canvas = document.createElement('canvas');
      this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
      this.renderer.setSize(W, H, false);
      this.renderer.setClearColor(0x000000, 0);
      this.scene.environment = studioEnvironment(this.renderer);
      this.scene.environmentIntensity = 0.7;
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    }
    return this.renderer;
  }

  get(def: PartDef): string {
    const hit = this.cache.get(def.id);
    if (hit) return hit;
    let url = '';
    try {
      const r = this.ensure();
      const model = this.models.get(def);
      this.scene.add(model);
      const box = new THREE.Box3().setFromObject(model);
      const c = box.getCenter(new THREE.Vector3());
      const radius = box.getSize(new THREE.Vector3()).length() / 2;
      const dist = (radius / Math.sin(THREE.MathUtils.degToRad(this.camera.fov / 2))) * 0.95;
      const dir = new THREE.Vector3(0.75, 0.7, 1).normalize();
      this.camera.position.copy(c).addScaledVector(dir, dist);
      this.camera.lookAt(c);
      this.camera.near = Math.max(0.01, dist - radius * 2);
      this.camera.far = dist + radius * 2;
      this.camera.updateProjectionMatrix();
      r.render(this.scene, this.camera);
      url = r.domElement.toDataURL('image/png');
      this.scene.remove(model);
    } catch {
      url = '';
    }
    this.cache.set(def.id, url);
    return url;
  }
}
