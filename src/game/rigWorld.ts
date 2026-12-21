import * as THREE from 'three';
import { ALL_ITEM_KINDS } from '../data/items';
import { boardToCase, caseOf, slotsFor } from '../sim/machine/layout';
import { buildCaseDetail, disposeDetail } from './models/caseDetail';
import { makeBlurMat } from './models/kit';
import { plugModel, socketModel, usbStick, type PlugType, type SocketType } from './models/ports';
import type { SaveGame } from '../sim/core/save';
import { CABLE_LABEL, CABLE_LENGTH, connect, getPort, strandedWires, wireAt, withinReach, type CableKind, type PortDef, type StickKind } from '../sim/rig/wiring';
import type { AudioManager } from './audio';
import type { BenchMachine } from './benchMachine';
import type { CarryController } from './carry';
import type { InteractionSystem, Mode } from './interaction';
import type { ItemsView } from './itemsView';
import { drawFrame, monitorFrame } from './monitorScreen';
import type { RigController } from './rigController';

const MODES: Mode[] = ['fps', 'bench'];
const CABLE_COLOR: Record<CableKind, number> = { power: 0x1b1b1f, hdmi: 0x32353e, lan: 0x2f6fb5 };
const CABLE_RADIUS: Record<CableKind, number> = { power: 0.0058, hdmi: 0.0038, lan: 0.0032 };
const SOCKET_OF: Record<string, SocketType> = { outlet: 'schuko', 'pc-ac': 'c14', 'pc-hdmi': 'hdmi', 'mon-hdmi': 'hdmi', 'pc-lan': 'rj45', 'wall-lan': 'rj45' };
const PLUG_OF: Record<string, PlugType> = { outlet: 'mains', 'pc-ac': 'c13', 'pc-hdmi': 'hdmi', 'mon-hdmi': 'hdmi', 'pc-lan': 'rj45', 'wall-lan': 'rj45' };
const plugAndSocketGap = 0.002;
const STICKS: { kind: StickKind; label: string }[] = [
  { kind: 'os', label: 'Bolt OS installer' },
  { kind: 'drivers', label: 'Driver pack' },
  { kind: 'memtest', label: 'Memory test' },
];
const CABLE_KINDS: CableKind[] = ['power', 'hdmi', 'lan'];
const BIN_BAND: Record<CableKind, number> = { power: 0xd9822b, hdmi: 0x4b5560, lan: 0x2f6fb5 };
const COIL_GEO = new THREE.TorusGeometry(0.06, 0.009, 8, 24);
const BENCH_Y = 0.93;

export interface RigWorldDeps {
  state: SaveGame;
  interaction: InteractionSystem;
  carry: CarryController;
  items: ItemsView;
  machine: BenchMachine;
  rig: RigController;
  audio: AudioManager;
  toast: (t: string) => void;
  camera: THREE.Camera;
  openMonitor: () => void;
}

interface PortObj {
  id: string;
  obj: THREE.Object3D;
}

function label(text: string, w: number, h: number, color = '#ffffff', bg = '#1b1d22'): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = Math.round((256 * h) / w);
  const g = c.getContext('2d')!;
  g.fillStyle = bg;
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = color;
  g.font = `bold ${Math.round(c.height * 0.5)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, c.width / 2, c.height / 2 + 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t }));
}

/** Everything physical around the PC: monitor, keyboard, mouse, power strip, cable cabinet, USB drawer, cables, ports on the case. */
export class RigWorld {
  readonly root = new THREE.Group();
  private box = new THREE.BoxGeometry(1, 1, 1);
  private mats = new Map<number, THREE.MeshStandardMaterial>();
  private ports = new Map<string, PortObj>();
  private pcGroup = new THREE.Group();
  private pcSig = '';
  private pcCase: string | null = null;
  private wireMeshes = new Map<string, { mesh: THREE.Mesh; key: string }>();
  private pending: string | null = null;
  private pendingTube: THREE.Mesh;
  private plugs = new Map<string, THREE.Group>();
  private rocker: THREE.Mesh | null = null;
  private rotors: THREE.Object3D[] = [];
  private fanSpeed = 0;
  private fanBlur = makeBlurMat();
  private stick: THREE.Object3D | null = null;
  private stickKind = 'none';
  private stickT = 1;
  private q = new THREE.Quaternion();
  private na = new THREE.Vector3();
  private nb = new THREE.Vector3();
  private ea = new THREE.Vector3();
  private eb = new THREE.Vector3();
  private screenCtx: CanvasRenderingContext2D;
  private screenTex: THREE.CanvasTexture;
  private screenKey = '';
  private led: THREE.Mesh;
  private osd: string | null = null;
  private osdUntil = 0;
  private drawer = new THREE.Group();
  private drawerOpen = false;
  private drawerT = 0;
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();

  constructor(private d: RigWorldDeps) {
    this.root.add(this.pcGroup);
    d.machine.tilt.add(this.pcGroup);
    this.pendingTube = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.7 }));
    this.pendingTube.frustumCulled = false;
    this.pendingTube.visible = false;
    this.root.add(this.pendingTube);
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 288;
    this.screenCtx = c.getContext('2d')!;
    this.screenTex = new THREE.CanvasTexture(c);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    this.led = new THREE.Mesh(this.box, new THREE.MeshBasicMaterial({ color: 0x222222 }));
    this.buildMonitor();
    this.buildDesk();
    this.buildStrip();
    this.buildCabinet();
    this.buildDrawer();
    this.buildDecor();
    d.machine.tilt.userData['rigWorld'] = true;
  }

  // ---------- small helpers ----------
  private mat(color: number, rough = 0.6, metal = 0.1): THREE.MeshStandardMaterial {
    const key = color * 1000 + Math.round(rough * 10) * 10 + Math.round(metal * 10);
    let m = this.mats.get(key);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
      this.mats.set(key, m);
    }
    return m;
  }

  private block(parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number, color: number, rough = 0.6, metal = 0.1): THREE.Mesh {
    const m = new THREE.Mesh(this.box, this.mat(color, rough, metal));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    m.castShadow = true;
    parent.add(m);
    return m;
  }

  /** An invisible, generously sized hit box so small things are easy to target. */
  private proxy(parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number): THREE.Mesh {
    const m = new THREE.Mesh(this.box, new THREE.MeshBasicMaterial({ visible: false }));
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }

  private held(): { id: string; kind: string } | null {
    const h = this.d.carry.heldState;
    return h ? { id: h.id, kind: h.kind } : null;
  }

  private heldCable(): CableKind | null {
    const h = this.held();
    return h && h.kind.startsWith('cable-') ? (h.kind.slice(6) as CableKind) : null;
  }

  private nextId(prefix: string): string {
    return `${prefix}${this.d.state.nextId++}`;
  }

  // ---------- ports and cables ----------
  private addPort(id: string, parent: THREE.Object3D, x: number, y: number, z: number, axis: 'z' | '-z' | 'x', sizeHint = 0.045): void {
    const def = getPort(id)!;
    const g = new THREE.Group();
    g.position.set(x, y, z);
    if (axis === 'x') g.rotation.y = Math.PI / 2;
    else if (axis === '-z') g.rotation.y = Math.PI;
    g.add(socketModel(SOCKET_OF[def.role]!));
    g.add(this.proxy(g, sizeHint, sizeHint * 0.8, 0.03, 0, 0, 0.012));
    parent.add(g);
    this.ports.set(id, { id, obj: g });
    this.d.interaction.register({
      id: `port:${id}`,
      name: def.label,
      object: g,
      range: 3,
      modes: MODES,
      actions: [
        { key: 'E', label: 'Plug in cable', modes: MODES, run: () => this.plugAt(id), enabled: () => !!this.heldCable() },
        { key: 'E', label: 'Unplug cable', modes: MODES, run: () => this.unplug(id), enabled: () => !this.d.carry.heldState && !!wireAt(this.d.state.wires, id) },
      ],
    });
  }

  private removePort(id: string): void {
    const p = this.ports.get(id);
    if (!p) return;
    this.d.interaction.unregister(`port:${id}`);
    p.obj.parent?.remove(p.obj);
    this.ports.delete(id);
  }

  private plugAt(id: string): void {
    const kind = this.heldCable();
    const h = this.held();
    const port = getPort(id);
    if (!kind || !h || !port) return;
    const { state, toast } = this.d;
    if (wireAt(state.wires, id)) {
      toast(`${port.label} is already in use`);
      return;
    }
    if (this.pending === null) {
      if (port.kind !== kind) {
        this.d.audio.error();
        toast(`A ${CABLE_LABEL[kind].toLowerCase()} does not fit: ${port.label}`);
        return;
      }
      this.pending = id;
      this.d.audio.clack(0.2);
      toast('One end is plugged in. Now plug the other end into the matching port (Q drops the cable).');
      return;
    }
    if (this.pending === id) {
      this.pending = null;
      toast('Cable end pulled out again');
      return;
    }
    if (this.portWorld(this.pending, this.a) && this.portWorld(id, this.b) && !withinReach(kind, this.a.distanceTo(this.b))) {
      this.d.audio.error();
      toast(`That ${CABLE_LABEL[kind].toLowerCase()} is too short (${CABLE_LENGTH[kind]} m): move the parts closer together`);
      return;
    }
    const r = connect(state.wires, this.nextId('w'), kind, this.pending, id);
    if (!r.ok) {
      this.d.audio.error();
      toast(r.reason);
      return;
    }
    state.wires.push(r.wire);
    this.pending = null;
    this.d.carry.removeItem(h.id);
    this.d.audio.clack(0.35);
    toast(`${CABLE_LABEL[kind]} connected`);
    this.wiringChanged();
  }

  private unplug(id: string): void {
    const { state } = this.d;
    const w = wireAt(state.wires, id);
    if (!w) return;
    state.wires = state.wires.filter((x) => x !== w);
    this.d.carry.addItem({ id: this.nextId('cb'), kind: `cable-${w.kind}`, x: 0, y: 1, z: 0, rotY: 0 }, true);
    this.d.audio.clack(0.25);
    this.d.toast(`${CABLE_LABEL[w.kind]} unplugged: you are holding it`);
    this.wiringChanged();
  }

  /** Recompute what the PC sees and refresh the world. */
  wiringChanged(): void {
    this.d.rig.syncWiring();
  }

  // ---------- monitor, desk items ----------
  private buildMonitor(): void {
    const g = new THREE.Group();
    g.position.set(1.85, BENCH_Y, -3.22);
    this.root.add(g);
    this.block(g, 0.2, 0.02, 0.15, 0, 0.01, 0, 0x1b1d22, 0.5, 0.3);
    this.block(g, 0.035, 0.13, 0.03, 0, 0.085, -0.02, 0x1b1d22, 0.5, 0.3);
    const panelY = 0.15 + 0.16;
    this.block(g, 0.54, 0.32, 0.03, 0, panelY, -0.02, 0x15171b, 0.4, 0.3);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false }));
    screen.position.set(0, panelY, -0.02 + 0.0155);
    g.add(screen);
    this.d.interaction.register({
      id: 'monitor-screen',
      name: 'Monitor',
      object: screen,
      range: 3.2,
      modes: MODES,
      actions: [{ key: 'E', label: 'Use the PC (full screen)', modes: MODES, run: () => this.useMonitor() }],
    });
    // bezel buttons + LED
    const btn = (x: number, id: string, name: string, run: () => void): void => {
      const m = this.block(g, 0.02, 0.012, 0.01, x, panelY - 0.17, 0, 0x3a3d45, 0.5, 0.4);
      m.add(this.proxy(m, 2.4, 3, 4, 0, 0, 0.3));
      this.d.interaction.register({ id, name, object: m, range: 3.2, modes: MODES, actions: [{ key: 'LMB', label: 'Click: press', modes: MODES, run }] });
    };
    btn(0.2, 'mon-power', 'Monitor power button', () => this.monitorPower());
    this.led.scale.set(0.008, 0.008, 0.004);
    this.led.position.set(0.23, panelY - 0.168, 0.0);
    g.add(this.led);
    // connection block on the right side of the stand (visible from the bench camera)
    this.block(g, 0.05, 0.045, 0.17, 0.125, 0.0225, 0, 0x1b1d22, 0.5, 0.3);
    const zs: [string, number, string][] = [['mon-hdmi', 0.0, 'HDMI']];
    for (const [id, z, text] of zs) {
      this.addPort(id, g, 0.15, 0.0225, z, 'x', 0.05);
      const l = label(text, 0.045, 0.014);
      l.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
      l.position.set(0.125, 0.0455, z);
      g.add(l);
    }
    // USB hub (keyboard and mouse are permanently attached) – decorative sockets
    for (const z of [-0.07, -0.05]) {
      const s = socketModel('usb');
      s.position.set(0.15, 0.0225, z);
      s.rotation.y = Math.PI / 2;
      g.add(s);
    }
    const ul = label('USB', 0.03, 0.014);
    ul.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    ul.position.set(0.125, 0.0455, -0.06);
    g.add(ul);
  }

  private useMonitor(): void {
    if (!this.d.state.rig.monitorPower) {
      this.d.toast('The monitor is off: press its power button');
      return;
    }
    this.d.openMonitor();
  }

  private monitorPower(): void {
    const m = this.d.state.monitor;
    m.on = !m.on;
    this.d.audio.monButton();
    this.showOsd(m.on ? 'Monitor on' : 'Monitor off');
    this.d.rig.syncWiring();
  }

  private showOsd(t: string): void {
    this.osd = t;
    this.osdUntil = performance.now() + 2500;
    this.screenKey = '';
  }

  private buildDesk(): void {
    const kb = new THREE.Group();
    kb.position.set(1.85, BENCH_Y, -2.84);
    this.root.add(kb);
    this.block(kb, 0.36, 0.018, 0.13, 0, 0.009, 0, 0x23262d, 0.6, 0.2);
    for (let r = 0; r < 4; r++) this.block(kb, 0.33, 0.004, 0.018, 0, 0.02, -0.04 + r * 0.027, 0x3a3e48, 0.5, 0.1);
    const kbSign = label('KEYBOARD', 0.07, 0.016);
    kbSign.rotation.x = -Math.PI / 2;
    kbSign.position.set(0.1, 0.0195, 0.052);
    kb.add(kbSign);
    const mouse = new THREE.Group();
    mouse.position.set(2.07, BENCH_Y, -2.84);
    this.root.add(mouse);
    this.block(mouse, 0.062, 0.028, 0.1, 0, 0.014, 0, 0x23262d, 0.5, 0.2);
  }

  private buildStrip(): void {
    const g = new THREE.Group();
    g.position.set(2.95, 1.12, -3.47);
    this.root.add(g);
    this.block(g, 0.42, 0.07, 0.04, 0, 0, 0, 0xe8e4da, 0.5, 0.1);
    for (let i = 0; i < 3; i++) this.addPort(`strip-${i}`, g, -0.13 + i * 0.13, 0, 0.022, 'z', 0.05);
    const tag = label('POWER STRIP', 0.16, 0.022);
    tag.position.set(0, 0.052, 0.0205);
    g.add(tag);
    const wall = new THREE.Group();
    wall.position.set(3.45, 1.12, -3.49);
    this.root.add(wall);
    this.block(wall, 0.1, 0.1, 0.02, 0, 0, 0, 0xe8e4da, 0.5, 0.1);
    this.addPort('wall-lan', wall, 0, 0, 0.012, 'z', 0.05);
    const t2 = label('NETWORK', 0.09, 0.02);
    t2.position.set(0, 0.07, 0.0105);
    wall.add(t2);
  }

  // ---------- dispensers ----------
  private dispenser(parent: THREE.Object3D, id: string, name: string, kindId: string, x: number, y: number, z: number, w: number, h: number, d: number, color: number, text: string): void {
    const m = this.block(parent, w, h, d, x, y, z, color, 0.7, 0);
    const l = label(text, w * 0.9, h * 0.35, '#ffffff', '#00000066');
    l.position.set(x, y, z + d / 2 + 0.0015);
    parent.add(l);
    this.d.interaction.register({
      id,
      name,
      object: m,
      range: 3.2,
      modes: MODES,
      actions: [
        { key: 'E', label: `Take ${ALL_ITEM_KINDS[kindId]!.name.toLowerCase()}`, modes: MODES, run: () => this.take(kindId), enabled: () => !this.d.carry.heldState },
        { key: 'E', label: 'Put it back', modes: MODES, run: () => this.putBack(kindId), enabled: () => this.held()?.kind === kindId },
      ],
    });
  }

  private take(kindId: string): void {
    if (this.d.carry.heldState) return;
    this.d.carry.addItem({ id: this.nextId('cb'), kind: kindId, x: 0, y: 1, z: 0, rotY: 0 }, true);
    this.d.audio.clack(0.2);
    this.d.toast(`Took: ${ALL_ITEM_KINDS[kindId]!.name}`);
  }

  private putBack(kindId: string): void {
    const h = this.held();
    if (!h || h.kind !== kindId) return;
    this.pending = null;
    this.d.carry.removeItem(h.id);
    this.d.audio.clack(0.2);
  }

  private buildCabinet(): void {
    const g = new THREE.Group();
    g.position.set(1.4, 1.62, -3.4);
    this.root.add(g);
    this.block(g, 1.12, 0.03, 0.22, 0, -0.1, 0, 0x5b4636, 0.8, 0);
    const title = label('CABLES', 0.3, 0.06, '#ffb347');
    title.position.set(0, 0.16, 0.098);
    g.add(title);
    CABLE_KINDS.forEach((k, i) => this.cableBin(g, k, -0.35 + i * 0.35));
  }

  /** An open plastic bin heaped with coiled cables of one kind; E takes one from the top. */
  private cableBin(parent: THREE.Object3D, kind: CableKind, x: number): void {
    const id = `cable-${kind}`;
    const bin = new THREE.Group();
    bin.position.set(x, -0.085, 0);
    parent.add(bin);
    const w = 0.32;
    const d = 0.17;
    const h = 0.11;
    const plastic = 0xe6e8ea;
    this.block(bin, w, 0.008, d, 0, 0.004, 0, plastic, 0.5, 0);
    this.block(bin, w, h * 0.45, 0.006, 0, h * 0.225, d / 2 - 0.003, plastic, 0.5, 0);
    this.block(bin, w, h, 0.006, 0, h / 2, -d / 2 + 0.003, plastic, 0.5, 0);
    this.block(bin, 0.006, h, d, -w / 2 + 0.003, h / 2, 0, plastic, 0.5, 0);
    this.block(bin, 0.006, h, d, w / 2 - 0.003, h / 2, 0, plastic, 0.5, 0);
    this.block(bin, w * 0.9, 0.04, 0.002, 0, h * 0.225, d / 2 + 0.0005, BIN_BAND[kind], 0.6, 0);
    const l = label(CABLE_LABEL[kind].replace(' cable', '').toUpperCase(), w * 0.8, 0.03, '#ffffff', '#00000000');
    l.position.set(0, h * 0.225, d / 2 + 0.0025);
    bin.add(l);
    const jacket = this.mat(CABLE_COLOR[kind], 0.55, 0);
    for (let c = 0; c < 6; c++) {
      const coil = new THREE.Mesh(COIL_GEO, jacket);
      coil.position.set(-0.1 + (c % 3) * 0.1 + (c > 2 ? 0.03 : 0), 0.04 + Math.floor(c / 3) * 0.05, (c % 2 === 0 ? 1 : -1) * 0.015);
      coil.rotation.set(Math.PI / 2 + (c * 0.37) % 0.5 - 0.2, (c * 0.9) % 1, c * 0.6);
      bin.add(coil);
    }
    for (const sx of [-0.09, 0.07]) {
      const plug = this.block(bin, 0.026, 0.014, 0.03, sx, h + 0.004, 0.02, 0x9aa0a8, 0.3, 0.8);
      plug.rotation.y = sx * 6;
    }
    const hit = this.proxy(bin, w, h + 0.04, d, 0, h / 2, 0);
    this.d.interaction.register({
      id: `disp:${id}`,
      name: `${CABLE_LABEL[kind]} bin`,
      object: hit,
      range: 3.2,
      modes: MODES,
      actions: [
        { key: 'E', label: `Take ${ALL_ITEM_KINDS[id]!.name.toLowerCase()}`, modes: MODES, run: () => this.take(id), enabled: () => !this.d.carry.heldState },
        { key: 'E', label: 'Put it back', modes: MODES, run: () => this.putBack(id), enabled: () => this.held()?.kind === id },
      ],
    });
  }

  private buildDrawer(): void {
    const front = new THREE.Group();
    front.position.set(1.0, 0.7, -2.6);
    this.root.add(front);
    this.block(front, 0.52, 0.015, 0.02, 0, 0, 0, 0x2f343b, 0.5, 0.2);
    this.drawer = new THREE.Group();
    this.drawer.position.set(1.0, 0.0, 0);
    this.root.add(this.drawer);
    const body = new THREE.Group();
    body.position.set(1.0, 0.72, -2.6);
    this.drawer.add(body);
    this.block(body, 0.5, 0.2, 0.025, 0, 0, 0.0125, 0x5b4636, 0.8, 0);
    this.block(body, 0.5, 0.02, 0.4, 0, -0.09, -0.19, 0x2c2f35, 0.7, 0);
    const handle = this.block(body, 0.12, 0.02, 0.03, 0, 0.0, 0.03, 0x9aa0a8, 0.3, 0.7);
    const tag = label('USB DRAWER', 0.24, 0.05, '#ffb347');
    tag.position.set(0, 0.05, 0.0255);
    body.add(tag);
    this.d.interaction.register({
      id: 'usb-drawer',
      name: 'USB drawer',
      object: handle,
      range: 3.2,
      modes: MODES,
      actions: [{ key: 'E', label: 'Open / close drawer', modes: MODES, run: () => this.toggleDrawer() }],
    });
    const inner = new THREE.Group();
    inner.position.set(0, 0, 0);
    body.add(inner);
    STICKS.forEach((s, i) => {
      const id = `usb-${s.kind}`;
      const k = ALL_ITEM_KINDS[id]!;
      const slot = new THREE.Group();
      slot.position.set(-0.16 + i * 0.16, -0.065, -0.19);
      inner.add(slot);
      this.dispenser(slot, `disp:${id}`, k.name, id, 0, 0.0, 0.0, 0.12, 0.03, 0.2, k.color, s.label.toUpperCase());
    });
    this.drawer.userData['body'] = body;
  }

  private toggleDrawer(): void {
    this.drawerOpen = !this.drawerOpen;
    this.d.audio.clack(0.3);
  }

  // ---------- the PC's own ports and buttons ----------
  private rebuildPc(): void {
    const { state } = this.d;
    for (const id of [...this.ports.keys()]) if (id.startsWith('pc-') || id === 'usb-front') this.removePort(id);
    for (const id of ['pc-power-btn', 'pc-psu-switch']) this.d.interaction.unregister(id);
    disposeDetail(this.pcGroup);
    this.pcGroup.clear();
    this.rocker = null;
    this.rotors = [];
    this.stick = null;
    this.stickKind = 'none';
    for (const [k, p] of [...this.plugs]) if (k.startsWith('w') || k === 'pending') { p.parent?.remove(p); this.plugs.delete(k); }
    const c = caseOf(state.build, state.parts);
    const prevCase = this.pcCase;
    this.pcCase = state.build.caseUid;
    if (!c) {
      if (state.rig.usb !== 'none') this.d.rig.setRig({ usb: 'none' });
      if (state.wires.some((x) => x.a.startsWith('pc-') || x.b.startsWith('pc-'))) {
        state.wires = state.wires.filter((x) => !x.a.startsWith('pc-') && !x.b.startsWith('pc-'));
        this.d.rig.syncWiring();
      }
      return;
    }
    const [w, h, dd] = c.size;
    const rear = -dd / 2 - 0.002;
    const slots = slotsFor(state.build, state.parts);
    const slot = (id: string) => slots.find((s) => s.id === id);
    const g = this.pcGroup;
    // front: power button (cap is part of the case detail) + USB port
    const pbHit = this.proxy(g, 0.045, 0.045, 0.04, 0.035, h / 2 - 0.035, dd / 2 + 0.012);
    this.d.interaction.register({ id: 'pc-power-btn', name: 'PC power button', object: pbHit, range: 3.2, modes: MODES, actions: [{ key: 'LMB', label: 'Click: press power button', modes: MODES, run: () => this.d.rig.press() }] });
    const usb = new THREE.Group();
    usb.position.set(-0.03, h / 2 - 0.035, dd / 2 + 0.0005);
    usb.add(socketModel('usb'));
    usb.add(this.proxy(usb, 0.05, 0.04, 0.04, 0, 0, 0.01));
    g.add(usb);
    this.ports.set('usb-front', { id: 'usb-front', obj: usb });
    this.d.interaction.register({
      id: 'port:usb-front',
      name: 'Front USB port',
      object: usb,
      range: 3.2,
      modes: MODES,
      actions: [
        { key: 'E', label: 'Plug in USB stick', modes: MODES, run: () => this.insertStick(), enabled: () => !!this.held()?.kind.startsWith('usb-') && state.rig.usb === 'none' },
        { key: 'E', label: 'Take out USB stick', modes: MODES, run: () => this.ejectStick(), enabled: () => state.rig.usb !== 'none' && !this.d.carry.heldState },
      ],
    });
    // rear: PSU
    const psu = slot('psu');
    const hasPsu = !!(psu && state.build.mounts['psu']);
    if (psu && hasPsu) {
      this.addPort('pc-ac', g, psu.pos[0] - 0.035, psu.pos[1] + 0.012, rear - 0.001, '-z');
      this.rocker = this.block(g, 0.018, 0.014, 0.009, psu.pos[0] + psu.size[0] * 0.27, psu.pos[1] + 0.012, rear - 0.005, 0xc4231a, 0.4, 0.2);
      const hit = this.proxy(g, 0.05, 0.04, 0.04, psu.pos[0] + psu.size[0] * 0.27, psu.pos[1] + 0.012, rear - 0.012);
      this.d.interaction.register({ id: 'pc-psu-switch', name: 'PSU power switch', object: hit, range: 3.2, modes: MODES, actions: [{ key: 'LMB', label: 'Click: flip PSU switch', modes: MODES, run: () => this.flipPsu() }] });
    }
    // rear: motherboard I/O (LAN and HDMI are usable; USB and audio are decoration)
    if (state.build.mounts['mobo']) {
      const io: [string, number][] = [['pc-lan', 63], ['pc-hdmi-mobo', 82]];
      for (const [id, v] of io) {
        const p = boardToCase(c, 'atx', { u: 0, v });
        this.addPort(id, g, p[0] - 0.02, p[1], rear, '-z', 0.036);
      }
    }
    // rear: graphics card outputs
    const gpuSlot = slot('pcie-0');
    if (gpuSlot && state.build.mounts['pcie-0']) {
      this.addPort('pc-hdmi-gpu', g, gpuSlot.pos[0], gpuSlot.pos[1] + 0.03, rear, '-z', 0.032);
    }
    const detail = buildCaseDetail({ c, mobo: !!state.build.mounts['mobo'], gpu: !!state.build.mounts['pcie-0'], psu: psu && hasPsu ? { pos: [psu.pos[0], psu.pos[1], psu.pos[2]], size: [psu.size[0], psu.size[1], psu.size[2]] } : null });
    g.add(detail);
    this.rotors = (detail.userData['rotors'] as THREE.Object3D[] | undefined) ?? [];
    for (const r of this.rotors) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.052, 28), this.fanBlur);
      disc.position.copy(r.position);
      disc.position.z += 0.0055;
      disc.renderOrder = 5;
      r.parent?.add(disc);
    }
    void w;
    // cables that lost their port (part removed) are pulled out
    const avail = new Set([...this.ports.keys()]);
    const gone = strandedWires(state.wires, avail);
    if (gone.length) {
      state.wires = state.wires.filter((x) => !gone.includes(x));
      if (state.build.caseUid && state.build.caseUid === prevCase) this.d.toast('A cable was pulled out when the part was removed');
      this.d.rig.syncWiring();
    }
  }

  private flipPsu(): void {
    const on = !this.d.state.rig.psuSwitch;
    this.d.audio.rocker();
    this.d.rig.setRig({ psuSwitch: on });
    this.d.toast(`PSU switch: ${on ? 'I (on)' : 'O (off)'}`);
  }

  private insertStick(): void {
    const h = this.held();
    if (!h) return;
    const kind = h.kind.slice(4) as StickKind;
    this.d.carry.removeItem(h.id);
    this.d.audio.clack(0.15);
    this.d.rig.setRig({ usb: kind });
    this.d.toast('USB stick plugged in (the PC boots from it first)');
  }

  private ejectStick(): void {
    const k = this.d.state.rig.usb;
    if (k === 'none') return;
    this.d.rig.setRig({ usb: 'none' });
    this.d.carry.addItem({ id: this.nextId('cb'), kind: `usb-${k}`, x: 0, y: 1, z: 0, rotY: 0 }, true);
    this.d.audio.clack(0.15);
  }

  // ---------- per frame ----------
  update(dt: number): void {
    const { state } = this.d;
    // rebuild the case ports when the build changed
    const sig = `${state.build.caseUid}|${Object.keys(state.build.mounts).sort().join(',')}`;
    if (sig !== this.pcSig) {
      this.pcSig = sig;
      this.rebuildPc();
    }
    // drawer animation
    this.drawerT += ((this.drawerOpen ? 1 : 0) - this.drawerT) * (1 - Math.exp(-8 * dt));
    this.drawer.position.z = this.drawerT * 0.34;
    // pending cable only while a cable is in the hands
    if (this.pending && !this.heldCable()) this.pending = null;
    // spin up quickly, coast down slowly; above ~8 rad/s the blades turn into a blur disc and only crawl visibly
    this.fanSpeed += ((this.d.rig.on ? 28 : 0) - this.fanSpeed) * (1 - Math.exp(-(this.d.rig.on ? 1.5 : 0.7) * dt));
    this.fanBlur.opacity = Math.min(0.8, Math.max(0, (this.fanSpeed - 8) / 14));
    if (this.fanSpeed > 0.05) for (const r of this.rotors) r.rotation.z += Math.min(this.fanSpeed, 9) * dt;
    this.updateStick(dt);
    if (this.rocker) this.rocker.rotation.x = state.rig.psuSwitch ? 0.35 : -0.35;
    this.drawPending();
    this.drawWires();
    this.drawScreen();
  }

  /** The USB stick sits in the front port, sliding in when plugged. */
  private updateStick(dt: number): void {
    const want = this.d.state.rig.usb;
    const port = this.ports.get('usb-front')?.obj;
    if (want !== this.stickKind || (want !== 'none' && !this.stick && port)) {
      if (this.stick) {
        this.stick.parent?.remove(this.stick);
        this.stick = null;
      }
      this.stickKind = want;
      if (want !== 'none' && port) {
        const color = ALL_ITEM_KINDS[`usb-${want}`]?.color ?? 0x2f6bb0;
        const m = usbStick(color);
        m.scale.setScalar(1.15);
        m.rotation.y = Math.PI / 2;
        port.add(m);
        this.stick = m;
        this.stickT = 0;
      }
    }
    if (this.stick) {
      this.stickT = Math.min(1, this.stickT + dt * 5);
      const e = 1 - (1 - this.stickT) * (1 - this.stickT);
      this.stick.position.set(0, 0, 0.034 + (1 - e) * 0.05);
    }
  }

  private portWorld(id: string, out: THREE.Vector3): boolean {
    const p = this.ports.get(id);
    if (!p) return false;
    p.obj.getWorldPosition(out);
    return true;
  }

  /** World position of a port's plug opening and the direction a plugged cable leaves in. */
  private portFrame(id: string, pos: THREE.Vector3, n: THREE.Vector3): boolean {
    const p = this.ports.get(id);
    if (!p) return false;
    p.obj.getWorldPosition(pos);
    p.obj.getWorldQuaternion(this.q);
    n.set(0, 0, 1).applyQuaternion(this.q);
    return true;
  }

  private portPlug(key: string, portId: string, kind: CableKind): number {
    const p = this.ports.get(portId);
    const def = getPort(portId) as PortDef | undefined;
    if (!p || !def) return 0.05;
    let plug = this.plugs.get(key);
    if (!plug || plug.parent !== p.obj) {
      plug?.parent?.remove(plug);
      const made = plugModel(PLUG_OF[def.role]!, CABLE_COLOR[kind]);
      made.group.position.z = plugAndSocketGap;
      made.group.userData['exit'] = made.exit;
      p.obj.add(made.group);
      this.plugs.set(key, made.group);
      plug = made.group;
    }
    return (plug.userData['exit'] as number) + plugAndSocketGap;
  }

  private dropPlug(key: string): void {
    const p = this.plugs.get(key);
    p?.parent?.remove(p);
    this.plugs.delete(key);
  }

  /** A hanging cable between two plug exits; `slack` in meters of extra length makes it sag. */
  private cableCurve(a: THREE.Vector3, na: THREE.Vector3, b: THREE.Vector3, nb: THREE.Vector3 | null, slack: number): THREE.CatmullRomCurve3 {
    const pa = a.clone().addScaledVector(na, 0.07);
    const pb = nb ? b.clone().addScaledVector(nb, 0.07) : b.clone();
    const sag = Math.min(0.35, 0.03 + slack * 0.25);
    const at = (t: number): THREE.Vector3 => {
      const p = pa.clone().lerp(pb, t);
      p.y = Math.max(BENCH_Y + 0.012, p.y - sag * Math.sin(Math.PI * t));
      return p;
    };
    const pts = [a.clone(), pa, at(0.25), at(0.5), at(0.75)];
    if (nb) pts.push(pb, b.clone());
    else pts.push(b.clone());
    return new THREE.CatmullRomCurve3(pts);
  }

  private drawPending(): void {
    const h = this.held();
    const kind = this.heldCable();
    if (!this.pending || !h || !kind || !this.portFrame(this.pending, this.a, this.na)) {
      this.pendingTube.visible = false;
      this.dropPlug('pending');
      return;
    }
    const mesh = this.d.items.get(h.id);
    if (!mesh) return;
    const off = this.portPlug('pending', this.pending, kind);
    this.ea.copy(this.a).addScaledVector(this.na, off);
    mesh.getWorldPosition(this.b);
    const len = this.ea.distanceTo(this.b);
    const curve = this.cableCurve(this.ea, this.na, this.b, null, Math.max(0, CABLE_LENGTH[kind] - len));
    this.pendingTube.geometry.dispose();
    this.pendingTube.geometry = new THREE.TubeGeometry(curve, 24, CABLE_RADIUS[kind], 6, false);
    (this.pendingTube.material as THREE.MeshStandardMaterial).color.setHex(CABLE_COLOR[kind]);
    this.pendingTube.visible = true;
  }

  private drawWires(): void {
    const { wires } = this.d.state;
    const alive = new Set<string>();
    const stretched: string[] = [];
    for (const w of wires) {
      if (!this.portFrame(w.a, this.a, this.na) || !this.portFrame(w.b, this.b, this.nb)) continue;
      const dist0 = this.a.distanceTo(this.b);
      if (!withinReach(w.kind, dist0)) {
        stretched.push(w.id);
        continue;
      }
      alive.add(w.id);
      const offA = this.portPlug(`${w.id}:a`, w.a, w.kind);
      const offB = this.portPlug(`${w.id}:b`, w.b, w.kind);
      this.ea.copy(this.a).addScaledVector(this.na, offA);
      this.eb.copy(this.b).addScaledVector(this.nb, offB);
      const key = `${this.ea.x.toFixed(3)},${this.ea.y.toFixed(3)},${this.ea.z.toFixed(3)}|${this.eb.x.toFixed(3)},${this.eb.y.toFixed(3)},${this.eb.z.toFixed(3)}`;
      const cur = this.wireMeshes.get(w.id);
      if (cur && cur.key === key) continue;
      const curve = this.cableCurve(this.ea, this.na, this.eb, this.nb, Math.max(0, CABLE_LENGTH[w.kind] - dist0));
      const geo = new THREE.TubeGeometry(curve, 36, CABLE_RADIUS[w.kind], 6, false);
      if (cur) {
        cur.mesh.geometry.dispose();
        cur.mesh.geometry = geo;
        cur.key = key;
      } else {
        const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: CABLE_COLOR[w.kind], roughness: 0.7 }));
        mesh.castShadow = true;
        this.root.add(mesh);
        this.wireMeshes.set(w.id, { mesh, key });
      }
    }
    if (stretched.length) {
      this.d.state.wires = this.d.state.wires.filter((x) => !stretched.includes(x.id));
      this.d.toast('A cable was pulled tight and came out of its port');
      this.d.audio.clack(0.2);
      this.d.rig.syncWiring();
    }
    for (const [id, e] of [...this.wireMeshes]) {
      if (alive.has(id)) continue;
      this.root.remove(e.mesh);
      e.mesh.geometry.dispose();
      (e.mesh.material as THREE.Material).dispose();
      this.wireMeshes.delete(id);
      this.dropPlug(`${id}:a`);
      this.dropPlug(`${id}:b`);
    }
  }

  /** Cables that are always attached: monitor power cord and the keyboard / mouse USB leads. */
  private buildDecor(): void {
    const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
    const cord = (pts: THREE.Vector3[], r: number, color: number): void => {
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, r, 6, false), this.mat(color, 0.7, 0));
      m.castShadow = true;
      this.root.add(m);
    };
    const strip = this.ports.get('strip-1');
    if (strip) {
      const made = plugModel('mains', CABLE_COLOR.power);
      made.group.position.z = plugAndSocketGap;
      strip.obj.add(made.group);
    }
    cord([v(1.85, 1.02, -3.268), v(1.86, 0.945, -3.3), v(2.2, 0.936, -3.38), v(2.7, 0.95, -3.4), v(2.93, 1.08, -3.33), v(2.95, 1.12, -3.398)], 0.0058, CABLE_COLOR.power);
    cord([v(1.85, 0.943, -2.905), v(1.9, 0.935, -3.05), v(2.08, 0.935, -3.2), v(2.09, 0.945, -3.27), v(2.064, 0.953, -3.29)], 0.0028, 0x15161a);
    cord([v(2.07, 0.944, -2.89), v(2.06, 0.935, -3.05), v(2.1, 0.936, -3.2), v(2.095, 0.946, -3.25), v(2.064, 0.953, -3.27)], 0.0028, 0x15161a);
    for (const z of [-0.07, -0.05]) this.block(this.root, 0.026, 0.007, 0.015, 2.015 + 0.012, 0.9525, -3.22 + z, 0x15161a, 0.6, 0.1);
  }

  private drawScreen(): void {
    const { state, rig } = this.d;
    if (this.osd && performance.now() > this.osdUntil) {
      this.osd = null;
      this.screenKey = '';
    }
    const res = rig.res;
    const t = rig.t < 2.3 ? Math.floor(rig.t * 4) : 99;
    const key = JSON.stringify([state.rig, rig.on, res?.screen, res?.cpuTempC, res?.powerW, res?.shutdown, t, this.osd]);
    (this.led.material as THREE.MeshBasicMaterial).color.setHex(state.rig.monitorPower ? 0x39ff6a : 0xffb000);
    if (key === this.screenKey) return;
    this.screenKey = key;
    const f = monitorFrame({ rig: state.rig, res, on: rig.on, t: rig.t });
    drawFrame(this.screenCtx, 512, 288, f, f.dark ? null : this.osd);
    this.screenTex.needsUpdate = true;
  }
}
