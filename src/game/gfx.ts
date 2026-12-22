import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';

/** Soft studio reflections. Without them metal and plastic look like flat paint. */
export function studioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const tex = pmrem.fromScene(room, 0.04).texture;
  room.dispose();
  pmrem.dispose();
  return tex;
}

const solid = (m: THREE.Material): boolean => m.visible && !m.transparent;

/** Contact shadows (ambient occlusion) on top of the normal render. Used on medium and high quality. */
export class Gfx {
  private composer: EffectComposer | null = null;
  private ao: GTAOPass | null = null;
  private stats = { calls: 0, triangles: 0 };

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera) {}

  /** Draw calls of the scene itself (the post passes would otherwise overwrite the counter). */
  get sceneStats(): { calls: number; triangles: number } {
    return this.stats;
  }

  setEnabled(on: boolean): void {
    if (on === !!this.composer) return;
    if (!on) {
      this.composer?.dispose();
      this.ao?.dispose();
      this.composer = null;
      this.ao = null;
      return;
    }
    const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 });
    const c = new EffectComposer(this.renderer, target);
    c.addPass(new RenderPass(this.scene, this.camera));
    const ao = new GTAOPass(this.scene, this.camera, 4, 4);
    ao.updateGtaoMaterial({ radius: 0.12, distanceExponent: 1.4, thickness: 0.6, scale: 1.15, samples: 16, distanceFallOff: 1, screenSpaceRadius: false });
    ao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 8, radiusExponent: 2, rings: 2, samples: 12 });
    ao.blendIntensity = 0.9;
    this.hideFromAo(ao);
    c.addPass(ao);
    c.addPass(new OutputPass());
    this.composer = c;
    this.ao = ao;
  }

  resize(w: number, h: number): void {
    this.composer?.setPixelRatio(this.renderer.getPixelRatio());
    this.composer?.setSize(w, h);
  }

  render(): void {
    if (this.composer) this.composer.render();
    else {
      this.renderer.render(this.scene, this.camera);
      this.note();
    }
  }

  private note(): void {
    this.stats.calls = this.renderer.info.render.calls;
    this.stats.triangles = this.renderer.info.render.triangles;
  }

  /** Glass, ghosts, blur discs and invisible click helpers must not cast contact shadows. */
  private hideFromAo(ao: GTAOPass): void {
    const hidden: THREE.Object3D[] = [];
    const pass = ao as unknown as { _overrideVisibility: () => void; _restoreVisibility: () => void };
    pass._overrideVisibility = () => {
      this.note(); // the beauty pass has just finished
      this.scene.traverseVisible((o) => {
        const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
        if (!m) return;
        if ((o as THREE.Points).isPoints || (o as THREE.Line).isLine || (o as THREE.Sprite).isSprite || !(Array.isArray(m) ? m.every(solid) : solid(m))) hidden.push(o);
      });
      // Hide by layer, not by `visible`: opaque children of a glass mesh must still count
      for (const o of hidden) o.layers.disable(0);
    };
    pass._restoreVisibility = () => {
      for (const o of hidden) o.layers.enable(0);
      hidden.length = 0;
    };
  }
}
