import * as THREE from 'three';
import { EventBus } from '../sim/core/events';
import { Rng } from '../sim/core/rng';
import { loadFromSlot, newGame, saveToSlot, type SaveGame } from '../sim/core/save';
import { SettingsStore, type Quality, type Settings } from '../settings';
import { DebugOverlay } from '../ui/debug';
import { Hud } from '../ui/hud';
import { Input } from './input';
import { InteractionSystem } from './interaction';
import { GameLoop } from './loop';
import { PlayerController } from './player';
import { buildShop } from './shop';

export interface GameEvents {
  interact: { id: string };
}

const QUALITY: Record<Quality, { shadowMap: number; pixelRatioCap: number }> = {
  low: { shadowMap: 1024, pixelRatioCap: 1 },
  medium: { shadowMap: 2048, pixelRatioCap: 1.5 },
  high: { shadowMap: 4096, pixelRatioCap: 2 },
};

/** Minutes of game time per real second (1 real minute = 12 game minutes). */
const GAME_MIN_PER_SEC = 0.2;

export class Game {
  ready = false;
  readonly events = new EventBus<GameEvents>();
  readonly settings = new SettingsStore(localStorage);
  state: SaveGame;
  rng: Rng;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private input: Input;
  private player: PlayerController;
  private interaction = new InteractionSystem();
  private hud: Hud;
  private debug: DebugOverlay;
  private loop: GameLoop;
  private sun: THREE.DirectionalLight;
  private autosaveTimer = 0;

  constructor(private root: HTMLElement) {
    const saved = loadFromSlot(localStorage, 'autosave');
    this.state = saved ?? newGame(Date.now() >>> 0);
    this.rng = new Rng(this.state.rngState);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    root.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x14161b);
    this.camera = new THREE.PerspectiveCamera(this.settings.get().fov, 1, 0.05, 60);

    const shop = buildShop();
    this.scene.add(shop.group);
    this.sun = shop.sun;

    this.input = new Input(this.renderer.domElement);
    this.player = new PlayerController(this.camera, shop.colliders);
    const p = this.state.player;
    this.player.position.set(p.x, 0, p.z);
    this.player.yaw = p.yaw;
    this.player.pitch = p.pitch;

    this.hud = new Hud(root, () => this.input.requestLock());
    this.debug = new DebugOverlay(root);

    for (const it of shop.interactables) {
      this.interaction.register({
        id: it.id,
        object: it.object,
        prompt: it.prompt,
        range: 2.6,
        onInteract: () => this.events.emit('interact', { id: it.id }),
      });
    }
    // Phase 0 placeholder reaction; real behaviour comes in Phase 1.
    this.events.on('interact', ({ id }) => {
      console.info(`[interact] ${id}`);
      this.hud.toast(`Interacted: ${id}`);
    });

    this.settings.subscribe((s) => this.applySettings(s));
    this.applySettings(this.settings.get());
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('beforeunload', () => this.save());
    document.addEventListener('pointerlockchange', () => this.hud.showOverlay(!this.input.locked));

    this.loop = new GameLoop(
      (dt) => this.fixedUpdate(dt),
      (dt) => this.frame(dt),
    );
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

  private applySettings(s: Settings): void {
    const q = QUALITY[s.quality];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, q.pixelRatioCap) * s.renderScale);
    this.sun.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.camera.fov = s.fov;
    this.camera.updateProjectionMatrix();
    this.player.sensitivity = s.mouseSensitivity;
    this.player.invertY = s.invertY;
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

  /** Fixed 60 Hz simulation tick (game clock etc.). */
  private fixedUpdate(dt: number): void {
    this.state.gameMinutes += dt * GAME_MIN_PER_SEC;
  }

  private frame(dt: number): void {
    if (this.input.wasPressed('F3')) this.debug.toggle();
    this.player.update(dt, this.input);
    this.interaction.update(this.camera);
    const cur = this.interaction.current;
    this.hud.setPrompt(cur && this.input.locked ? `E \u2013 ${cur.prompt}` : null);
    if (this.input.locked && this.input.wasPressed('KeyE')) this.interaction.interact();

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
}

declare global {
  interface Window {
    __game?: { ready: boolean; game: Game };
  }
}
