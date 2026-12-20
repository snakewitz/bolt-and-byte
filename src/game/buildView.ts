import * as THREE from 'three';
import { getPart } from '../data/parts';
import { fastenersFor, slotsFor, type Parts } from '../sim/machine/layout';
import type { FastenerDef, MachineState, SlotDef, HotbarTool } from '../sim/machine/types';
import type { PartDef } from '../sim/parts/types';
import { MACHINE } from '../sim/world/bench';
import type { BenchMachine } from './benchMachine';
import { cloneModel, disposeClone, mat } from './models/kit';
import type { PartModels } from './models';
import { partPose } from './partPose';
import { CableView } from './cableView';
import type { BootResult } from '../sim/boot/boot';

export type Hit =
  | { kind: 'fastener'; id: string; dist: number }
  | { kind: 'port'; id: string; dist: number }
  | { kind: 'slot'; id: string; dist: number }
  | { kind: 'part'; id: string; dist: number }
  | { kind: 'shell'; id: string; dist: number };

const AXIS_Y = new THREE.Vector3(0, 1, 0);
const headGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.0026, 14);
const thumbGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.007, 16);
const standoffGeo = new THREE.CylinderGeometry(0.0045, 0.0045, 0.0076, 6);
const holeGeo = new THREE.TorusGeometry(0.0042, 0.0009, 6, 14);
const proxyGeo = new THREE.SphereGeometry(0.011, 6, 4);
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
const silver = mat(0xc2c8d0, 0.3, 0.9);
const brass = mat(0xc9a24a, 0.35, 0.85);
const holeMat = new THREE.MeshBasicMaterial({ color: 0x0b0c0e });
const ghostMats = { ok: new THREE.MeshBasicMaterial({ color: 0x4cff7a, transparent: true, opacity: 0.38, depthWrite: false }), issue: new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.4, depthWrite: false }), blocked: new THREE.MeshBasicMaterial({ color: 0xff5a4c, transparent: true, opacity: 0.4, depthWrite: false }) };

/** Renders the machine contents (parts, fasteners, slot hit boxes) inside the bench machine's case space. */
export class BuildView {
  readonly group = new THREE.Group();
  private content = new THREE.Group();
  private ghost: THREE.Object3D | null = null;
  private ghostKey = '';
  private clones: THREE.Object3D[] = [];
  private partRoots = new Map<string, THREE.Object3D>();
  private partMeshes: THREE.Object3D[] = [];
  private slotProxies: THREE.Object3D[] = [];
  private fastenerProxies: THREE.Object3D[] = [];
  private thumbProxies: THREE.Object3D[] = [];
  private raycaster = new THREE.Raycaster();
  private fastenerPos = new Map<string, FastenerDef>();
  readonly cables = new CableView();
  private rotors: THREE.Object3D[] = [];
  private leds = new Map<string, THREE.Mesh>();
  private qMat: THREE.MeshStandardMaterial | null = null;
  private qCanvas = document.createElement('canvas');
  private qTex = new THREE.CanvasTexture(this.qCanvas);
  private power: { res: BootResult | null; on: boolean } = { res: null, on: false };
  spin = false;
  private ring = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0012, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffb347, depthTest: false }));

  constructor(private models: PartModels, private machine: BenchMachine) {
    this.group.add(this.content);
    this.group.add(this.cables.group);
    this.qCanvas.width = 64;
    this.qCanvas.height = 32;
    this.ring.visible = false;
    this.ring.renderOrder = 20;
    this.group.add(this.ring);
    machine.tilt.add(this.group);
  }

  partObject(slotId: string): THREE.Object3D | null {
    return this.partRoots.get(slotId) ?? null;
  }

  /** Rebuild everything from the machine state (cheap: well under 150 objects). */
  rebuild(m: MachineState, parts: Parts, tool: HotbarTool, heldCable: string | null = null): void {
    this.clear();
    const slots = slotsFor(m, parts);
    for (const s of slots) {
      const uid = m.mounts[s.id];
      const inst = uid ? parts[uid] : undefined;
      if (inst) {
        const def = getPart(inst.defId);
        const root = this.models.get(def);
        const pose = partPose(s, def);
        root.position.copy(pose.pos);
        root.quaternion.copy(pose.quat);
        root.traverse((o) => {
          o.userData['slotId'] = s.id;
          if ((o as THREE.Mesh).isMesh) this.partMeshes.push(o);
        });
        this.content.add(root);
        this.clones.push(root);
        this.partRoots.set(s.id, root);
      } else if (s.kind !== 'case' || !m.caseUid) {
        const p = new THREE.Mesh(boxGeo, proxyMat);
        p.scale.set(...s.size);
        if (s.kind === 'case') p.position.set(0, 0, 0);
        else p.position.set(...s.pos);
        p.userData['slotId'] = s.id;
        this.content.add(p);
        this.slotProxies.push(p);
      }
    }
    this.cables.rebuild(m, parts, heldCable, true);
    this.collectPower();
    for (const f of fastenersFor(m, parts)) {
      if (f.requires && !m.mounts[f.requires]) continue;
      const tight = !!m.tight[f.id];
      const alwaysMarked = f.requires !== null;
      if (!tight && !alwaysMarked && tool !== f.tool) continue;
      this.fastenerPos.set(f.id, f);
      const ax = new THREE.Vector3(...f.axis);
      const q = new THREE.Quaternion().setFromUnitVectors(AXIS_Y, ax);
      const pos = new THREE.Vector3(...f.pos);
      let visual: THREE.Mesh;
      if (tight) {
        const geo = f.type === 'standoff' ? standoffGeo : f.type === 'thumb' ? thumbGeo : headGeo;
        visual = new THREE.Mesh(geo, f.type === 'standoff' ? brass : silver);
        const lift = f.type === 'standoff' ? -0.0046 : f.type === 'thumb' ? 0.0035 : 0.0013;
        visual.position.copy(pos).addScaledVector(ax, lift);
        visual.castShadow = true;
      } else {
        visual = new THREE.Mesh(holeGeo, holeMat);
        visual.position.copy(pos).addScaledVector(ax, 0.0008);
      }
      visual.quaternion.copy(q);
      this.content.add(visual);
      const proxy = new THREE.Mesh(proxyGeo, proxyMat);
      proxy.position.copy(pos).addScaledVector(ax, 0.004);
      proxy.userData['fastenerId'] = f.id;
      this.content.add(proxy);
      this.fastenerProxies.push(proxy);
      if (f.type === 'thumb') this.thumbProxies.push(proxy);
    }
  }

  private clear(): void {
    for (const c of this.clones) disposeClone(c);
    this.content.clear();
    this.clones = [];
    this.partRoots.clear();
    this.partMeshes = [];
    this.slotProxies = [];
    this.fastenerProxies = [];
    this.thumbProxies = [];
    this.fastenerPos.clear();
    this.rotors = [];
    this.leds.clear();
  }

  /** Nearest thing under the ray. Fasteners win when they are about as close as anything else. */
  pick(ray: THREE.Ray, panelClosed: boolean): Hit | null {
    this.raycaster.ray.copy(ray);
    this.raycaster.far = 14;
    this.group.updateWorldMatrix(true, true);
    const fast = this.raycaster.intersectObjects(panelClosed ? this.thumbProxies : [...this.fastenerProxies, ...this.cables.proxies], false)[0];
    const others = [...this.machine.shellMeshes, ...(panelClosed ? [] : [...this.partMeshes, ...this.slotProxies])];
    const o = this.raycaster.intersectObjects(others, false)[0];
    if (fast && (!o || fast.distance <= o.distance + 0.07)) {
      const pid = fast.object.userData['portId'] as string | undefined;
      return pid ? { kind: 'port', id: pid, dist: fast.distance } : { kind: 'fastener', id: fast.object.userData['fastenerId'] as string, dist: fast.distance };
    }
    if (!o) return null;
    const slotId = o.object.userData['slotId'] as string | undefined;
    if (slotId) return { kind: this.partRoots.has(slotId) ? 'part' : 'slot', id: slotId, dist: o.distance };
    return { kind: 'shell', id: 'shell', dist: o.distance };
  }

  setHoverFastener(id: string | null): void {
    const f = id ? this.fastenerPos.get(id) : undefined;
    this.ring.visible = !!f;
    if (!f) return;
    const ax = new THREE.Vector3(...f.axis);
    this.ring.position.set(...f.pos).addScaledVector(ax, 0.003);
    this.ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), ax);
  }

  showGhost(slot: SlotDef, def: PartDef, level: 'ok' | 'issue' | 'blocked'): void {
    const key = `${slot.id}|${def.id}|${level}`;
    if (key === this.ghostKey) return;
    this.hideGhost();
    this.ghostKey = key;
    const g = cloneModel(this.models.get(def));
    g.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.material = ghostMats[level];
        mesh.castShadow = false;
      }
    });
    if (slot.kind === 'case') {
      g.position.set(0, (def.size[1] - MACHINE.empty.h) / 2, 0);
    } else {
      const pose = partPose(slot, def);
      g.position.copy(pose.pos);
      g.quaternion.copy(pose.quat);
    }
    this.ghost = g;
    this.group.add(g);
  }

  hideGhost(): void {
    if (this.ghost) this.group.remove(this.ghost);
    this.ghost = null;
    this.ghostKey = '';
  }

  /** Debug LEDs, Q-code display and fan rotors follow the boot result. */
  setPower(res: BootResult | null, on: boolean): void {
    this.power = { res, on };
    this.applyPower();
  }

  private collectPower(): void {
    for (const root of this.partRoots.values()) {
      root.traverse((o) => {
        if (o.name === 'rotor') this.rotors.push(o);
        if (o.name.startsWith('led-')) this.leds.set(o.name.slice(4), o as THREE.Mesh);
        if (o.name === 'qcode') {
          this.qMat = (o as THREE.Mesh).material as THREE.MeshStandardMaterial;
          this.qMat.map = this.qTex;
          this.qMat.emissiveMap = this.qTex;
          this.qMat.emissive.setHex(0xff3a2a);
          this.qMat.color.setHex(0xffffff);
        }
      });
    }
    this.applyPower();
  }

  private applyPower(): void {
    const { res, on } = this.power;
    const light = (name: string, color: number, v: boolean): void => {
      const m = this.leds.get(name)?.material as THREE.MeshStandardMaterial | undefined;
      if (!m) return;
      m.emissive.setHex(v ? color : 0);
      m.emissiveIntensity = 2;
      m.color.setHex(v ? color : 0x2a2a2a);
    };
    light('cpu', 0xff2a2a, !!res && on && res.leds.cpu);
    light('dram', 0xffb000, !!res && on && res.leds.dram);
    light('vga', 0xffffff, !!res && on && res.leds.vga);
    light('boot', 0xffa040, !!res && on && res.leds.boot);
    light('standby', 0x30ff60, !!res && res.standby);
    const g = this.qCanvas.getContext('2d')!;
    g.fillStyle = '#100404';
    g.fillRect(0, 0, 64, 32);
    g.fillStyle = '#ff3a2a';
    g.font = 'bold 24px monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(on && res ? res.qcode : '--', 32, 17);
    this.qTex.needsUpdate = true;
  }

  tick(dt: number): void {
    if (!this.spin) return;
    for (const r of this.rotors) r.rotation.z += dt * 18;
  }
}
