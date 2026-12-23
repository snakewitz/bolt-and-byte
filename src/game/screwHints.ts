import * as THREE from 'three';
import type { FastenerDef } from '../sim/machine/types';

/** Stays this long after the cursor left the part, so there is time to turn the PC around. */
const LINGER = 2.5;
const STRENGTH = 0.42;

function glowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,0.55)');
  r.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

/** Soft, steady glow on the screws that hold the part under the cursor. Shines through metal, so screws on the back are found too. */
export class ScrewHints {
  readonly group = new THREE.Group();
  private ids: readonly string[] = [];
  private left = 0;
  private mat = new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffd58a, transparent: true, opacity: 0, depthTest: false, depthWrite: false, toneMapped: false });

  show(ids: readonly string[]): void {
    this.ids = ids;
    this.left = LINGER;
  }

  /** `find` returns a screw that is still in, or undefined. */
  update(dt: number, find: (id: string) => FastenerDef | undefined): void {
    this.left = Math.max(0, this.left - dt);
    const goal = this.left > 0 ? STRENGTH : 0;
    this.mat.opacity += (goal - this.mat.opacity) * (1 - Math.exp(-4 * dt));
    this.group.visible = this.mat.opacity > 0.01;
    if (!this.group.visible) return;
    while (this.group.children.length < this.ids.length) {
      const s = new THREE.Sprite(this.mat);
      s.scale.setScalar(0.022);
      s.renderOrder = 15;
      this.group.add(s);
    }
    this.group.children.forEach((s, i) => {
      const f = this.ids[i] ? find(this.ids[i]) : undefined;
      s.visible = !!f;
      if (f) s.position.set(f.pos[0] + f.axis[0] * 0.003, f.pos[1] + f.axis[1] * 0.003, f.pos[2] + f.axis[2] * 0.003);
    });
  }
}
