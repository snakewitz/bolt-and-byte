import * as THREE from 'three';
import { getPart } from '../data/parts';
import type { BootResult } from '../sim/boot/boot';
import { boardLight, senses } from '../sim/diag/senses';
import { testPartName } from '../sim/diag/testKit';
import type { Parts } from '../sim/machine/layout';
import type { MachineState } from '../sim/machine/types';

const PUFFS = 14;
/** Coffee stains on the board where nothing covers them: share of the width, millimeters from the top edge, radius in meters. The last ones vanish first. */
const STAINS: readonly [number, number, number][] = [[0.86, 128, 0.036], [0.62, 152, 0.026], [0.9, 62, 0.024], [0.36, 146, 0.024], [0.76, 164, 0.017]];

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Soft blob with a darker, uneven rim, like a dried drop. */
function stainTexture(): THREE.CanvasTexture {
  return canvas(128, 128, (g) => {
    const edge = (r: number): void => {
      g.beginPath();
      for (let i = 0; i <= 60; i++) {
        const a = (i / 60) * Math.PI * 2;
        const k = r * (1 + 0.07 * Math.sin(a * 3 + 1) + 0.05 * Math.sin(a * 5));
        g.lineTo(64 + Math.cos(a) * k, 64 + Math.sin(a) * k);
      }
    };
    g.fillStyle = 'rgba(112,60,22,0.84)';
    edge(54);
    g.fill();
    g.strokeStyle = 'rgba(52,24,6,0.95)';
    g.lineWidth = 5;
    g.stroke();
    g.strokeStyle = 'rgba(70,36,12,0.4)';
    g.lineWidth = 3;
    edge(38);
    g.stroke();
  });
}

const puffTexture = (): THREE.CanvasTexture => canvas(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 1, 32, 32, 31);
  r.addColorStop(0, 'rgba(255,255,255,0.8)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});

const scorchTexture = (): THREE.CanvasTexture => canvas(64, 64, (g) => {
  const r = g.createRadialGradient(32, 32, 2, 32, 32, 31);
  r.addColorStop(0, 'rgba(6,4,3,0.95)');
  r.addColorStop(0.5, 'rgba(18,11,7,0.8)');
  r.addColorStop(1, 'rgba(50,30,16,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
});

const labels = new Map<string, THREE.SpriteMaterial>();
/** Little name tag that is always readable, whatever is in front of it. */
function label(text: string, color: string): THREE.Sprite {
  let m = labels.get(text);
  if (!m) {
    const map = canvas(256, 64, (g) => {
      g.fillStyle = 'rgba(12,13,16,0.88)';
      g.beginPath();
      g.roundRect(2, 2, 252, 60, 16);
      g.fill();
      g.fillStyle = color;
      g.beginPath();
      g.arc(34, 32, 11, 0, 7);
      g.fill();
      g.fillStyle = '#fff';
      g.font = 'bold 32px system-ui, sans-serif';
      g.textBaseline = 'middle';
      g.fillText(text, 58, 34);
    });
    m = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
    labels.set(text, m);
  }
  const s = new THREE.Sprite(m);
  s.scale.set(0.076, 0.019, 1);
  s.renderOrder = 21;
  return s;
}

/** Shows what is wrong right on the PC: smoke, coffee stains, burn marks, name tags for the fault light and for test parts. */
export class FaultFx {
  /** Case-local space, shared with the parts. */
  readonly group = new THREE.Group();
  private decals = new THREE.Group();
  private light = new THREE.Group();
  private stainMat = new THREE.MeshStandardMaterial({ map: stainTexture(), transparent: true, depthWrite: false, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
  private scorchMat = new THREE.MeshBasicMaterial({ map: scorchTexture(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  private disc = new THREE.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
  private puffMat = Array.from({ length: PUFFS }, () => new THREE.SpriteMaterial({ map: puffTex(), color: 0xb9bcc2, transparent: true, opacity: 0, depthWrite: false }));
  private puffs = this.puffMat.map((m) => new THREE.Sprite(m));
  private leds = new Map<string, THREE.Vector3>();
  private source: THREE.Vector3 | null = null;
  private smokeT = 0;
  private up = new THREE.Vector3();
  private q = new THREE.Quaternion();
  private lit: string | null = null;

  constructor() {
    this.group.add(this.decals, this.light);
    for (const p of this.puffs) {
      p.visible = false;
      this.group.add(p);
    }
  }

  rebuild(m: MachineState, parts: Parts, roots: ReadonlyMap<string, THREE.Object3D>): void {
    this.decals.clear();
    this.leds.clear();
    this.lit = null;
    this.light.clear();
    this.source = null;
    const board = roots.get('mobo');
    const inst = parts[m.mounts['mobo'] ?? ''];
    if (board && inst) {
      const [w, h, d] = getPart(inst.defId).size;
      const at = (u: number, v: number, y: number): THREE.Vector3 => new THREE.Vector3((u - 0.5) * w, -h / 2 + 0.0016 + y, (v - 0.5) * d).applyQuaternion(board.quaternion).add(board.position);
      const flat = (mat: THREE.Material, u: number, v: number, y: number, r: number): void => {
        const x = new THREE.Mesh(this.disc, mat);
        x.position.copy(at(u, v, y));
        x.quaternion.copy(board.quaternion);
        x.scale.setScalar(r);
        x.renderOrder = 3;
        x.raycast = () => undefined;
        this.decals.add(x);
      };
      if (inst.fault === 'coffee') STAINS.slice(0, inst.stains ?? STAINS.length).forEach(([u, v, r], i) => flat(this.stainMat, u, v / 1000 / d, 0.0006 + i * 0.0002, r));
      if (inst.fault === 'vrm-burnt') {
        flat(this.scorchMat, 41 / (w * 1000), 0.3, 0.0092, 0.022);
        this.source = at(41 / (w * 1000), 0.3, 0.015);
      }
      board.traverse((o) => {
        if (o.name.startsWith('led-')) this.leds.set(o.name.slice(4), o.position.clone().applyQuaternion(board.quaternion).add(board.position));
      });
    }
    const gpu = roots.get('pcie-0');
    if (gpu && senses(m, parts).some((s) => s.kind === 'smoke' && s.slot === 'pcie-0')) this.source = gpu.position.clone().add(new THREE.Vector3(-0.02, 0.02, 0.02));
    for (const slot of Object.keys(m.testing ?? {})) {
      const root = roots.get(slot);
      if (!root || !testPartName(slot)) continue;
      const t = label('TEST', '#ff8a2a');
      t.position.copy(root.position);
      this.decals.add(t);
    }
  }

  /** Name tag next to the lit fault light, only while the inside can be seen. */
  setLight(res: BootResult | null, open: boolean): void {
    const l = open ? boardLight(res) : null;
    const key = l && this.leds.has(l.led) ? l.led : null;
    if (key === this.lit) return;
    this.lit = key;
    this.light.clear();
    if (!l || !key) return;
    const tag = label(l.label, l.led === 'cpu' ? '#ff4a3a' : l.led === 'vga' ? '#ffffff' : '#ffb347');
    tag.position.copy(this.leds.get(key)!).add(new THREE.Vector3(-0.012, 0, 0.046));
    this.light.add(tag);
  }

  /** Let it smoke for a few seconds (does nothing when this PC has nothing burnt). */
  smoke(): void {
    if (this.source) this.smokeT = 5;
  }

  tick(dt: number): void {
    if (this.smokeT <= 0) return;
    this.smokeT -= dt;
    // smoke rises in the room, however the PC lies
    this.group.getWorldQuaternion(this.q).invert();
    this.up.set(0, 1, 0).applyQuaternion(this.q);
    const now = 5 - this.smokeT;
    this.puffs.forEach((p, i) => {
      const age = now - i * 0.2;
      const life = age / 2.2;
      p.visible = life > 0 && life < 1 && !!this.source && this.smokeT > 0;
      if (!p.visible || !this.source) return;
      p.position.copy(this.source).addScaledVector(this.up, 0.01 + life * 0.22);
      p.position.x += Math.sin(i * 2.4 + age * 2) * 0.012 * life;
      p.position.z += Math.cos(i * 1.7 + age * 1.6) * 0.012 * life;
      p.scale.setScalar(0.018 + life * 0.075);
      this.puffMat[i]!.opacity = 0.55 * Math.sin(Math.PI * Math.min(1, life * 1.05));
    });
  }
}

let puff: THREE.CanvasTexture | null = null;
function puffTex(): THREE.CanvasTexture {
  return (puff ??= puffTexture());
}
