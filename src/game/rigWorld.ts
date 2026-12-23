import * as THREE from 'three';
import { ALL_ITEM_KINDS } from '../data/items';
import { boardToCase, cardSlots, caseOf, moboOf, mountedDef, slotsFor } from '../sim/machine/layout';
import { buildCaseDetail, disposeDetail, type DetailInput } from './models/caseDetail';
import { gpuOutputs } from './models/gpu';
import { stickParts } from './models/items';
import { buildKeyboard } from './models/keyboard';
import { buildDeskPad, buildMouse } from './models/mouse';
import { SCREEN_Y, SCREEN_Z, buildMonitor } from './models/monitor';
import { drawerModel, pocketSticks } from './models/storage';
import { plugParts } from './models/plugs';
import { socketModel } from './models/ports';
import { buildStrip, socketMesh, stripRocker, wallPlate } from './models/sockets';
import type { SaveGame } from '../sim/core/save';
import { strandedWires, type StickKind } from '../sim/rig/wiring';
import { CABLE_COLOR, PLUG_GAP, RigCables } from './rigCables';
import type { AudioManager } from './audio';
import type { BenchMachine } from './benchMachine';
import type { CarryController } from './carry';
import type { InteractionSystem, Mode } from './interaction';
import { Builder, swatch } from './models/atlas';
import { drawFrame, monitorFrame } from './monitorScreen';
import type { RigController } from './rigController';

const MODES: Mode[] = ['fps', 'bench'];
const STICKS: { kind: StickKind; label: string }[] = [
  { kind: 'os', label: 'Bolt OS installer' },
  { kind: 'drivers', label: 'Driver pack' },
  { kind: 'memtest', label: 'Memory test' },
];
const BENCH_Y = 0.93;

export interface RigWorldDeps {
  state: SaveGame;
  interaction: InteractionSystem;
  carry: CarryController;
  machine: BenchMachine;
  rig: RigController;
  audio: AudioManager;
  toast: (t: string) => void;
  camera: THREE.Camera;
  openMonitor: () => void;
  innerCable: () => boolean;
}

/** Everything physical around the PC: monitor, keyboard, mouse, power strip, USB drawer, ports on the case. */
export class RigWorld {
  readonly root = new THREE.Group();
  private box = new THREE.BoxGeometry(1, 1, 1);
  private mats = new Map<number, THREE.MeshStandardMaterial>();
  private cables: RigCables;
  private usbPort: THREE.Object3D | null = null;
  private pcGroup = new THREE.Group();
  private pcSig = '';
  private pcCase: string | null = null;
  private rocker: THREE.Mesh | null = null;
  private stick: THREE.Object3D | null = null;
  private stickKind = 'none';
  private stickT = 1;
  private screenCtx: CanvasRenderingContext2D;
  private screenTex: THREE.CanvasTexture;
  private screenKey = '';
  private led: THREE.Mesh;
  private osd: string | null = null;
  private osdUntil = 0;
  private drawer = new THREE.Group();
  private drawerOpen = false;
  private drawerT = 0;

  constructor(private d: RigWorldDeps) {
    this.root.add(this.pcGroup);
    d.machine.tilt.add(this.pcGroup);
    this.cables = new RigCables({ ...d, root: this.root, benchY: BENCH_Y, changed: () => d.rig.syncWiring() });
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

  private nextId(prefix: string): string {
    return `${prefix}${this.d.state.nextId++}`;
  }

  private addPort(id: string, parent: THREE.Object3D, x: number, y: number, z: number, axis: 'z' | '-z' | 'x', size = 0.045, socket: THREE.Object3D | null = null): void {
    this.cables.addPort(id, parent, x, y, z, axis, size, socket, this.proxy(new THREE.Group(), size, size * 0.8, 0.03, 0, 0, 0.012));
  }

  /** The player is holding one end of a power / HDMI / LAN cable. */
  get holdingCable(): boolean {
    return this.cables.holding !== null;
  }

  dropCable(): boolean {
    return this.cables.drop();
  }

  // ---------- monitor, desk items ----------
  private buildMonitor(): void {
    const g = new THREE.Group();
    g.position.set(1.85, BENCH_Y, -3.22);
    this.root.add(g);
    g.add(buildMonitor());
    const panelY = SCREEN_Y;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false }));
    screen.position.set(0, panelY, SCREEN_Z);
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
      const m = this.block(g, 0.02, 0.012, 0.01, x, panelY - 0.17, 0, 0x8d939d, 0.4, 0.6);
      m.add(this.proxy(m, 2.4, 3, 4, 0, 0, 0.3));
      this.d.interaction.register({ id, name, object: m, range: 3.2, modes: MODES, actions: [{ key: 'LMB', label: 'Click: press', modes: MODES, run }] });
    };
    btn(0.2, 'mon-power', 'Monitor power button', () => this.monitorPower());
    this.led.scale.set(0.007, 0.003, 0.003);
    this.led.position.set(0.23, panelY - 0.153, -0.0035);
    g.add(this.led);
    // ports in the dock on the right side of the foot (visible from the bench camera)
    this.addPort('mon-hdmi', g, 0.15, 0.0225, 0, 'x', 0.05, socketMesh('hdmi'));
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
    const put = (m: THREE.Object3D, x: number, y: number, z: number): void => {
      m.position.set(x, y, z);
      this.root.add(m);
    };
    put(buildDeskPad(0.49, 0.29), 1.875, BENCH_Y - 0.0015, -2.81);
    put(buildKeyboard(), 1.84, BENCH_Y, -2.84);
    put(buildMouse(), 2.075, BENCH_Y, -2.83);
  }

  private buildStrip(): void {
    const g = new THREE.Group();
    g.position.set(2.95, 1.12, -3.47);
    this.root.add(g);
    g.add(buildStrip(), stripRocker());
    this.addPort('strip-0', g, -0.13, 0, 0.022, 'z', 0.05, socketMesh('schuko'));
    this.addPort('strip-2', g, 0.13, 0, 0.022, 'z', 0.05, socketMesh('schuko'));
    const middle = socketMesh('schuko'); // always taken by the monitor
    middle.position.z = 0.022;
    g.add(middle);
    const wall = new THREE.Group();
    wall.position.set(3.45, 1.12, -3.49);
    this.root.add(wall);
    wall.add(wallPlate('lan'));
    this.addPort('wall-lan', wall, 0, 0, 0.012, 'z', 0.05, socketMesh('rj45'));
    // the strip's own mains lead ends in a wall outlet beside it
    const outlet = wallPlate('power');
    outlet.position.set(3.3, 1.12, -3.49);
    const plug = plugParts('mains', CABLE_COLOR.power).build();
    plug.position.set(3.3, 1.12, -3.478 + PLUG_GAP);
    this.root.add(outlet, plug);
  }

  // ---------- dispensers ----------
  private dispenser(id: string, name: string, kindId: string, object: THREE.Object3D): void {
    this.d.interaction.register({
      id: `disp:${id}`,
      name,
      object,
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
    this.d.carry.removeItem(h.id);
    this.d.audio.clack(0.2);
  }

  private buildDrawer(): void {
    this.drawer.position.set(1.0, 0.0, 0);
    this.root.add(this.drawer);
    const body = new THREE.Group();
    body.position.set(1.0, 0.72, -2.6);
    this.drawer.add(body);
    body.add(drawerModel(STICKS));
    const handle = this.proxy(body, 0.24, 0.12, 0.03, 0, 0.04, 0.034);
    this.d.interaction.register({
      id: 'usb-drawer',
      name: 'USB drawer',
      object: handle,
      range: 3.2,
      modes: MODES,
      actions: [{ key: 'E', label: 'Open / close drawer', modes: MODES, run: () => this.toggleDrawer() }],
    });
    STICKS.forEach((s, i) => {
      const id = `usb-${s.kind}`;
      const slot = new THREE.Group();
      slot.position.set(-0.16 + i * 0.16, -0.065, -0.19);
      body.add(slot);
      slot.add(pocketSticks(s.kind), this.proxy(slot, 0.12, 0.03, 0.2, 0, 0, 0));
      this.dispenser(id, ALL_ITEM_KINDS[id]!.name, id, slot);
    });
  }

  private toggleDrawer(): void {
    this.drawerOpen = !this.drawerOpen;
    this.d.audio.clack(0.3);
  }

  // ---------- the PC's own ports and buttons ----------
  private rebuildPc(): void {
    const { state } = this.d;
    this.cables.forgetPlugs();
    for (const id of [...this.cables.ports.keys()]) if (id.startsWith('pc-')) this.cables.removePort(id);
    this.usbPort = null;
    for (const id of ['port:usb-front', 'pc-power-btn', 'pc-psu-switch']) this.d.interaction.unregister(id);
    disposeDetail(this.pcGroup);
    this.pcGroup.clear();
    this.rocker = null;
    this.stick = null;
    this.stickKind = 'none';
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
    this.usbPort = usb;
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
      const hit = this.proxy(g, 0.034, 0.026, 0.02, psu.pos[0] + psu.size[0] * 0.27, psu.pos[1] + 0.012, rear - 0.006);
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
    const card = mountedDef(state.build, state.parts, 'pcie-0');
    const board = moboOf(state.build, state.parts);
    let gpu: DetailInput['gpu'] = null;
    if (gpuSlot && board && card?.category === 'gpu') {
      const ys = cardSlots(c, board.formFactor);
      const xs = gpuOutputs(card).map((z) => gpuSlot.pos[0] - 0.0235 - z / 1000); // see partPose
      this.addPort('pc-hdmi-gpu', g, xs.pop()!, ys[0], rear, '-z', 0.032);
      gpu = { ys, otherX: xs };
    }
    const detail = buildCaseDetail({ c, mobo: !!state.build.mounts['mobo'], gpu, psu: psu && hasPsu ? { pos: [psu.pos[0], psu.pos[1], psu.pos[2]], size: [psu.size[0], psu.size[1], psu.size[2]] } : null });
    g.add(detail);
    void w;
    // cables that lost their port (part removed) are pulled out
    const avail = new Set(this.cables.ports.keys());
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
    this.updateStick(dt);
    if (this.rocker) this.rocker.rotation.x = state.rig.psuSwitch ? 0.35 : -0.35;
    this.cables.update(dt);
    this.drawScreen();
  }

  /** The USB stick sits in the front port, sliding in when plugged. */
  private updateStick(dt: number): void {
    const want = this.d.state.rig.usb;
    const port = this.usbPort;
    if (want !== this.stickKind || (want !== 'none' && !this.stick && port)) {
      if (this.stick) {
        this.stick.parent?.remove(this.stick);
        this.stick = null;
      }
      this.stickKind = want;
      if (want !== 'none' && port) {
        const m = stickParts(`usb-${want}`).build();
        m.rotation.y = Math.PI / 2; // plug end into the case
        port.add(m);
        this.stick = m;
        this.stickT = 0;
      }
    }
    if (this.stick) {
      this.stickT = Math.min(1, this.stickT + dt * 5);
      const e = 1 - (1 - this.stickT) * (1 - this.stickT);
      this.stick.position.set(0, 0, 0.0155 + (1 - e) * 0.05);
    }
  }

  /** Cables that are always attached: monitor power cord and the keyboard / mouse USB leads. */
  private buildDecor(): void {
    const b = new Builder();
    const power = swatch(CABLE_COLOR.power, 0.55);
    const thin = swatch(0x15161a, 0.6);
    const y = BENCH_Y;
    const plug = plugParts('mains', CABLE_COLOR.power).build();
    plug.position.set(2.95, 1.12, -3.448 + PLUG_GAP);
    this.root.add(plug);
    // monitor inlet -> behind the foot -> along the wall -> hanging loop up into the strip
    b.tube([[1.85, 1.12, -3.268], [1.85, 1.08, -3.3], [1.87, 0.96, -3.35], [1.95, y + 0.006, -3.385], [2.3, y + 0.006, -3.41], [2.68, y + 0.007, -3.405], [2.86, y + 0.02, -3.37], [2.94, 1.02, -3.345], [2.95, 1.105, -3.358], [2.95, 1.12, -3.398]], 0.0055, power, 90, 8);
    // strip lead: out of its right end, down in a U, up into the wall outlet
    b.tube([[3.155, 1.12, -3.475], [3.175, 1.115, -3.47], [3.2, 1.04, -3.455], [3.25, 0.99, -3.43], [3.295, 1.04, -3.4], [3.3, 1.11, -3.405], [3.3, 1.12, -3.428]], 0.0055, power, 48, 8);
    b.cyl(0.0085, 0.0065, 0.02, power, 3.163, 1.12, -3.475, 'x', 14);
    // keyboard and mouse leads into the dock's USB sockets
    b.tube([[1.84, 0.945, -2.915], [1.84, 0.943, -2.94], [1.87, y + 0.004, -3.0], [2.02, y + 0.003, -3.07], [2.09, y + 0.004, -3.19], [2.085, 0.945, -3.275], [2.05, 0.9525, -3.29], [2.03, 0.9525, -3.29]], 0.0024, thin, 60, 8);
    b.tube([[2.075, 0.944, -2.893], [2.075, 0.942, -2.92], [2.068, y + 0.004, -2.99], [2.1, y + 0.003, -3.1], [2.108, y + 0.006, -3.2], [2.08, 0.947, -3.255], [2.05, 0.9525, -3.262], [2.03, 0.9525, -3.262]], 0.0024, thin, 60, 8);
    for (const z of [-0.07, -0.042]) {
      b.box(0.02, 0.0075, 0.0155, thin, 2.0135, 0.9525, -3.22 + z, 0.0015);
      b.cyl(0.0024, 0.0036, 0.012, thin, 2.029, 0.9525, -3.22 + z, 'x', 12);
    }
    this.root.add(b.build());
  }

  private drawScreen(): void {
    const { state, rig } = this.d;
    if (this.osd && performance.now() > this.osdUntil) {
      this.osd = null;
      this.screenKey = '';
    }
    const res = rig.res;
    const t = rig.t < 2.3 ? Math.floor(rig.t * 4) : 99;
    const key = JSON.stringify([state.rig, rig.on, res?.screen, res?.cpuTempC, res?.powerW, res?.shutdown, res?.artifacts, t, this.osd]);
    (this.led.material as THREE.MeshBasicMaterial).color.setHex(state.rig.monitorPower ? 0x39ff6a : 0xffb000);
    if (key === this.screenKey) return;
    this.screenKey = key;
    const f = monitorFrame({ rig: state.rig, res, on: rig.on, t: rig.t });
    drawFrame(this.screenCtx, 512, 288, f, f.dark ? null : this.osd);
    this.screenTex.needsUpdate = true;
  }
}
