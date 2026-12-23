import * as THREE from 'three';
import { Gfx, studioEnvironment } from './gfx';
import { ALL_ITEM_KINDS } from '../data/items';
import { PARTS, getPart } from '../data/parts';
import { TOOLS } from '../data/tools';
import { dayNumber, formatClock, isShopOpen } from '../sim/core/time';
import { EventBus } from '../sim/core/events';
import { Rng } from '../sim/core/rng';
import { deserialize, loadFromSlot, newGame, saveToSlot, serialize, type SaveGame } from '../sim/core/save';
import { buildReport, panelLocked, setFastener as simSetFastener } from '../sim/machine/machine';
import type { HotbarTool } from '../sim/machine/types';
import { newPartInstance } from '../sim/parts/instance';
import { repairFault } from '../sim/jobs/jobs';
import { newMachine } from '../sim/machine/machine';
import { bootDriveOf, okSw } from '../sim/software/software';
import { tidiness } from '../sim/machine/tidy';
import { machineAabb, panelAabb } from '../sim/world/bench';
import type { Aabb } from '../sim/world/placement';
import { SettingsStore, type Quality, type Settings } from '../settings';
import { DebugOverlay } from '../ui/debug';
import { Hotbar } from '../ui/hotbar';
import { Hud } from '../ui/hud';
import { CrateOverlay } from '../ui/crate';
import { Minigames } from '../ui/minigames';
import { PauseMenu } from '../ui/pause';
import { RigWorld } from './rigWorld';
import { MonitorApp } from '../ui/monitorApp';
import { RETURN_WINDOW_MIN, SELLERS, dayOf, dueOrders, listingsFor, placeOrder, returnOrder, sellPart, sellValue, unpack, type Listing } from '../sim/market/market';
import { isSameModel, pcRef, unfitReason, type PcRef } from '../sim/machine/fits';
import { buildRows } from '../sim/market/storefront';
import { PartPortStore } from '../ui/partport';
import type { OfferRow } from '../ui/partportPages';
import { PartThumbs } from './partThumbs';
import { objectiveInfo } from '../sim/progress/tutorial';
import { buyItem, buyPerk, dailyUpkeep, effects, perkPoints, price } from '../sim/progress/progress';
import { PERKS, SHOP_ITEMS, BRANCH_LABEL } from '../data/perks';
import { level as levelOf } from '../sim/jobs/jobs';
import { CustomerDialog } from '../ui/customerDialog';
import { Tablet } from '../ui/tablet';
import { AudioManager } from './audio';
import { BenchMachine } from './benchMachine';
import { BuildController, type Hover } from './buildController';
import { BuildView } from './buildView';
import { CRATE, buildCrate } from './crateModel';
import { KIT, TestKitBox } from './testKitBox';
import { boardLight } from '../sim/diag/senses';
import type { FaultId } from '../data/faults';
import { PartModels } from './models';
import { RigController } from './rigController';
import { autoCable } from '../sim/machine/ports';
import { CarryController } from './carry';
import { applyDaylight } from './daynight';
import { Highlighter } from './highlight';
import { Input } from './input';
import { InteractionSystem, KEY_CODES, type Mode } from './interaction';
import { JobController } from './jobController';
import { ItemsView } from './itemsView';
import { GameLoop } from './loop';
import { PlayerController } from './player';
import '../data/devices';
import { readFlags } from '../flags';
import { availableDevices } from '../sim/devices/device';
import type { DeviceState } from '../sim/devices/types';
import { renderDeviceLab } from '../ui/deviceLab';
import { buildShop, type Shop } from './shop';
import { BenchController } from './workbench';

export interface GameEvents {
  interact: { id: string };
}

type Overlay = 'none' | 'pause' | 'tablet' | 'crate' | 'dialog' | 'monitor' | 'store';

const QUALITY: Record<Quality, { shadowMap: number; pixelRatioCap: number; ao: boolean }> = {
  low: { shadowMap: 1024, pixelRatioCap: 1, ao: false },
  medium: { shadowMap: 2048, pixelRatioCap: 1.5, ao: true },
  high: { shadowMap: 4096, pixelRatioCap: 2, ao: true },
};

/** Minutes of game time per real second (1 real minute = 12 game minutes). */
const GAME_MIN_PER_SEC = 0.2;
const CENTER = new THREE.Vector2(0, 0);
const BENCH_KEYS: [string, string][] = [
  ['C', 'Change view (inside / behind the board / front / rear)'],
  ['RMB', 'Orbit the camera'],
  ['Wheel', 'Zoom'],
  ['LMB', 'Drag: rotate PC \u00b7 Click: buttons, plug cables \u00b7 Hold: screws'],
  ['Q E', 'Turn the PC left / right (hold)'],
  ['T', 'Turn PC around'],
  ['F', 'Lay the PC down'],
  ['X', 'Side panel on / off (the side you look at)'],
  ['V', 'Tie down all cables'],
  ['B', 'Swap the part you point at for a test part (and back)'],
  ['G', 'Put the cable in your hand away'],
  ['Space', 'Back to the shop'],
];

export class Game {
  ready = false;
  readonly events = new EventBus<GameEvents>();
  readonly settings = new SettingsStore(localStorage);
  state: SaveGame;
  rng: Rng;
  mode: Mode = 'fps';
  overlay: Overlay = 'pause';
  /** After Esc closes the pause menu the browser may drop or refuse the mouse lock for a moment: do not reopen the menu until then. */
  private resumeUntil = 0;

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
  private models = new PartModels();
  private buildView!: BuildView;
  private build!: BuildController;
  private crate!: CrateOverlay;
  private rig!: RigController;
  private jobs!: JobController;
  private monitor!: MonitorApp;
  private atComputer = false;
  private lastDay = 1;
  private hover: Hover | null = null;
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
  private gfx: Gfx;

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
    this.scene.environment = studioEnvironment(this.renderer);
    this.gfx = new Gfx(this.renderer, this.scene, this.camera);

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
      if (TOOLS[i]?.id === 'esd') {
        this.state.esdOn = !this.state.esdOn;
        this.hud.toast(this.state.esdOn ? 'ESD strap on: static is no problem now' : 'ESD strap off');
        this.audio.uiClick();
        this.hotbar.select(this.state.toolIndex, true);
        return;
      }
      this.state.toolIndex = i;
      this.audio.uiClick();
    });
    this.hotbar.select(this.state.toolIndex, true);
    const dialog = new CustomerDialog(root);
    this.tablet = new Tablet(root, () => this.state.notes, (t) => (this.state.notes = t), () => this.audio.uiClick(), () => this.buildLines(), {
      job: () => this.state.job,
      stats: () => this.jobs.stats(),
      sendQuote: (q) => this.jobs.sendQuote(q),
      notify: () => this.jobs.notify(),
      skip: () => this.jobs.skip(),
      hints: () => this.settings.get().hints,
      hintCharges: () => this.state.hintCharges,
      useHint: () => this.jobs.useHint(),
      hintFaults: () => this.jobs.hintFaults(),
    }, {
      info: () => ({
        points: perkPoints(this.state),
        level: levelOf(this.state.xp),
        money: this.state.money,
        atComputer: this.atComputer,
        perks: PERKS.map((p) => ({ id: p.id, branch: BRANCH_LABEL[p.branch], name: p.name, desc: p.desc, level: p.level, owned: this.state.perks.includes(p.id) })),
        items: SHOP_ITEMS.map((i) => ({ id: i.id, kind: i.kind, name: i.name, desc: i.desc, price: price(this.state, i), level: i.level, owned: i.kind !== 'supply' && this.state.owned.includes(i.id) })),
      }),
      buyPerk: (id) => buyPerk(this.state, id),
      buyItem: (id) => buyItem(this.state, id),
    }, { open: () => this.openStore(false) });
    const offerRow = (l: Listing): OfferRow => ({ id: l.id, partId: l.partId, seller: l.seller.name, kind: l.seller.kind, rating: l.seller.rating, grade: l.grade, price: Math.round(l.price * effects(this.state).priceMul), hours: l.hours, reviews: l.reviews });
    const thumbs = new PartThumbs(this.models);
    this.store = new PartPortStore(root, {
      money: () => this.state.money,
      atComputer: () => this.atComputer,
      rows: () => {
        const pc = this.benchPc();
        return buildRows(dayOf(this.state.gameMinutes), effects(this.state).priceMul).map((r) => (pc ? { ...r, unfit: unfitReason(getPart(r.id), pc), same: isSameModel(getPart(r.id), pc) } : r));
      },
      pcName: () => {
        const pc = this.benchPc();
        return pc ? (pc.case?.name ?? 'your PC') : null;
      },
      offers: (partId) => listingsFor(dayOf(this.state.gameMinutes), partId).map(offerRow),
      offer: (id) => {
        const [day, partId] = id.split(':');
        return Number(day) === dayOf(this.state.gameMinutes) && partId ? (listingsFor(Number(day), partId).map(offerRow).find((o) => o.id === id) ?? null) : null;
      },
      thumb: (partId) => thumbs.get(getPart(partId)),
      buy: (id) => placeOrder(this.state, id, this.rng).msg,
      orders: () =>
        this.state.orders.slice().reverse().map((o) => ({
          id: o.id,
          name: getPart(o.partId).name,
          partId: o.partId,
          seller: SELLERS.find((x) => x.id === o.seller)?.name ?? o.seller,
          price: o.price,
          status: o.status,
          eta: `${Math.max(1, Math.ceil((o.readyAt - this.state.gameMinutes) / 60))} h`,
          canReturn: (o.status === 'arrived' || o.status === 'unpacked') && this.state.gameMinutes <= o.readyAt + RETURN_WINDOW_MIN,
        })),
      returnOrder: (id) => {
        const res = returnOrder(this.state, id, new Set(this.state.items.map((i) => i.id)));
        for (const rid of res.remove) this.carry.removeItem(rid);
        return res.msg;
      },
      sellables: () =>
        this.state.items
          .filter((i) => this.state.parts[i.id] && i.id !== this.state.heldId)
          .map((i) => {
            const inst = this.state.parts[i.id]!;
            return { uid: i.id, name: getPart(inst.defId).name, value: sellValue(inst), note: `${inst.origin === 'used' ? 'Used' : 'Looks new'} \u00b7 condition ${Math.round(inst.condition * 100)} %` };
          }),
      sell: (uid) => {
        const res = sellPart(this.state, uid);
        if (res.ok) this.carry.removeItem(uid);
        return res.msg;
      },
      supplies: () => SHOP_ITEMS.map((i) => ({ id: i.id, kind: i.kind, name: i.name, desc: i.desc, price: price(this.state, i), level: i.level, owned: i.kind !== 'supply' && this.state.owned.includes(i.id) })),
      buySupply: (id) => buyItem(this.state, id),
      click: () => this.audio.uiClick(),
      close: () => this.setOverlay('none'),
    });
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
      onExport: () => {
        this.save();
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([serialize(this.state)], { type: 'application/json' }));
        a.download = `bolt-and-byte-day${dayNumber(this.state.gameMinutes)}.json`;
        a.click();
        URL.revokeObjectURL(a.href);
        this.hud.toast('Save exported');
      },
      onImport: (json) => {
        try {
          const s = deserialize(json);
          saveToSlot(localStorage, 'autosave', s);
          this.discardOnUnload = true;
          location.reload();
        } catch {
          this.hud.toast('That file is not a valid save');
        }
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
    const items = new ItemsView(ALL_ITEM_KINDS, (k) => (PARTS[k] ? this.models.get(PARTS[k]) : null));
    this.machine = new BenchMachine(this.state.bench);
    this.scene.add(this.machine.root);
    const crateMesh = buildCrate();
    this.scene.add(crateMesh);
    this.shop.colliders.push({ minX: CRATE.x - CRATE.w / 2, maxX: CRATE.x + CRATE.w / 2, minZ: CRATE.z - CRATE.d / 2, maxZ: CRATE.z + CRATE.d / 2 });
    this.shop.blockers.push({ min: { x: CRATE.x - CRATE.w / 2, y: 0, z: CRATE.z - CRATE.d / 2 }, max: { x: CRATE.x + CRATE.w / 2, y: CRATE.h, z: CRATE.z + CRATE.d / 2 } });
    this.carry = new CarryController(
      {
        state: this.state,
        items,
        interaction: this.interaction,
        kinds: ALL_ITEM_KINDS,
        surfaces: this.shop.surfaces,
        staticBlockers: this.shop.blockers,
        extraBlockers: () => this.machineBlockers(),
        audio: this.audio,
        toast: (t) => this.hud.toast(t),
      },
      this.scene,
    );
    this.itemsView = items;
    this.kitBox = new TestKitBox(this.models);
    this.scene.add(this.kitBox.root);
    this.shop.blockers.push({ min: { x: KIT.x - KIT.w / 2, y: KIT.y, z: KIT.z - KIT.d / 2 }, max: { x: KIT.x + KIT.w / 2, y: KIT.y + KIT.h, z: KIT.z + KIT.d / 2 } });
    this.buildView = new BuildView(this.models, this.machine);
    const ring = document.createElement('div');
    ring.className = 'screw-ring';
    ring.hidden = true;
    root.appendChild(ring);
    const mg = new Minigames(root, (k) => (k === 'bad' ? this.audio.error() : k === 'tick' ? this.audio.screwTick() : this.audio.seat()));
    this.build = new BuildController({
      state: this.state,
      machine: this.machine,
      view: this.buildView,
      carry: this.carry,
      audio: this.audio,
      mg,
      toast: (t) => this.hud.toast(t),
      screwHints: () => this.settings.get().screwHints,
      minigameMode: () => this.settings.get().minigames,
      ring,
      rng: this.rng,
      fx: () => effects(this.state),
      notice: (slot) => this.rig?.oddAt(slot) ?? (slot === 'mobo' && this.rig?.on ? (boardLight(this.rig.res)?.text ?? null) : null),
      onChange: () => this.rig?.hardwareChanged(),
    });
    this.rig = new RigController({ state: this.state, view: this.buildView, audio: this.audio, toast: (t) => this.hud.toast(t), hints: () => this.settings.get().hints !== 'off' });
    this.rigWorld = new RigWorld({ state: this.state, interaction: this.interaction, carry: this.carry, machine: this.machine, rig: this.rig, audio: this.audio, toast: (t) => this.hud.toast(t), camera: this.camera, openMonitor: () => this.setOverlay('monitor'), innerCable: () => this.build.heldCable !== null });
    this.scene.add(this.rigWorld.root);
    this.rig.syncWiring();
    this.monitor = new MonitorApp(root, {
      snapshot: () => ({ rig: this.state.rig, res: this.rig.res, on: this.rig.on, t: this.rig.t, m: this.state.build, parts: this.state.parts, biosLines: this.rig.biosLines(), stressRunning: this.rig.stressRunning }),
      setRig: (p) => this.rig.setRig(p),
      power: () => this.rig.press(),
      stress: () => this.rig.runStress(),
      changed: () => this.rig.refresh(),
      click: () => this.audio.uiClick(),
      close: () => this.setOverlay('none'),
    });
    // Feature-flagged proof of concept: a second device type (see docs/EXTENDING.md).
    const labHolder: { dev: DeviceState | null } = { dev: null };
    for (const type of availableDevices(readFlags(localStorage, location.search))) this.tablet.setExtraTab('Console (beta)', (body) => renderDeviceLab(body, type, labHolder));
    this.crate = new CrateOverlay(root, (id) => this.takePart(id), () => this.benchPc());
    const testPc = readFlags(localStorage, location.search).testPc;
    this.jobs = new JobController({
      testPc: () => testPc,
      state: this.state,
      rng: this.rng,
      scene: this.scene,
      interaction: this.interaction,
      carry: this.carry,
      dialog,
      audio: this.audio,
      toast: (t) => this.hud.toast(t),
      fx: () => effects(this.state),
      reloadBench: () => {
        this.build.reload();
        this.rig.hardwareChanged();
      },
      dialogOpen: (open) => this.setOverlay(open ? 'dialog' : 'none'),
    });
    this.registerInteractables(crateMesh);

    this.settings.subscribe((s) => this.applySettings(s));
    this.applySettings(this.settings.get());
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('beforeunload', () => {
      if (!this.discardOnUnload) this.save();
    });
    document.addEventListener('pointerlockchange', () => {
      if (performance.now() < this.resumeUntil) return;
      if (!this.input.locked && this.mode === 'fps' && this.overlay === 'none' && !this.bench.busy) this.setOverlay('pause');
    });
    // Browsers refuse to re-capture the mouse right after Esc: a click gives it back
    window.addEventListener('mousedown', () => {
      if (this.started && this.overlay === 'none' && this.mode === 'fps' && !this.input.locked && !this.bench.busy) this.input.requestLock();
    });
    document.addEventListener('pointerlockerror', () => {
      if (performance.now() < this.resumeUntil) {
        this.hud.toast('Click anywhere to keep playing');
        return;
      }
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
  private kitBox: TestKitBox;
  private rigWorld!: RigWorld;
  private store!: PartPortStore;

  private machineBlockers(): Aabb[] {
    if (!this.machine.caseDef) return [];
    const b = [machineAabb(this.state.bench, this.machine.dims)];
    if (this.state.bench.panelOff) b.push(panelAabb(this.machine.dims));
    return b;
  }

  private toolId(): HotbarTool {
    return (TOOLS[this.hotbar.selected]?.id ?? 'hand') as HotbarTool;
  }

  private buildLines(): { level: 'ok' | 'issue' | 'blocked'; text: string }[] {
    const m = this.state.build;
    if (!m.caseUid) return [];
    const r = buildReport(m, this.state.parts);
    const out: { level: 'ok' | 'issue' | 'blocked'; text: string }[] = [{ level: 'ok', text: `${r.mounted} part(s) installed${r.unsecured ? `, ${r.unsecured} screw(s) missing` : ''}${panelLocked(m) ? ' \u00b7 side panel locked' : ''}` }];
    out.push(...r.issues);
    out.push({ level: this.state.esdOn ? 'ok' : 'issue', text: `ESD strap: ${this.state.esdOn ? 'on' : 'off (key 7 puts it on; touching CPU, RAM, GPU or board without it risks a static zap)'}` });
    out.push({ level: tidiness(m) >= 60 ? 'ok' : 'issue', text: `Cable tidiness: ${tidiness(m)}/100 (V at the open PC ties all cables; ${this.state.ties} ties left)` });
    const bin = Object.entries(this.state.screwBin).map(([k, v]) => `${k} ${v}`).join(' \u00b7 ');
    out.push({ level: 'ok', text: `Screw bin: ${bin}` });
    return out;
  }

  /** What the PC on the workbench consists of (for "does it fit?"). */
  private benchPc(): PcRef | null {
    const job = this.state.job;
    return pcRef(this.state.build, this.state.parts, job && job.state !== 'offered' ? job.uids : []);
  }

  /** Take a part from the free crate into the hands. */
  takePart(defId: string): void {
    if (this.state.heldId) {
      this.hud.toast('Your hands are full - put the current item down first');
      return;
    }
    const uid = `p${this.state.nextId++}`;
    this.state.parts[uid] = newPartInstance(uid, defId);
    this.carry.addItem({ id: uid, kind: defId, x: CRATE.x, y: 0.7, z: CRATE.z, rotY: 0 }, true);
    this.audio.clack(0.4);
    this.hud.toast(`Took ${getPart(defId).name}`);
    this.setOverlay('none');
  }

  private registerInteractables(crateMesh: THREE.Object3D): void {
    const toastAction = (text: string) => (): void => this.hud.toast(text);
    const furniture: Record<string, { label: string; run: () => void }> = {
      workbench: { label: 'Work at bench', run: () => this.enterBench() },
      counter: { label: 'Look around', run: toastAction('Customers will queue here soon.') },
      'test-station': { label: 'Inspect', run: toastAction('The test station: monitor, peripherals and network go here.') },
      'shop-computer': { label: 'Use', run: () => this.openShop() },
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
      id: 'parts-crate',
      name: 'Parts crate',
      object: crateMesh,
      range: 2.8,
      modes: ['fps'],
      actions: [{ key: 'E', label: 'Open crate', modes: ['fps'], run: () => this.setOverlay('crate') }],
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
    if (o !== 'tablet' && o !== 'store') this.atComputer = false;
    this.tablet.show(o === 'tablet');
    this.store.show(o === 'store');
    this.crate.show(o === 'crate');
    this.monitor.show(o === 'monitor');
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
    this.bench.onHint = (t) => this.hud.toast(t);
    this.bench.enter(this.pPos, this.pQuat);
    if (this.input.locked) document.exitPointerLock();
    this.audio.whoosh();
    this.hud.setModeHint('Workbench', BENCH_KEYS);
  }

  private leaveBench(): void {
    if (this.mode !== 'bench' || this.bench.transitioning) return;
    this.bench.leave();
    this.mode = 'fps';
    this.input.requestLock();
    this.audio.whoosh();
    this.hud.setModeHint(null);
  }

  private openShop(): void {
    this.openStore(true);
  }

  private openStore(atComputer: boolean): void {
    this.atComputer = atComputer;
    this.setOverlay('store');
  }

  private openDoor(): void {
    this.audio.bell();
    this.doorTimer = 2.4;
  }

  private handleGlobalKeys(): void {
    const k = this.input;
    if (k.wasPressed('F3')) this.debug.toggle();
    if (k.wasPressed('Escape')) {
      if (this.overlay === 'pause' && this.started) {
        this.resumeUntil = performance.now() + 2500;
        this.setOverlay('none');
      }
      else if (this.overlay === 'dialog') this.jobs.cancelDialog();
      else if (this.overlay === 'tablet' || this.overlay === 'crate' || this.overlay === 'monitor' || this.overlay === 'store') this.setOverlay('none');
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
    this.jobs?.update(dt);
    this.dayTick();
    this.deliveryTick();
  }

  /** Orders whose time has come show up as boxes at the delivery spot by the door. */
  private deliveryTick(): void {
    if (this.state.orders.length === 0) return;
    for (const o of dueOrders(this.state)) {
      const n = this.state.items.filter((i) => i.id.startsWith('box:')).length;
      this.carry.addItem({ id: `box:${o.id}`, kind: 'delivery-box', x: 1.0 + (n % 3) * 0.55, y: 0, z: 5.25 - Math.floor(n / 3) * 0.4, rotY: 0 });
      o.status = 'arrived';
      this.audio.bell();
      this.hud.toast(`A delivery arrived: ${getPart(o.partId).name}`);
    }
  }

  /** F while carrying a delivery box: open it. */
  private openBox(): void {
    const id = this.state.heldId;
    if (!id?.startsWith('box:')) return;
    const inst = unpack(this.state, id.slice(4), () => `p${this.state.nextId++}`);
    if (!inst) return this.hud.toast('This box is empty.');
    this.carry.removeItem(id);
    this.carry.addItem({ id: inst.uid, kind: inst.defId, x: this.player.position.x, y: 0.7, z: this.player.position.z, rotY: 0 }, true);
    this.audio.clack(0.5);
    this.hud.toast(`Unboxed: ${getPart(inst.defId).name}${inst.origin === 'used' ? ' (used)' : ''}`);
  }

  /** Rent, morning restock and an autosave at every new game day. */
  private dayTick(): void {
    const day = dayNumber(this.state.gameMinutes);
    if (day === this.lastDay) return;
    this.lastDay = day;
    const msg = dailyUpkeep(this.state, day);
    if (msg) this.hud.toast(msg);
    this.save();
  }

  private frame(dt: number): void {
    const inp = this.input;
    this.handleGlobalKeys();
    const gameplay = this.overlay === 'none';
    const fpsActive = gameplay && this.mode === 'fps' && !this.bench.busy && inp.locked;
    const benchActive = gameplay && this.mode === 'bench' && this.bench.active && !this.bench.transitioning && !this.build.busy;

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
    const hoverMachine = this.hover?.hit.kind === 'shell';
    this.bench.update(dt, inp, this.camera, this.pPos, this.pQuat, benchActive, this.machine, hoverMachine, !!this.carry.heldState);
    this.machine.update(dt);
    this.camera.updateMatrixWorld();

    // Targeting
    const canTarget = fpsActive || benchActive;
    const tool = this.toolId();
    this.build.sync(tool);
    this.buildView.tick(dt);
    this.monitor.tick();
    this.audio.nearPc = Math.max(0.12, Math.min(1, 1.35 - this.camera.position.distanceTo(this.machine.root.position) / 4.5));
    this.kitBox.update(this.state.build);
    this.rig.update(dt);
    this.rigWorld.update(dt);
    let bh: Hover | null = null;
    if (canTarget) {
      this.cursor.set(inp.cursorX, inp.cursorY);
      this.interaction.update(this.camera, this.mode === 'fps' ? CENTER : this.cursor, this.mode);
      if (this.mode === 'bench') {
        bh = this.build.hover(this.interaction.ray, tool);
        if (bh && this.interaction.current && this.interaction.currentDist < bh.hit.dist) {
          bh = null;
          this.buildView.hideGhost();
        }
      }
    } else {
      this.interaction.current = null;
      this.buildView.hideGhost();
    }
    this.hover = bh;
    this.build.followCursor(this.interaction.ray, bh);
    const cur = this.interaction.current;
    this.highlighter.set(bh ? bh.object : cur ? cur.object : null);
    const actions = canTarget ? this.interaction.availableActions(this.mode) : [];
    if (bh) this.hud.setPrompt(bh.name, bh.lines);
    else this.hud.setPrompt(cur && canTarget ? cur.name : null, actions.map((a) => `${a.key} \u2013 ${a.label}`));
    const w = this.root.clientWidth || window.innerWidth;
    const hgt = this.root.clientHeight || window.innerHeight;
    this.build.holdUpdate(dt, benchActive && inp.isDown('Mouse0'), bh, tool, { x: ((inp.cursorX + 1) / 2) * w, y: ((1 - inp.cursorY) / 2) * hgt });

    // Actions / keys
    if (canTarget && performance.now() - this.overlayClosedAt > 200) this.handleGameplayKeys(dt);
    if (gameplay && this.started) this.handleToolKeys();

    // Carry
    const viewYaw = this.mode === 'fps' ? this.player.yaw : this.bench.yaw;
    this.carry.update(dt, this.interaction.ray, this.camera, viewYaw, this.mode);
    this.itemsView.update(dt);
    const held = this.carry.heldState;
    const kind = this.carry.heldKind;
    this.hud.setCarryHint(this.holdingCable ? 'Click a glowing port for the other end  \u00b7  G: put the cable away' : held && kind ? `${held.id.startsWith('box:') ? 'F: open the box  \u00b7  ' : ''}Q / LMB: place  \u00b7  R: rotate${kind.twoHanded ? '  \u00b7  two-handed, you move slowly' : ''}` : null);

    // World
    this.updateDoor(dt);
    applyDaylight(this.state.gameMinutes, this.shop, this.scene);
    const open = isShopOpen(this.state.gameMinutes);
    if (open !== this.lastOpen) {
      this.lastOpen = open;
      this.hud.toast(open ? 'The shop is now OPEN' : 'The shop is now CLOSED');
      if (open) this.audio.bell();
    }
    this.hud.setObjective(this.settings.get().tutorial && this.started && this.overlay === 'none' ? objectiveInfo(this.state, open) : null);
    this.hud.setStatus(this.state.money, formatClock(this.state.gameMinutes), dayNumber(this.state.gameMinutes), open);
    this.hud.setCrosshair(this.mode === 'fps' && gameplay && !this.bench.busy);

    this.gfx.render();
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

  /** LMB also works on ports and the USB drawer (same as E). */
  private cableTarget(): boolean {
    const id = this.interaction.current?.id ?? '';
    return (id.startsWith('port:') || id.startsWith('disp:')) && this.interaction.availableActions(this.mode).some((a) => a.key === 'E');
  }

  /** Physical buttons (case power, PSU rocker, monitor bezel) are clicked with the left mouse button. */
  private buttonTarget(): boolean {
    const id = this.interaction.current?.id ?? '';
    return (id === 'pc-power-btn' || id === 'pc-psu-switch' || id === 'mon-power') && this.interaction.availableActions(this.mode).some((a) => a.key === 'LMB');
  }

  /** X works on the panel under the cursor, otherwise on the side that faces the camera. */
  private sideToToggle(): 'left' | 'back' {
    const h = this.hover?.hit;
    if (h?.kind === 'shell' && h.id !== 'shell') return h.id;
    return this.machine.sideFacing(this.camera.position);
  }

  /** A cable end hangs on the cursor (inside or outside the PC): Q / E only turn the PC then. */
  private get holdingCable(): boolean {
    return this.build.heldCable !== null || this.rigWorld.holdingCable;
  }

  private handleGameplayKeys(dt: number): void {
    const k = this.input;
    const mode = this.mode;
    // Workbench: hold Q / E to turn the PC (E keeps its other jobs when pointing at a cable, the board or a removable case)
    if (mode === 'bench' && (!this.carry.heldState || !!this.build.heldCable) && !this.build.busy) {
      const eBusy = !this.holdingCable && !!this.hover && this.build.hasSecondary(this.hover);
      const turn = (k.isDown('KeyE') && !eBusy ? 1 : 0) - (k.isDown('KeyQ') ? 1 : 0);
      if (turn) this.machine.rotateBy(turn * dt * 1.8);
    }
    if (k.wasPressed('KeyR')) this.carry.rotate();
    if (k.wasPressed('KeyF') && mode === 'fps') this.openBox();
    if (k.wasPressed('KeyG') && (this.build.dropCable() || this.rigWorld.dropCable())) this.hud.toast('Cable put away');
    if (k.wasPressed('KeyQ') && this.carry.heldState) this.carry.tryPlace();
    if (k.wasPressed(KEY_CODES.LMB)) {
      if (this.buttonTarget()) this.interaction.trigger('LMB', mode);
      else if (this.rigWorld.holdingCable && mode === 'bench' && this.hover) {
        if (this.hover.hit.kind !== 'shell') this.hud.toast('This cable goes into a glowing port outside the PC (G puts it away)');
      } else if (mode === 'bench' && this.hover && this.build.press(this.hover)) {
        /* handled by the build logic */
      } else if (this.cableTarget()) this.interaction.trigger('E', mode);
      else if (this.carry.heldState) this.carry.tryPlace();
      else this.interaction.trigger('LMB', mode);
    }
    if (k.wasPressed(KEY_CODES.E)) {
      if (mode === 'bench' && !this.holdingCable && this.hover && this.build.hasSecondary(this.hover)) this.build.secondary(this.hover);
      else if (mode === 'bench' && (this.hover || this.holdingCable)) { /* E turns the PC (see above); LMB plugs cables */ }
      else this.interaction.trigger('E', mode);
    }
    if (k.wasPressed('KeyV') && mode === 'bench') void this.build.tidyAll();
    if (k.wasPressed('KeyB') && mode === 'bench' && this.hover?.hit.kind === 'part') this.build.swapTest(this.hover.hit.id);
    if (k.wasPressed('KeyT') && mode === 'bench') this.machine.turnAround();
    if (k.wasPressed('KeyH') && this.overlay === 'none') this.hud.toggleObjective();
    if (k.wasPressed('KeyX') && mode === 'bench') {
      if (!this.machine.caseDef) this.hud.toast('Put a case on the build spot first');
      else if (this.sideToToggle() === 'back') {
        this.machine.toggleBack();
        this.audio.clack(0.6);
      } else if (this.machine.togglePanel()) this.audio.clack(0.6);
      else this.hud.toast(this.machine.panelBlocked() ?? '');
    }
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
    if (this.mode === 'fps' && this.input.locked && this.input.wheel !== 0) {
      const dir = this.input.wheel > 0 ? 1 : -1;
      let n = this.hotbar.selected + dir;
      const len = TOOLS.length;
      if (TOOLS[((n % len) + len) % len]?.id === 'esd') n += dir; // the strap is toggled with its number key, not by scrolling
      this.hotbar.select(n);
    }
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
    this.gfx.setEnabled(q.ao);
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
    this.gfx.resize(w, h);
    // HUD scales with the browser window so it reads well on small and big screens
    document.documentElement.style.setProperty('--ui', String(Math.max(0.85, Math.min(1.6, Math.min(w / 1280, h / 720)))));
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
    togglePanel: (): boolean => this.machine.togglePanel(),
    toggleLaid: (): void => this.machine.toggleLaid(),
    toggleBack: (): void => this.machine.toggleBack(),
    tidyAll: (): Promise<void> => this.build.tidyAll(),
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
    takePart: (id: string): void => this.takePart(id),
    swapTest: (slot: string): void => this.build.swapTest(slot),
    /** Replace the PC on the bench by a random one with exactly this fault. */
    faultPc: (fault: FaultId, seed: number): void => this.jobs.faultPc(fault, seed),
    installHeld: (slot: string): Promise<void> => this.build.install(slot),
    removeFrom: (slot: string): void => this.build.remove(slot),
    setFastener: (id: string, on: boolean): void => {
      simSetFastener(this.state.build, id, on);
      this.build.invalidate();
    },
    useTool: (id: string): void => this.hotbar.select(TOOLS.findIndex((t) => t.id === id)),
    instant: (v: boolean): void => {
      this.build.instant = v;
    },
    machineState: (): SaveGame['build'] => this.state.build,
    /** Click a cable end or socket inside the PC. */
    clickInner: (id: string): string | null => {
      this.build.press({ hit: { kind: 'port', id, dist: 1 }, name: '', lines: [], object: null });
      return this.build.heldCable;
    },
    holdingCable: (): boolean => this.rigWorld.holdingCable,
    crateOverlay: (): void => this.setOverlay('crate'),
    autoCable: (): void => {
      autoCable(this.state.build, this.state.parts);
      this.build.invalidate();
    },
    setRig: (p: Partial<SaveGame['rig']>): void => this.rig.setRig(p),
    /** Runs the first usable E action of an interactable (like pressing E on it). */
    act: (id: string): boolean => {
      const a = this.interaction.get(id)?.actions.find((x) => (x.key === 'E' || x.key === 'LMB') && (x.enabled?.() ?? true));
      a?.run();
      return !!a;
    },
    rotateMachine: (yaw: number): void => {
      this.state.bench.yaw = yaw;
    },
    rigInfo: (): { rig: SaveGame['rig']; wires: number; monitorOn: boolean; held: string | null } => ({ rig: { ...this.state.rig }, wires: this.state.wires.length, monitorOn: this.state.monitor.on, held: this.state.heldId }),
    pressPower: (): void => this.rig.press(),
    bootInfo: (): { on: boolean; screen: string | undefined; qcode: string | undefined } => ({ on: this.rig.on, screen: this.rig.res?.screen, qcode: this.rig.res?.qcode }),
    setFaults: (f: string[]): void => {
      this.state.activeFaults = f;
      this.rig.refresh();
    },
    benchView: (dist: number, pitch: number, yaw: number): void => {
      this.bench.dist = dist;
      this.bench.pitch = pitch;
      this.bench.yaw = yaw;
    },
    clearBench: (): void => {
      const m = this.state.build;
      for (const uid of [...Object.values(m.mounts), ...(m.caseUid ? [m.caseUid] : [])]) delete this.state.parts[uid];
      this.state.build = newMachine();
      this.build.reload();
      this.rig.hardwareChanged();
    },
    jobInfo: (): { state: string | null; waiting: boolean; money: number; xp: number; caseOnBench: boolean; faults: string[]; fair: number } => ({ fair: this.state.job?.fair ?? 0, state: this.state.job?.state ?? null, waiting: this.jobs.waiting, money: this.state.money, xp: this.state.xp, caseOnBench: !!this.state.build.caseUid, faults: this.state.job?.faults ?? [] }),
    forceArrival: (): void => {
      this.state.nextArrival = 0;
    },
    talk: (): void => this.jobs.talk(),
    quote: (price: number): string => this.jobs.sendQuote({ price }),
    notifyJob: (): string => this.jobs.notify(),
    skipTime: (): string => this.jobs.skip(),
    repairJob: (): void => {
      const job = this.state.job;
      if (!job) return;
      for (const f of job.faults) repairFault(f, this.state.build, this.state.parts, () => `p${this.state.nextId++}`);
      this.build.invalidate();
    },
    renderInfo: (): { calls: number; triangles: number; geometries: number; textures: number } => ({ ...this.gfx.sceneStats, geometries: this.renderer.info.memory.geometries, textures: this.renderer.info.memory.textures }),
    buildAllModels: (): number => Object.values(PARTS).filter((p) => !!this.models.get(p)).length,
    openShop: (): void => this.openShop(),
    openBox: (): void => this.openBox(),
    setEsd: (on: boolean): void => {
      this.state.esdOn = on;
    },
    installSoftware: (): void => {
      const d = bootDriveOf(this.state.build, this.state.parts);
      if (d) d.sw = okSw();
      this.rig.refresh();
    },
    discardHeld: (): void => {
      if (this.state.heldId) this.carry.removeItem(this.state.heldId);
    },
  };
}

declare global {
  interface Window {
    __game?: { ready: boolean; game: Game };
  }
}
