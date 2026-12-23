import * as THREE from 'three';
import { getPart } from '../data/parts';
import type { MachineState } from '../sim/machine/types';
import { Builder, swatch } from './models/atlas';
import type { PartModels } from './models';

export const KIT = { x: 1.43, y: 0.93, z: -3.3, w: 0.4, d: 0.27, h: 0.1 } as const;

/** The orange case with the shop's own test parts on the workbench. A part that is borrowed leaves its foam cut-out empty. */
export class TestKitBox {
  readonly root = new THREE.Group();
  private things: { part: THREE.Object3D; used: (slot: string) => boolean }[] = [];

  constructor(models: PartModels) {
    const { w, d, h } = KIT;
    const b = new Builder();
    const shell = swatch(0xe8701a, 0.55);
    const foam = swatch(0x1c1e22, 0.95);
    const steel = swatch(0xb9bec6, 0.35, 0.8);
    b.box(w, 0.012, d, shell, 0, 0.006, 0, 0.004);
    for (const s of [-1, 1]) {
      b.box(w, h, 0.01, shell, 0, h / 2, s * (d / 2 - 0.005), 0.004);
      b.box(0.01, h, d - 0.02, shell, s * (w / 2 - 0.005), h / 2, 0, 0.003);
      b.box(0.034, 0.03, 0.007, steel, s * w * 0.3, h - 0.014, d / 2 + 0.003, 0.002); // latches
    }
    b.box(w - 0.02, 0.03, d - 0.02, foam, 0, 0.027, 0, 0.002);
    // lid, leaning back on its hinge, foam inside
    const tilt = -0.28;
    const at = (k: number, z: number): [number, number, number] => [0, h + Math.cos(tilt) * k - Math.sin(tilt) * z, -d / 2 + Math.sin(tilt) * k + Math.cos(tilt) * z];
    b.box(w, d, 0.03, shell, ...at(d / 2, -0.012), 0.006, tilt);
    b.box(w - 0.03, d - 0.03, 0.012, foam, ...at(d / 2, 0.006), 0.003, tilt);
    b.box(0.13, 0.012, 0.02, foam, 0, h * 0.62, d / 2 + 0.014, 0.005); // handle
    b.label('test-kit', 256, 56, (g, cw, ch) => {
      g.fillStyle = '#f7f4ea';
      g.fillRect(0, 0, cw, ch);
      g.fillStyle = '#1c1e22';
      g.font = 'bold 34px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('TEST PARTS', cw / 2, ch / 2 + 2);
    }, 0.2, 0.044, ...at(d * 0.62, 0.0135), tilt);
    this.root.add(b.build());
    this.root.position.set(KIT.x, KIT.y, KIT.z);
    const put = (id: string, x: number, y: number, z: number, rot: [number, number, number], used: (slot: string) => boolean): void => {
      const part = models.get(getPart(id));
      part.position.set(x, y, z);
      part.rotation.set(...rot);
      this.root.add(part);
      this.things.push({ part, used });
    };
    put('psu-corsair-cv450', -0.11, 0.078, 0.03, [0, 0, 0], (s) => s === 'psu');
    put('gpu-asus-phoenix-gtx-1650', 0.085, 0.066, -0.045, [Math.PI, 0, 0], (s) => s.startsWith('pcie'));
    put('ram-corsair-vengeance-lpx-8-3200', 0.07, 0.055, 0.075, [0, 0, 0], (s) => s.startsWith('dimm'));
    put('sto-crucial-mx500-500', 0.155, 0.047, 0.065, [0, Math.PI / 2, 0], (s) => s.startsWith('m2') || s.startsWith('bay'));
  }

  update(m: MachineState): void {
    const slots = Object.keys(m.testing ?? {});
    for (const t of this.things) t.part.visible = !slots.some(t.used);
  }
}
