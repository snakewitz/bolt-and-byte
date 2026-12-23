/** Save-game schema + (de)serialization. The whole game state must stay plain JSON. */
import { initialItems } from '../../data/shopLayout';
import { RIG_DEFAULT, type Rig } from '../boot/boot';
import { MONITOR_DEFAULT, type Monitor, type Wire } from '../rig/wiring';
import type { Job } from '../jobs/jobs';
import type { Order } from '../market/market';
import { newMachine } from '../machine/machine';
import type { FastenerType, MachineState } from '../machine/types';
import type { PartInstance } from '../parts/types';
import { BENCH_DEFAULT, type BenchState } from '../world/bench';
import type { ItemState } from '../world/placement';

export const SAVE_VERSION = 9;

export const SCREW_BIN_DEFAULT: Record<FastenerType, number> = { standoff: 12, mobo: 30, psu: 30, bracket: 20, m2: 10, drive: 30, fan: 30, thumb: 6 };

export interface SaveGame {
  version: number;
  savedAt: number;
  rngState: number;
  /** Game clock in minutes since day 1, 00:00. */
  gameMinutes: number;
  player: { x: number; y: number; z: number; yaw: number; pitch: number };
  money: number;
  /** All carriable items in the world (the held one keeps its last resting pose). */
  items: ItemState[];
  heldId: string | null;
  bench: BenchState;
  /** Every part instance in the game, by uid (uid == item id while carried). */
  parts: Record<string, PartInstance>;
  /** The PC being built on the workbench. */
  build: MachineState;
  /** Wall socket, PSU switch and monitor setup around the bench PC. */
  rig: Rig;
  /** Cables plugged in around the PC (the Rig plug fields are derived from them). */
  wires: Wire[];
  /** Monitor button state. */
  monitor: Monitor;
  /** Faults hidden in the PC on the bench (filled by jobs). */
  activeFaults: string[];
  /** Loose fasteners in the screw bin. */
  screwBin: Record<FastenerType, number>;
  /** Successful assembly minigames (quick mode unlocks after a few). */
  minigameWins: number;
  /** Cable ties left in the drawer. */
  ties: number;
  /** PartPort orders (shipping, delivered, returned). */
  orders: Order[];
  orderNo: number;
  /** Names of repeat customers. */
  regulars: string[];
  /** Perk ids learned. */
  perks: string[];
  /** Shop tools and upgrades bought. */
  owned: string[];
  /** Hint charges left for the current job. */
  hintCharges: number;
  /** Last game day the rent was settled. */
  lastUpkeepDay: number;
  /** Spare CMOS batteries in the drawer. */
  batteries: number;
  /** Wearing the ESD wrist strap. */
  esdOn: boolean;
  nextId: number;
  toolIndex: number;
  notes: string;
  /** The customer job in progress (null = none). */
  job: Job | null;
  /** The customer's PC while the job is only offered (moved to the bench on accept). */
  offer: { machine: MachineState; parts: Record<string, PartInstance> } | null;
  jobNo: number;
  xp: number;
  ratings: number[];
  jobsDone: number;
  /** Game minute when the next customer may walk in. */
  nextArrival: number;
  /** Placeholder for later phases. */
  world: Record<string, unknown>;
}

export function newGame(seed: number): SaveGame {
  return {
    version: SAVE_VERSION,
    savedAt: 0,
    rngState: seed >>> 0,
    gameMinutes: 9 * 60,
    player: { x: -0.3, y: 0, z: 0.05, yaw: Math.PI, pitch: 0 },
    money: 500,
    items: initialItems(),
    heldId: null,
    bench: { ...BENCH_DEFAULT },
    parts: {},
    build: newMachine(),
    rig: { ...RIG_DEFAULT },
    wires: [],
    monitor: { ...MONITOR_DEFAULT },
    activeFaults: [],
    screwBin: { ...SCREW_BIN_DEFAULT },
    minigameWins: 0,
    ties: 25,
    batteries: 3,
    orders: [],
    orderNo: 1,
    regulars: [],
    perks: [],
    owned: [],
    hintCharges: 0,
    lastUpkeepDay: 1,
    esdOn: false,
    nextId: 1,
    toolIndex: 0,
    notes: '',
    job: null,
    offer: null,
    jobNo: 0,
    xp: 0,
    ratings: [],
    jobsDone: 0,
    nextArrival: 9 * 60 + 5,
    world: {},
  };
}

export function serialize(s: SaveGame): string {
  return JSON.stringify(s);
}

export function deserialize(json: string): SaveGame {
  const raw: unknown = JSON.parse(json);
  if (typeof raw !== 'object' || raw === null) throw new Error('Invalid save: not an object');
  const o = raw as Record<string, unknown>;
  const version = typeof o['version'] === 'number' ? o['version'] : 0;
  if (version > SAVE_VERSION) throw new Error(`Save is from a newer version (${version})`);
  // Migrations: v1 had no items/bench/tool/notes -> defaults from newGame() fill them in.
  const base = newGame(0);
  const merged = { ...base, ...(o as Partial<SaveGame>), version: SAVE_VERSION };
  merged.player = { ...base.player, ...(o['player'] as Partial<SaveGame['player']> | undefined) };
  merged.bench = { ...BENCH_DEFAULT, ...(o['bench'] as Partial<BenchState> | undefined) };
  merged.rig = { ...RIG_DEFAULT, ...(o['rig'] as Partial<Rig> | undefined) };
  if (!Array.isArray(merged.wires)) merged.wires = [];
  merged.wires = merged.wires.filter((w) => (w.kind as string) !== 'dp' && (w.kind as string) !== 'usb');
  const strip = (p: string): string => (p === 'strip-1' ? 'strip-0' : p); // that socket is taken by the monitor
  merged.wires = merged.wires.map((w) => ({ ...w, a: strip(w.a), b: strip(w.b) }));
  merged.monitor = { ...MONITOR_DEFAULT, ...(o['monitor'] as Partial<Monitor> | undefined) };
  // v7 -> v8: cables are physical now. Everything that used to be a switch in the old PC panel starts unplugged.
  if (version < 8) merged.rig = { ...merged.rig, ac: false, lan: false, keyboard: true, mouse: true, monitorCable: 'none', monitorPower: false };
  // v8 -> v9: new building. Default stock moves to the new shelves, deliveries to the new mat, the player behind the counter.
  if (version < 9) {
    merged.player = { ...merged.player, x: -0.3, z: 0.05, yaw: Math.PI };
    const fresh = initialItems();
    const kept = (Array.isArray(merged.items) ? merged.items : []).filter((i) => !i.id.startsWith('i-') && !i.id.startsWith('box:'));
    const boxes = (Array.isArray(merged.items) ? merged.items : []).filter((i) => i.id.startsWith('box:')).map((i, n) => ({ ...i, x: 1.0 + (n % 3) * 0.55, y: 0, z: 5.25 - Math.floor(n / 3) * 0.4 }));
    merged.items = [...fresh, ...kept, ...boxes];
  }
  // Items that no longer exist in the game (they had no purpose).
  const gone = new Set(['tool-case', 'parts-box-s', 'parts-box-m']);
  merged.items = (Array.isArray(merged.items) ? merged.items : []).filter((i) => !gone.has(i.kind));
  if (merged.heldId && !merged.items.some((i) => i.id === merged.heldId)) merged.heldId = null;
  if (!Array.isArray(merged.activeFaults)) merged.activeFaults = [];
  merged.screwBin = { ...SCREW_BIN_DEFAULT, ...(o['screwBin'] as Partial<SaveGame['screwBin']> | undefined) };
  merged.build = { ...newMachine(), ...(o['build'] as Partial<MachineState> | undefined) };
  if (!Array.isArray(merged.ratings)) merged.ratings = [];
  if (!Array.isArray(merged.perks)) merged.perks = [];
  if (!Array.isArray(merged.orders)) merged.orders = [];
  if (!Array.isArray(merged.regulars)) merged.regulars = [];
  if (!Array.isArray(merged.owned)) merged.owned = [];
  if (!Array.isArray(merged.items)) merged.items = base.items;
  merged.items = merged.items.filter((i) => !i.kind.startsWith('cable-')); // cables come out of the ports now, not out of boxes
  merged.monitor = { ...merged.monitor, source: 'hdmi' };
  // v2 -> v3: items of unknown kinds (none expected) are kept; part instances start empty.
  if (merged.heldId !== null && !merged.items.some((i) => i.id === merged.heldId)) merged.heldId = null;
  return merged;
}

/** Minimal storage interface so tests can use an in-memory store. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class MemoryStore implements KeyValueStore {
  private m = new Map<string, string>();
  getItem(k: string): string | null {
    return this.m.get(k) ?? null;
  }
  setItem(k: string, v: string): void {
    this.m.set(k, v);
  }
  removeItem(k: string): void {
    this.m.delete(k);
  }
}

const SLOT_PREFIX = 'bolt-and-byte:save:';

export function saveToSlot(store: KeyValueStore, slot: string, s: SaveGame): void {
  store.setItem(SLOT_PREFIX + slot, serialize({ ...s, savedAt: Date.now() }));
}

export function loadFromSlot(store: KeyValueStore, slot: string): SaveGame | null {
  const json = store.getItem(SLOT_PREFIX + slot);
  if (!json) return null;
  try {
    return deserialize(json);
  } catch {
    return null;
  }
}
