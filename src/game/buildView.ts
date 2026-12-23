import * as THREE from 'three';
import { getPart } from '../data/parts';
import { fastenersFor, standoffCovered, slotsFor, type Parts } from '../sim/machine/layout';
import { ScrewHints } from './screwHints';
import type { FastenerDef, MachineState, SlotDef, HotbarTool } from '../sim/machine/types';
import type { Category, PartDef } from '../sim/parts/types';
import { MACHINE } from '../sim/world/bench';
import type { BenchMachine } from './benchMachine';
import { cloneModel, disposeClone, fanBlurMat } from './models/kit';
import { atlas } from './models/atlas';
import { fastenerGeometry, holeGeometry } from './models/fasteners';
import type { PartModels } from './models';
import { partPose } from './partPose';
import { CableView } from './cableView';
import type { BootResult } from '../sim/boot/boot';
import type { FanMode } from '../sim/diag/senses';
import { FaultFx } from './faultFx';

export type Hit =
  | { kind: 'fastener'; id: string; dist: number }
  | { kind: 'port'; id: string; dist: number }
  | { kind: 'slot'; id: string; dist: number }
  | { kind: 'part'; id: string; dist: number }
  /** id: the case itself or one of its attached side panels */
  | { kind: 'shell'; id: 'shell' | 'left' | 'back'; dist: number };

const AXIS_Y = new THREE.Vector3(0, 1, 0);
const proxyGeo = new THREE.SphereGeometry(0.011, 6, 4);
interface Visual { mesh: THREE.Mesh; q: THREE.Quaternion; ax: THREE.Vector3; base: THREE.Vector3; tight: boolean; type: string }
const spinQ = new THREE.Quaternion();
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
/** Height of the seat plane over the fastener position: standoffs stand on the tray, 7.6 mm below the board surface. */
const seat = (type: string): number => (type === 'standoff' ? -0.0076 : 0);
const ghostMats = { ok: new THREE.MeshBasicMaterial({ color: 0x4cff7a, transparent: true, opacity: 0.38, depthWrite: false }), issue: new THREE.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.4, depthWrite: false }), blocked: new THREE.MeshBasicMaterial({ color: 0xff5a4c, transparent: true, opacity: 0.4, depthWrite: false }) };

interface Fan { slot: string; rotor: THREE.Object3D; disc: THREE.Object3D | null }

const AXIS_Z = new THREE.Vector3(0, 0, 1);
/** A part that is not pushed in all the way: one end sticks out of its slot, clearly crooked. */
function slipOut(root: THREE.Object3D, kind: SlotDef['kind']): void {
  root.position.x -= kind === 'dimm' ? 0.006 : 0.012;
  if (kind === 'dimm') root.rotateOnWorldAxis(AXIS_Z, 0.085);
  else if (kind === 'pcie') root.rotateOnWorldAxis(AXIS_Y, -0.09);
}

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
  /** Screws on the outer metal (side panel, PSU, card bracket, rear and top fans): reachable with the side panel on. */
  private outsideProxies: THREE.Object3D[] = [];
  private hints = new ScrewHints();
  private raycaster = new THREE.Raycaster();
  private fastenerPos = new Map<string, FastenerDef>();
  private visuals = new Map<string, Visual>();
  private tempScrew = new THREE.Mesh(fastenerGeometry('mobo'), atlas().material);
  private progressId: string | null = null;
  private tmpV = new THREE.Vector3();
  private tmpA = new THREE.Vector3();
  readonly cables = new CableView();
  private leds = new Map<string, THREE.Mesh>();
  private qMat: THREE.MeshStandardMaterial | null = null;
  private qCanvas = document.createElement('canvas');
  private qTex = new THREE.CanvasTexture(this.qCanvas);
  private power: { res: BootResult | null; on: boolean } = { res: null, on: false };
  /** How the fans of a part move (null = the PC is off). Set every frame by the rig. */
  fanMode: ((slot: string) => FanMode) | null = null;
  readonly fx = new FaultFx();
  private fans: Fan[] = [];
  private speeds = new Map<string, number>();
  private pops = new Map<string, number>();
  private time = 0;
  private ring = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0012, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffb347, depthTest: false }));

  constructor(private models: PartModels, private machine: BenchMachine) {
    this.group.add(this.content);
    this.group.add(this.cables.group);
    this.qCanvas.width = 64;
    this.qCanvas.height = 32;
    this.ring.visible = false;
    this.ring.renderOrder = 20;
    this.group.add(this.ring, this.hints.group, this.fx.group);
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
        if ((m.quality[s.id] ?? 1) < 0.5) slipOut(root, s.kind);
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
        p.userData['accepts'] = s.accepts;
        this.content.add(p);
        this.slotProxies.push(p);
      }
    }
    this.cables.rebuild(m, parts, heldCable, true);
    this.fx.rebuild(m, parts, this.partRoots);
    this.collectPower();
    for (const f of fastenersFor(m, parts)) {
      if (f.requires && !m.mounts[f.requires]) continue;
      if (f.type === 'standoff' && standoffCovered(m, parts, f.id)) continue; // it would steal every click on the board screw above it
      const tight = !!m.tight[f.id];
      const alwaysMarked = f.requires !== null;
      if (!tight && !alwaysMarked && tool !== f.tool) continue;
      this.fastenerPos.set(f.id, f);
      const ax = new THREE.Vector3(...f.axis);
      const q = new THREE.Quaternion().setFromUnitVectors(AXIS_Y, ax);
      const pos = new THREE.Vector3(...f.pos);
      const visual = new THREE.Mesh(tight ? fastenerGeometry(f.type) : holeGeometry(), atlas().material);
      visual.position.copy(pos).addScaledVector(ax, seat(f.type));
      visual.castShadow = tight;
      visual.quaternion.copy(q);
      this.content.add(visual);
      this.visuals.set(f.id, { mesh: visual, q, ax, base: visual.position.clone(), tight, type: f.type });
      const proxy = new THREE.Mesh(proxyGeo, proxyMat);
      proxy.position.copy(pos).addScaledVector(ax, 0.004);
      proxy.userData['fastenerId'] = f.id;
      this.content.add(proxy);
      this.fastenerProxies.push(proxy);
      if (f.type === 'thumb' || f.axis[1] > 0 || (f.axis[2] < 0 && f.pos[2] <= -this.machine.dims.d / 2)) this.outsideProxies.push(proxy);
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
    this.outsideProxies = [];
    this.fastenerPos.clear();
    this.visuals.clear();
    this.progressId = null;
    this.fans = [];
    this.leds.clear();
  }

  /**
   * Nearest thing under the ray. Fasteners win when they are about as close as anything else.
   * Empty slots are invisible boxes: they never hide a part from an empty hand, and with a part in the hand only slots that take it count, before anything else.
   */
  pick(ray: THREE.Ray, allClosed: boolean, held: Category | null = null): Hit | null {
    this.raycaster.ray.copy(ray);
    this.raycaster.far = 14;
    this.group.updateWorldMatrix(true, true);
    const wall = this.raycaster.intersectObjects(this.machine.shellMeshes, false)[0];
    const side = wall ? this.machine.panelOf(wall.object) : null;
    // An attached panel only hides what lies behind it. (Seen through the tray's openings, the far panel is behind everything.)
    const panelClosed = allClosed;
    const reach = side ? wall!.distance + 0.004 : Infinity;
    // Fasteners are tiny: snap to the one closest to the aim line (generous, angle-based) instead of needing a pixel-perfect hit
    const snap = this.nearestFastener(ray, panelClosed ? this.outsideProxies : this.fastenerProxies, reach);
    const cab = panelClosed ? undefined : this.nearestPort(ray, reach);
    let fast: { object: THREE.Object3D; distance: number } | undefined = snap ? { object: snap.obj, distance: snap.dist } : undefined;
    if (cab && (!fast || cab.distance < fast.distance - 0.02)) fast = cab;
    const first = (list: THREE.Object3D[]): THREE.Intersection | undefined => (panelClosed ? undefined : this.raycaster.intersectObjects(list, false)[0]);
    const slot = first(held ? this.slotProxies.filter((p) => (p.userData['accepts'] as Category[]).includes(held)) : this.slotProxies);
    const part = first(this.partMeshes);
    const inner = held ? slot ?? part : part ?? slot;
    const o = inner && (!wall || inner.distance < wall.distance) ? inner : wall;
    if (fast && (!o || fast.distance <= o.distance + 0.07)) {
      const pid = fast.object.userData['portId'] as string | undefined;
      return pid ? { kind: 'port', id: pid, dist: fast.distance } : { kind: 'fastener', id: fast.object.userData['fastenerId'] as string, dist: fast.distance };
    }
    if (!o) return null;
    const slotId = o.object.userData['slotId'] as string | undefined;
    if (slotId) return { kind: this.partRoots.has(slotId) ? 'part' : 'slot', id: slotId, dist: o.distance };
    return { kind: 'shell', id: side ?? 'shell', dist: o.distance };
  }

  /** Cable ends can sit close together: of all that are hit, take the one the ray passes closest to. */
  private nearestPort(ray: THREE.Ray, reach: number): THREE.Intersection | undefined {
    let best: THREE.Intersection | undefined;
    let bd = Infinity;
    for (const h of this.raycaster.intersectObjects(this.cables.proxies, false)) {
      if (h.distance > reach) continue;
      const d = ray.distanceToPoint(h.object.getWorldPosition(this.tmpV));
      if (d < bd && (!best || h.distance < best.distance + 0.05)) {
        bd = d;
        best = h;
      }
    }
    return best;
  }

  private nearestFastener(ray: THREE.Ray, list: THREE.Object3D[], reach: number): { obj: THREE.Object3D; dist: number } | null {
    let best: { obj: THREE.Object3D; dist: number } | null = null;
    let bd = Infinity;
    for (const p of list) {
      p.getWorldPosition(this.tmpV);
      const t = this.tmpV.clone().sub(ray.origin).dot(ray.direction);
      if (t <= 0 || (t > reach && !this.outsideProxies.includes(p))) continue;
      // a screw head that points away from the camera sits on the far side of the metal: never snap to it
      const f = this.fastenerPos.get(p.userData['fastenerId'] as string);
      if (f && this.tmpA.set(...f.axis).transformDirection(this.group.matrixWorld).dot(ray.direction) > 0.1) continue;
      const d = ray.distanceToPoint(this.tmpV);
      if (d < Math.max(0.014, t * 0.024) && d < bd) {
        bd = d;
        best = { obj: p, dist: t };
      }
    }
    return best;
  }

  /** Visual unscrewing / screwing: the screw spins and lifts out (or sinks in) while the button is held. `p` runs 0..1. */
  setProgress(id: string | null, p: number): void {
    if (this.progressId && this.progressId !== id) this.restoreVisual(this.progressId);
    this.progressId = id;
    if (!id) {
      this.tempScrew.visible = false;
      return;
    }
    const v = this.visuals.get(id);
    const f = this.fastenerPos.get(id);
    if (!v || !f) return;
    const angle = p * Math.PI * 7;
    spinQ.setFromAxisAngle(AXIS_Y, v.tight ? angle : -angle);
    if (v.tight) {
      v.mesh.quaternion.copy(v.q).multiply(spinQ);
      v.mesh.position.copy(v.base).addScaledVector(v.ax, Math.max(0, p - 0.35) * 0.02);
      return;
    }
    if (!this.tempScrew.parent) this.content.add(this.tempScrew);
    this.tempScrew.geometry = fastenerGeometry(v.type);
    this.tempScrew.visible = true;
    this.tempScrew.quaternion.copy(v.q).multiply(spinQ);
    this.tempScrew.position.set(...f.pos).addScaledVector(v.ax, seat(v.type) + (1 - Math.min(1, p * 1.2)) * 0.018);
  }

  private restoreVisual(id: string): void {
    const v = this.visuals.get(id);
    if (!v) return;
    v.mesh.quaternion.copy(v.q);
    v.mesh.position.copy(v.base);
  }

  /** Point out these screws with a faint glow (empty = let it fade). */
  hintScrews(ids: readonly string[]): void {
    if (ids.length) this.hints.show(ids);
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
    for (const [slot, root] of this.partRoots) {
      root.traverse((o) => {
        if (o.name === 'rotor') this.fans.push({ slot, rotor: o, disc: o.parent?.children.find((c) => (c as THREE.Mesh).material === fanBlurMat) ?? null });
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

  /** Let the part in this slot slide into its place (after swapping it for a test part). */
  pop(slot: string): void {
    this.pops.set(slot, 1);
  }

  private tickPops(dt: number): void {
    for (const [slot, k] of this.pops) {
      const root = this.partRoots.get(slot);
      const next = Math.max(0, k - dt / 0.45);
      if (root) root.position.x -= (next ** 2 - (this.popped.get(slot) ?? 0)) * 0.13;
      this.popped.set(slot, next ** 2);
      if (next > 0) this.pops.set(slot, next);
      else {
        this.pops.delete(slot);
        this.popped.delete(slot);
      }
    }
  }
  private popped = new Map<string, number>();

  /** Every part has its own fan speed. Blades slow to a visible crawl under a blur disc, like a real fan seen at 60 fps. */
  private tickFans(dt: number): void {
    this.time += dt;
    let top = 0;
    for (const f of this.fans) {
      const mode = this.fanMode?.(f.slot) ?? 'still';
      const key = f.slot;
      const on = mode === 'spin' || mode === 'wobble';
      if (this.fans.find((x) => x.slot === key) === f) {
        const w = this.speeds.get(key) ?? 0;
        this.speeds.set(key, w + ((on ? 28 : 0) - w) * (1 - Math.exp(-(on ? 1.5 : 0.7) * dt)));
      }
      const w = this.speeds.get(key) ?? 0;
      top = Math.max(top, w);
      if (f.disc) f.disc.visible = w > 8 && mode !== 'wobble';
      const axis = (f.rotor.userData['spinAxis'] as 'y' | 'z' | undefined) ?? 'z';
      if (mode === 'twitch') f.rotor.rotation[axis] += Math.sin(this.time * 31) * Math.max(0, Math.sin(this.time * 6)) * 5 * dt;
      else if (w > 0.05) f.rotor.rotation[axis] += Math.min(w, 9) * dt;
      f.rotor.rotation.x = mode === 'wobble' ? Math.sin(this.time * 38) * 0.07 : 0;
    }
    fanBlurMat.opacity = Math.min(0.8, Math.max(0, (top - 8) / 14));
  }

  tick(dt: number): void {
    this.cables.tick(dt, !this.machine.panelClosed, this.machine.state.laid);
    this.hints.update(dt, (id) => (this.visuals.get(id)?.tight ? this.fastenerPos.get(id) : undefined));
    this.fx.tick(dt);
    this.fx.setLight(this.power.on ? this.power.res : null, !this.machine.panelClosed);
    this.tickPops(dt);
    this.tickFans(dt);
  }
}
