import type * as THREE from 'three';

/** F3 overlay: fps, draw calls, geometries/textures, JS heap (Chromium only). */
export class DebugOverlay {
  private el: HTMLDivElement;
  visible = false;

  constructor(root: HTMLElement) {
    this.el = document.createElement('div');
    this.el.className = 'debug';
    this.el.hidden = true;
    root.appendChild(this.el);
  }

  toggle(): void {
    this.visible = !this.visible;
    this.el.hidden = !this.visible;
  }

  update(fps: number, renderer: THREE.WebGLRenderer): void {
    if (!this.visible) return;
    const info = renderer.info;
    const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
    this.el.textContent =
      `FPS ${fps.toFixed(0)}\n` +
      `Draw calls ${info.render.calls}  Tris ${info.render.triangles}\n` +
      `Geometries ${info.memory.geometries}  Textures ${info.memory.textures}\n` +
      (mem ? `JS heap ${(mem.usedJSHeapSize / 1048576).toFixed(0)} MB` : '');
  }
}
