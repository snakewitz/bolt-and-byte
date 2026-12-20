import * as THREE from 'three';
import { ITEM_KINDS } from '../data/items';
import { TOOLS } from '../data/tools';
import { dayNumber, formatClock, isShopOpen } from '../sim/core/time';
import { EventBus } from '../sim/core/events';
import { Rng } from '../sim/core/rng';
import { loadFromSlot, newGame, saveToSlot, type SaveGame } from '../sim/core/save';
import { machineAabb, panelAabb } from '../sim/world/bench';
import type { Aabb } from '../sim/world/placement';
import { SettingsStore, type Quality, type Settings } from '../settings';
import { DebugOverlay } from '../ui/debug';
import { Hotbar } from '../ui/hotbar';
import { Hud } from '../ui/hud';
import { PauseMenu } from '../ui/pause';
import { Tablet } from '../ui/tablet';
import { AudioManager } from './audio';
import { CarryController } from './carry';
import { applyDaylight } from './daynight';
import { Highlighter } from './highlight';
import { Input } from './input';
import { InteractionSystem, KEY_CODES, type Mode } from './interaction';
import { ItemsView } from './itemsView';
import { GameLoop } from './loop';
import { PlayerController } from './player';
import { buildShop, type Shop } from './shop';
import { BenchController, BenchMachine } from './workbench';

export interface GameEvents {
  interact: { id: string };
}

type Overlay = 'none' | 'pause' | 'tablet';

const QUALITY: Record<Quality, { shadowMap: number; pixelRatioCap: number }> = {
  low: { shadowMap: 1024, pixelRatioCap: 1 },
  medium: { shadowMap: 2048, pixelRatioCap: 1.5 },
  high: { shadowMap: 4096, pixelRatioCap: 2 },
};

/** Minutes of game time per real second (1 real minute = 12 game minutes). */
const GAME_MIN_PER_SEC = 0.2;
const CENTER = new THREE.Vector2(0, 0);
const BENCH_HINT = 'RMB drag: orbit  \u00b7  Wheel: zoom  \u00b7  LMB drag on PC: rotate  \u00b7  F: lay down / stand up  \u00b7  X: side panel  \u00b7  Space: back';

export class Game {
  ready = false;
  readonly events = new EventBus<GameEvents>();
  readonly settings = new SettingsStore(localStorage);
  state: SaveGame;
  rng: Rng;
  mode: Mode = 'fps';
  overlay: Overlay = 'pause';

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private shop: Shop;
  private input: Input;
  private player: PlayerController;
  private interaction = new InteractionSystem();
  private highlighter = new Highlighter();
  private audio = new AudioManager();
  private hud: Hud;
  private hotbar: Hotbar;
  private tablet: Tablet;
  private pause: PauseMenu;
  private debug: DebugOverlay;
  private loop: GameLoop;
  private carry: CarryController;
  private machine: BenchMachine;
  private bench = new BenchController();
  private autosaveTimer = 0;
  private started = false;
  private discardOnUnload = false;
  private lastOpen: boolean;
  private stepAcc = 0;
  private doorAngle = 0;
  private doorTimer = 0;
  private pPos = new THREE.Vector3();
  private pQuat = new THREE.Quaternion();
  private cursor = new THREE.Vector2();
  private overlayClosedAt = 0;

  constructor(private root: HTMLElement) {
    const saved = loadFromSlot(localStorage, 'autosave');
    this.state = saved ?? newGame(Date.now() >>> 0);
    this.rng = new Rng(this.state.rngState);
    this.lastOpen = isShopOpen(this.state.gameMinutes);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    root.appendChild(this.renderer.domElement);
    this.camera = new THREE.PerspectiveCamera(this.settings.get().fov, 1, 0.05, 60);
    this.scene.add(this.camera);

    this.shop = buildShop();
    this.scene.add(this.shop.group);
    this.interaction.setOccluders(this.shop.occluders);

    this.input = new Input(this.renderer.domElement);
    this.player = new PlayerController(this.camera, this.shop.colliders);
    const p = this.state.player;
    this.player.position.set(p.x, 0, p.z);
    this.player.yaw = p.yaw;
    this.player.pitch = p.pitch;

    this.hud = new Hud(root);
    this.hotbar = new Hotbar(root, (i) => {
      this.state.toolIndex = i;
      this.audio.uiClick();
    });
    this.hotbar.select(this.state.toolIndex, true);
    this.tablet = new Tablet(root, () => this.state.notes, (t) => (this.state.notes = t), () => this.audio.uiClick());
    this.pause = new PauseMenu(root, this.settings, {
      onResume: () => {
        this.audio.init();
        this.started = true;
        this.setOverlay('none');
      },
      onSave: () => {
        this.save();
        this.hud.toast('Game saved');
      },
      onNewGame: () => {
        localStorage.removeItem('bolt-and-byte:save:autosave');
        this.discardOnUnload = true;
        location.reload();
      },
      onClick: () => {
        this.audio.init();
        this.audio.uiClick();
      },
    });
    this.debug = new DebugOverlay(root);

    // Items + carrying
    const items = new ItemsView(ITEM_KINDS);
    this.machine = new BenchMachine(this.state.bench);
    this.scene.add(this.machine.root);
    this.carry = new CarryController(
      {
        state: this.state,
        items,
        interaction: this.interaction,
        kinds: ITEM_KINDS,
        surfaces: this.shop.surfaces,
        staticBlockers: this.shop.blockers,
        extraBlockers: () => this.machineBlockers(),
        audio: this.audio,
        toast: (t) => this.hud.toast(t),
      },
      this.scene,
    );
    this.itemsView = items;

    this.registerInteractables();

    this.settings.subscribe((s) => this.applySettings(s));
    this.applySettings(this.settings.get());
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('beforeunload', () => {
      if (!this.discardOnUnload) this.save();
    });
    document.addEventListener('pointerlockchange', () => {
      if (!this.input.locked && this.mode === 'fps' && this.overlay === 'none' && !this.bench.busy) this.setOverlay('pause');
    });
    document.addEventListener('pointerlockerror', () => {
      if (this.overlay === 'none' && this.mode === 'fps') {
        this.setOverlay('pause');
        this.hud.toast('Click Resume to continue');
      }
    });
    this.bench.onLeft = () => {
      this.hud.setModeHint(null);
    };

    this.pause.show(true, false);
    this.loop = new GameLoop(
      (dt) => this.fixedUpdate(dt),
      (dt) => this.frame(dt),
    );
  }

  private itemsView: ItemsView;

  private machineBlockers(): Aabb[] {
    const b = [machineAabb(this.state.bench)];
    if (this.state.bench.panelOff) b.push(panelAabb());
    return b;
  }

  private registerInteractables(): void {
    const toastAction = (text: string) => (): void => this.hud.toast(text);
    const furniture: Record<string, { label: string; run: () => void }> = {
      workbench: { label: 'Work at bench', run: () => this.enterBench() },
      counter: { label: 'Look around', run: toastAction('Customers will queue here soon.') },
      'test-station': { label: 'Inspect', run: toastAction('The test station: monitor, peripherals and network go here.') },
      'shop-computer': { label: 'Use', run: toastAction('The PartPort parts marketplace opens in a later update.') },
      door: { label: 'Open door', run: () => this.openDoor() },
    };
    for (const it of this.shop.interactables) {
      const f = furniture[it.id];
      this.interaction.register({
        id: it.id,
        name: it.name,
        object: it.object,
        range: 2.8,
        modes: ['fps'],
        actions: f ? [{ key: 'E', label: f.label, modes: ['fps'], run: () => { this.events.emit('interact', { id: it.id }); f.run(); } }] : [],
      });
    }
    this.interaction.register({
      id: 'bench-machine',
      name: 'PC case (placeholder)',
      object: this.machine.root,
      range: 20,
      modes: ['bench'],
      actions: [{ key: 'LMB', label: 'Drag to rotate', modes: ['bench'], run: () => undefined, enabled: () => !this.carry.heldState }],
    });
  }

  start(): void {
    this.resize();
    this.loop.start();
  }

  save(): void {
    const pl = this.player;
    this.state.player = { x: pl.position.x, y: 0, z: pl.position.z, yaw: pl.yaw, pitch: pl.pitch };
    this.state.rngState = this.rng.getState();
    saveToSlot(localStorage, 'autosave', this.state);
  }

  // ---- modes & overlays -------------------------------------------------

  private setOverlay(o: Overlay): void {
    this.overlay = o;
    this.pause.show(o === 'pause', this.started);
    this.tablet.show(o === 'tablet');
    if (o !== 'none') {
      if (this.input.locked) document.exitPointerLock();
    } else {
      this.overlayClosedAt = performance.now();
      if (this.mode === 'fps') this.input.requestLock();
    }
  }

  private enterBench(): void {
    if (this.mode !== 'fps' || this.bench.busy || this.overlay !== 'none') return;
    const dx = this.player.position.x - 2.0;
    const dz = this.player.position.z - -3.0;
    if (Math.hypot(dx, dz) > 3.4) {
      this.hud.toast('Walk closer to the workbench');
      return;
    }
    this.player.getPose(this.pPos, this.pQuat);
    this.mode = 'bench';
    this.bench.yaw = 0;
    this.bench.enter(this.pPos, this.pQuat);
    if (this.input.locked) document.exitPointerLock();
    this.audio.whoosh();
    this.hud.setModeHint(BENCH_HINT);
  }

  private leaveBench(): void {
    if (this.mode !== 'bench' || this.bench.transitioning) return;
    this.bench.leave();
    this.mode = 'fps';
    this.input.requestLock();
    this.audio.whoosh();
    this.hud.setModeHint(null);
  }

  private openDoor(): void {
    this.audio.bell();
    this.doorTimer = 2.4;
  }

  private handleGlobalKeys(): void {
    const k = this.input;
    if (k.wasPressed('F3')) this.debug.toggle();
    if (k.wasPressed('Escape')) {
      if (this.overlay === 'pause' && this.started) this.setOverlay('none');
      else if (this.overlay === 'tablet') this.setOverlay('none');
      else if (this.overlay === 'none' && this.mode === 'bench') this.setOverlay('pause');
    }
    if (k.wasPressed('Tab') && this.started) {
      if (this.overlay === 'none') this.setOverlay('tablet');
      else if (this.overlay === 'tablet') this.setOverlay('none');
    }
  }

  // ---- update loops -----------------------------------------------------

  /** Fixed 60 Hz simulation tick (game clock etc.); frozen while the pause menu is open. */
  private fixedUpdate(dt: number): void {
    if (this.overlay === 'pause') return;
    this.state.gameMinutes += dt * GAME_MIN_PER_SEC;
  }

  private frame(dt: number): void {
    const inp = this.input;
    this.handleGlobalKeys();
    const gameplay = this.overlay === 'none';
    const fpsActive = gameplay && this.mode === 'fps' && !this.bench.busy && inp.locked;
    const benchActive = gameplay && this.mode === 'bench' && this.bench.active && !this.bench.transitioning;

    // Player + camera
    this.player.enabled = fpsActive;
    this.player.speedFactor = this.carry.speedFactor;
    if (!this.bench.busy) this.player.update(dt, inp);
    this.player.getPose(this.pPos, this.pQuat);

    if (fpsActive) {
      this.stepAcc += this.player.lastMoved;
      const sprint = inp.isDown('ShiftLeft');
      if (this.stepAcc > (sprint ? 0.62 : 0.78)) {
        this.stepAcc = 0;
        this.audio.footstep(sprint);
      }
    }

    // Bench controller (writes the camera while active)
    const hoverMachine = this.interaction.current?.id === 'bench-machine';
    this.bench.update(dt, inp, this.camera, this.pPos, this.pQuat, benchActive, this.machine, hoverMachine, !!this.carry.heldState);
    this.machine.update(dt);
    this.camera.updateMatrixWorld();

    // Targeting
    const canTarget = fpsActive || benchActive;
    if (canTarget) {
      this.cursor.set(inp.cursorX, inp.cursorY);
      this.interaction.update(this.camera, this.mode === 'fps' ? CENTER : this.cursor, this.mode);
    } else {
      this.interaction.current = null;
    }
    const cur = this.interaction.current;
    this.highlighter.set(cur ? cur.object : null);
    const actions = canTarget ? this.interaction.availableActions(this.mode) : [];
    this.hud.setPrompt(cur && canTarget ? cur.name : null, actions.map((a) => `${a.key} \u2013 ${a.label}`));

    // Actions / keys
    if (canTarget && performance.now() - this.overlayClosedAt > 200) this.handleGameplayKeys();
    if (gameplay && this.started) this.handleToolKeys();

    // Carry
    const viewYaw = this.mode === 'fps' ? this.player.yaw : this.bench.yaw;
    this.carry.update(dt, this.interaction.ray, this.camera, viewYaw, this.mode);
    this.itemsView.update(dt);
    const held = this.carry.heldState;
    const kind = this.carry.heldKind;
    this.hud.setCarryHint(held && kind ? `Q / LMB: place  \u00b7  R: rotate${kind.twoHanded ? '  \u00b7  two-handed, you move slowly' : ''}` : null);

    // World
    this.updateDoor(dt);
    applyDaylight(this.state.gameMinutes, this.shop, this.scene);
    const open = isShopOpen(this.state.gameMinutes);
    if (open !== this.lastOpen) {
      this.lastOpen = open;
      this.hud.toast(open ? 'The shop is now OPEN' : 'The shop is now CLOSED');
      if (open) this.audio.bell();
    }
    this.hud.setStatus(this.state.money, formatClock(this.state.gameMinutes), dayNumber(this.state.gameMinutes), open);
    this.hud.setCrosshair(this.mode === 'fps' && gameplay && !this.bench.busy);

    this.renderer.render(this.scene, this.camera);
    this.debug.update(this.loop.fps, this.renderer);

    this.autosaveTimer += dt;
    if (this.autosaveTimer > 30) {
      this.autosaveTimer = 0;
      this.save();
    }
    this.input.endFrame();
    if (!this.ready) {
      this.ready = true;
      window.__game = { ready: true, game: this };
    }
  }

  private handleGameplayKeys(): void {
    const k = this.input;
    const mode = this.mode;
    if (k.wasPressed('KeyR')) this.carry.rotate();
    if (k.wasPressed('KeyQ') && this.carry.heldState) this.carry.tryPlace();
    if (k.wasPressed(KEY_CODES.LMB)) {
      if (this.carry.heldState) this.carry.tryPlace();
      else this.interaction.trigger('LMB', mode);
    }
    if (k.wasPressed(KEY_CODES.E)) this.interaction.trigger('E', mode);
    if (k.wasPressed(KEY_CODES.RMB)) this.interaction.trigger('RMB', mode);
    if (k.wasPressed('Space')) {
      if (mode === 'fps') this.enterBench();
      else this.leaveBench();
    }
    if (k.wasPressed('F4')) {
      this.state.gameMinutes += 60;
      this.hud.toast('Debug: +1 hour');
    }
  }

  private handleToolKeys(): void {
    for (let i = 0; i < TOOLS.length; i++) if (this.input.wasPressed(`Digit${i + 1}`)) this.hotbar.select(i);
    if (this.mode === 'fps' && this.input.locked && this.input.wheel !== 0) this.hotbar.cycle(this.input.wheel > 0 ? 1 : -1);
  }

  private updateDoor(dt: number): void {
    this.doorTimer = Math.max(0, this.doorTimer - dt);
    const target = this.doorTimer > 0 ? 1.25 : 0;
    this.doorAngle += (target - this.doorAngle) * (1 - Math.exp(-5 * dt));
    this.shop.doorPivot.rotation.y = this.doorAngle;
  }

  private applySettings(s: Settings): void {
    const q = QUALITY[s.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pixelRatioCap) * s.renderScale);
    this.shop.sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    this.shop.sun.shadow.map?.dispose();
    this.shop.sun.shadow.map = null;
    this.camera.fov = s.fov;
    this.camera.updateProjectionMatrix();
    this.player.sensitivity = s.mouseSensitivity;
    this.player.invertY = s.invertY;
    this.audio.setSettings(s);
    this.resize();
  }

  private resize(): void {
    const w = this.root.clientWidth || window.innerWidth;
    const h = this.root.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  // ---- hooks for automated tests (smoke test) ---------------------------
  testApi = {
    teleport: (x: number, z: number, yaw: number, pitch: number): void => {
      this.player.position.set(x, 0, z);
      this.player.yaw = yaw;
      this.player.pitch = pitch;
    },
    start: (): void => {
      this.started = true;
      this.pause.show(false, true);
      this.overlay = 'none';
      this.input.locked = true; // pretend pointer lock (headless browsers cannot lock)
    },
    setTime: (minutes: number): void => {
      this.state.gameMinutes = minutes;
    },
    overlay: (o: Overlay): void => this.setOverlay(o),
    togglePanel: (): void => this.machine.togglePanel(),
    toggleLaid: (): void => this.machine.toggleLaid(),
    items: (): SaveGame['items'] => this.state.items,
    pickUp: (id: string): void => this.carry.pickUp(id),
    enterBench: (): void => this.enterBench(),
    leaveBench: (): void => {
      this.bench.active = false;
      this.bench.transitioning = false;
      this.mode = 'fps';
      this.hud.setModeHint(null);
    },
    benchBusy: (): boolean => this.bench.busy,
    held: (): string | null => this.state.heldId,
    place: (): boolean => this.carry.tryPlace(),
  };
}

declare global {
  interface Window {
    __game?: { ready: boolean; game: Game };
  }
}
