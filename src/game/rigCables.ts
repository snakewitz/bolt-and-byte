import * as THREE from 'three';
import type { SaveGame } from '../sim/core/save';
import { CABLE_LABEL, CABLE_LENGTH, connect, fits, getPort, partnerRole, wireAt, withinReach, type CableKind, type PortRole } from '../sim/rig/wiring';
import type { AudioManager } from './audio';
import type { CarryController } from './carry';
import type { InteractionSystem, Mode } from './interaction';
import { PLUG_EXIT, plugParts } from './models/plugs';
import { socketModel, type PlugType, type SocketType } from './models/ports';

const MODES: Mode[] = ['fps', 'bench'];
export const CABLE_COLOR: Record<CableKind, number> = { power: 0x1b1b1f, hdmi: 0x32353e, lan: 0x2f6fb5 };
const CABLE_RADIUS: Record<CableKind, number> = { power: 0.0058, hdmi: 0.0038, lan: 0.0032 };
const SOCKET_OF: Record<PortRole, SocketType> = { outlet: 'schuko', 'pc-ac': 'c14', 'pc-hdmi': 'hdmi', 'mon-hdmi': 'hdmi', 'pc-lan': 'rj45', 'wall-lan': 'rj45' };
const PLUG_OF: Record<PortRole, PlugType> = { outlet: 'mains', 'pc-ac': 'c13', 'pc-hdmi': 'hdmi', 'mon-hdmi': 'hdmi', 'pc-lan': 'rj45', 'wall-lan': 'rj45' };
export const PLUG_GAP = 0.002;
/** How far the free end may be carried before the cable slips out of its port. */
const HAND_REACH = 3.6;
const WALL_Z = -3.42;
const Z = new THREE.Vector3(0, 0, 1);

export interface RigCableDeps {
  state: SaveGame;
  root: THREE.Object3D;
  interaction: InteractionSystem;
  carry: CarryController;
  audio: AudioManager;
  camera: THREE.Camera;
  toast: (t: string) => void;
  /** The player is holding a cable inside the PC right now. */
  innerCable: () => boolean;
  /** Recompute what the PC sees. */
  changed: () => void;
  benchY: number;
}

/**
 * Cables outside the PC (power, HDMI, LAN). Click a port: one end plugs in there and the other end hangs on the hand;
 * click a matching port: connected. Works from either side.
 */
export class RigCables {
  readonly ports = new Map<string, THREE.Object3D>();
  /** Port that holds the plugged end of the cable in the player's hand. */
  private pending: string | null = null;
  private glows = new Map<string, THREE.Mesh>();
  private glowMat = new THREE.MeshBasicMaterial({ color: 0x2dff7a, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  /** Drawn on top of everything, so a socket behind the PC can be found too. */
  private ring = new THREE.TorusGeometry(0.62, 0.09, 8, 32);
  private wireMeshes = new Map<string, { mesh: THREE.Mesh; key: string }>();
  private plugs = new Map<string, THREE.Mesh>();
  private tube: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private handPlug: THREE.Mesh | null = null;
  private handType: PlugType | null = null;
  private handPos = new THREE.Vector3();
  private handQ = new THREE.Quaternion();
  private q = new THREE.Quaternion();
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();
  private na = new THREE.Vector3();
  private nb = new THREE.Vector3();
  private ea = new THREE.Vector3();
  private eb = new THREE.Vector3();

  constructor(private d: RigCableDeps) {
    this.tube = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.7 }));
    this.tube.frustumCulled = false;
    this.tube.visible = false;
    d.root.add(this.tube);
  }

  get holding(): CableKind | null {
    return this.pending ? getPort(this.pending)!.kind : null;
  }

  // ---------- ports ----------
  addPort(id: string, parent: THREE.Object3D, x: number, y: number, z: number, axis: 'z' | '-z' | 'x', size: number, socket: THREE.Object3D | null, hit: THREE.Object3D): void {
    const def = getPort(id)!;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (axis === 'x') g.rotation.y = Math.PI / 2;
    else if (axis === '-z') g.rotation.y = Math.PI;
    const glow = new THREE.Mesh(this.ring, this.glowMat);
    glow.scale.setScalar(size);
    glow.position.z = 0.012;
    glow.renderOrder = 10;
    glow.visible = false;
    glow.raycast = () => undefined;
    g.add(socket ?? socketModel(SOCKET_OF[def.role]), hit, glow);
    parent.add(g);
    this.ports.set(id, g);
    this.glows.set(id, glow);
    const free = (): boolean => !this.d.carry.heldState;
    const wired = (): boolean => !!wireAt(this.d.state.wires, id);
    const run = (): void => this.click(id);
    // at the bench E turns the PC, so cables are a mouse job there
    this.d.interaction.register({
      id: `port:${id}`,
      name: def.label,
      object: g,
      range: 3,
      modes: MODES,
      actions: (['bench', 'fps'] as const).flatMap((mode) => {
        const key = mode === 'bench' ? 'LMB' : 'E';
        return [
          { key, label: `Plug in ${CABLE_LABEL[def.kind].toLowerCase()}`, modes: [mode], run, enabled: () => free() && !this.pending && !wired() },
          { key, label: 'Connect', modes: [mode], run, enabled: () => free() && !!this.pending && this.pending !== id && !wired() && fits(this.pending, id) },
          { key, label: 'Does not fit here', modes: [mode], run, enabled: () => free() && !!this.pending && this.pending !== id && (wired() || !fits(this.pending, id)) },
          { key, label: 'Pull the cable out', modes: [mode], run, enabled: () => free() && (this.pending === id || (!this.pending && wired())) },
        ];
      }),
    });
  }

  removePort(id: string): void {
    const g = this.ports.get(id);
    if (!g) return;
    this.d.interaction.unregister(`port:${id}`);
    g.parent?.remove(g);
    this.ports.delete(id);
    this.glows.delete(id);
  }

  /** The PC's ports are about to be rebuilt: forget the plugs that sat in them. */
  forgetPlugs(): void {
    for (const k of [...this.plugs.keys()]) this.dropPlug(k);
  }

  private click(id: string): void {
    const { state, toast, audio } = this.d;
    const port = getPort(id);
    if (!port) return;
    if (this.d.innerCable()) return this.fail('You are already holding a cable (G puts it away)');
    const wire = wireAt(state.wires, id);
    if (this.pending === null) {
      if (wire) {
        // the clicked end comes loose, the other end stays where it is
        state.wires = state.wires.filter((x) => x !== wire);
        this.hold(wire.a === id ? wire.b : wire.a, id);
        toast(`${CABLE_LABEL[wire.kind]} unplugged: click another port, or G to put it away`);
        this.d.changed();
      } else {
        this.hold(id, id);
        toast(`${CABLE_LABEL[port.kind]} plugged in. Now click the glowing port for the other end.`);
      }
      audio.clack(0.25);
      return;
    }
    if (this.pending === id) {
      this.drop();
      return;
    }
    const kind = getPort(this.pending)!.kind;
    this.worldPos(this.pending, this.a);
    this.worldPos(id, this.b);
    const r = connect(state.wires, `w${state.nextId++}`, kind, this.pending, id);
    if (!r.ok) return this.fail(r.reason);
    if (!withinReach(kind, this.a.distanceTo(this.b))) return this.fail(`That ${CABLE_LABEL[kind].toLowerCase()} is too short (${CABLE_LENGTH[kind]} m): move the parts closer together`);
    state.wires.push(r.wire);
    this.pending = null;
    audio.seat();
    toast(`${CABLE_LABEL[kind]} connected`);
    this.d.changed();
  }

  private fail(t: string): void {
    this.d.audio.error();
    this.d.toast(t);
  }

  /** Start holding a cable whose other end sits in `anchor`; the free end starts at port `from`. */
  private hold(anchor: string, from: string): void {
    this.pending = anchor;
    if (!this.frame(from, this.handPos, this.na)) return;
    this.handQ.copy(this.q);
    this.handPos.addScaledVector(this.na, 0.04);
  }

  /** Put the cable in the hand away. */
  drop(): boolean {
    if (!this.pending) return false;
    this.pending = null;
    this.d.audio.clack(0.15);
    return true;
  }

  // ---------- drawing ----------
  update(dt: number): void {
    if (this.pending && (this.d.carry.heldState || !this.ports.has(this.pending))) this.pending = null;
    this.glowMat.opacity = 0.7 + 0.3 * Math.sin(performance.now() / 160);
    for (const [id, m] of this.glows) m.visible = !!this.pending && fits(this.pending, id) && !wireAt(this.d.state.wires, id);
    this.drawHeld(dt);
    this.drawWires();
  }

  private worldPos(id: string, out: THREE.Vector3): void {
    this.ports.get(id)?.getWorldPosition(out);
  }

  /** World position of a port's opening and the direction a plugged cable leaves in (rotation in `this.q`). */
  private frame(id: string, pos: THREE.Vector3, n: THREE.Vector3): boolean {
    const g = this.ports.get(id);
    if (!g) return false;
    g.getWorldPosition(pos);
    g.getWorldQuaternion(this.q);
    n.copy(Z).applyQuaternion(this.q);
    return true;
  }

  /** Shows a plug in a port; returns how far in front of the port the cable starts. */
  private portPlug(key: string, portId: string, kind: CableKind): number {
    const g = this.ports.get(portId)!;
    const type = PLUG_OF[getPort(portId)!.role];
    const cur = this.plugs.get(key);
    if (!cur || cur.parent !== g) {
      this.dropPlug(key);
      const plug = plugParts(type, CABLE_COLOR[kind]).build();
      plug.position.z = PLUG_GAP;
      plug.raycast = () => undefined; // the port behind it takes the click
      g.add(plug);
      this.plugs.set(key, plug);
    }
    return PLUG_EXIT[type] + PLUG_GAP;
  }

  private dropPlug(key: string): void {
    const p = this.plugs.get(key);
    p?.parent?.remove(p);
    p?.geometry.dispose();
    this.plugs.delete(key);
  }

  /** A hanging cable between two plug exits; `slack` in meters of extra length makes it sag. */
  private curve(a: THREE.Vector3, na: THREE.Vector3, b: THREE.Vector3, nb: THREE.Vector3, slack: number): THREE.CatmullRomCurve3 {
    const pa = a.clone().addScaledVector(na, 0.07);
    const pb = b.clone().addScaledVector(nb, 0.07);
    const sag = Math.min(0.35, 0.03 + slack * 0.25);
    const at = (t: number): THREE.Vector3 => {
      const p = pa.clone().lerp(pb, t);
      p.y = Math.max(Math.min(this.d.benchY + 0.012, p.y), p.y - sag * Math.sin(Math.PI * t));
      return p;
    };
    return new THREE.CatmullRomCurve3([a.clone(), pa, at(0.25), at(0.5), at(0.75), pb, b.clone()]);
  }

  /** Where the hand is: just in front of a port that fits, otherwise under the cursor / in front of the player. */
  private aimHand(bench: boolean, anchorDist: number): void {
    const cur = this.d.interaction.current?.id ?? '';
    const over = cur.startsWith('port:') ? cur.slice(5) : '';
    if (over && fits(this.pending!, over) && !wireAt(this.d.state.wires, over) && this.frame(over, this.b, this.nb)) {
      this.b.addScaledVector(this.nb, 0.03);
      return;
    }
    const ray = this.d.interaction.ray;
    ray.at(bench ? Math.min(1.6, Math.max(0.3, anchorDist - 0.08)) : 0.6, this.b);
    if (!bench) this.b.y -= 0.1;
    else {
      // never below the table top or inside the wall
      const floor = this.d.benchY + 0.03;
      if (this.b.y < floor && ray.direction.y < 0 && ray.origin.y > floor) ray.at((floor - ray.origin.y) / ray.direction.y, this.b);
      if (this.b.z < WALL_Z) this.b.z = WALL_Z;
    }
    this.q.setFromUnitVectors(Z, this.nb.copy(ray.direction).negate());
  }

  private drawHeld(dt: number): void {
    const id = this.pending;
    const g = id ? this.ports.get(id) : undefined;
    this.tube.visible = !!g;
    if (this.handPlug) this.handPlug.visible = !!g;
    if (!id || !g) {
      if (this.plugs.has('pending')) this.dropPlug('pending');
      return;
    }
    const def = getPort(id)!;
    const type = PLUG_OF[partnerRole(def.role)];
    if (!this.handPlug || this.handType !== type) {
      if (this.handPlug) {
        this.d.root.remove(this.handPlug);
        this.handPlug.geometry.dispose();
      }
      this.handPlug = plugParts(type, CABLE_COLOR[def.kind]).build();
      this.handPlug.raycast = () => undefined;
      this.handType = type;
      this.d.root.add(this.handPlug);
    }
    const bench = !this.d.interaction.firstPerson;
    this.worldPos(id, this.a);
    this.aimHand(bench, this.a.distanceTo(this.d.camera.position));
    const k = 1 - Math.exp(-18 * dt);
    this.handPos.lerp(this.b, k);
    this.handQ.slerp(this.q, k);
    this.handPlug.position.copy(this.handPos);
    this.handPlug.quaternion.copy(this.handQ);
    this.frame(id, this.a, this.na);
    const len = this.a.distanceTo(this.handPos);
    if (len > HAND_REACH) {
      this.drop();
      this.d.toast('The cable slipped out: that was too far');
      return;
    }
    this.ea.copy(this.a).addScaledVector(this.na, this.portPlug('pending', id, def.kind));
    this.nb.copy(Z).applyQuaternion(this.handQ);
    this.eb.copy(this.handPos).addScaledVector(this.nb, PLUG_EXIT[type]);
    this.tube.geometry.dispose();
    this.tube.geometry = new THREE.TubeGeometry(this.curve(this.ea, this.na, this.eb, this.nb, Math.max(0, CABLE_LENGTH[def.kind] - len) * 0.6), 40, CABLE_RADIUS[def.kind], 8, false);
    this.tube.material.color.setHex(CABLE_COLOR[def.kind]);
  }

  private drawWires(): void {
    const { state } = this.d;
    const alive = new Set<string>();
    const stretched: string[] = [];
    for (const w of state.wires) {
      if (!this.frame(w.a, this.a, this.na) || !this.frame(w.b, this.b, this.nb)) continue;
      const dist = this.a.distanceTo(this.b);
      if (!withinReach(w.kind, dist)) {
        stretched.push(w.id);
        continue;
      }
      alive.add(w.id);
      this.ea.copy(this.a).addScaledVector(this.na, this.portPlug(`${w.id}:a`, w.a, w.kind));
      this.eb.copy(this.b).addScaledVector(this.nb, this.portPlug(`${w.id}:b`, w.b, w.kind));
      const key = [this.ea, this.eb].map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)},${p.z.toFixed(3)}`).join('|');
      const cur = this.wireMeshes.get(w.id);
      if (cur && cur.key === key) continue;
      const geo = new THREE.TubeGeometry(this.curve(this.ea, this.na, this.eb, this.nb, Math.max(0, CABLE_LENGTH[w.kind] - dist)), 64, CABLE_RADIUS[w.kind], 8, false);
      if (cur) {
        cur.mesh.geometry.dispose();
        cur.mesh.geometry = geo;
        cur.key = key;
      } else {
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: CABLE_COLOR[w.kind], roughness: 0.7 }));
        mesh.castShadow = true;
        this.d.root.add(mesh);
        this.wireMeshes.set(w.id, { mesh, key });
      }
    }
    if (stretched.length) {
      state.wires = state.wires.filter((x) => !stretched.includes(x.id));
      this.d.toast('A cable was pulled tight and came out of its port');
      this.d.audio.clack(0.2);
      this.d.changed();
    }
    for (const [id, e] of [...this.wireMeshes]) {
      if (alive.has(id)) continue;
      this.d.root.remove(e.mesh);
      e.mesh.geometry.dispose();
      (e.mesh.material as THREE.Material).dispose();
      this.wireMeshes.delete(id);
      this.dropPlug(`${id}:a`);
      this.dropPlug(`${id}:b`);
    }
  }
}
