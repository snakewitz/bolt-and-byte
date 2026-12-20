/** Save-game schema + (de)serialization. The whole game state must stay plain JSON. */
import { initialItems } from '../../data/shopLayout';
import { BENCH_DEFAULT, type BenchState } from '../world/bench';
import type { ItemState } from '../world/placement';

export const SAVE_VERSION = 2;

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
  toolIndex: number;
  notes: string;
  /** Placeholder for later phases (jobs, machines...). */
  world: Record<string, unknown>;
}

export function newGame(seed: number): SaveGame {
  return {
    version: SAVE_VERSION,
    savedAt: 0,
    rngState: seed >>> 0,
    gameMinutes: 9 * 60,
    player: { x: 0, y: 0, z: 2.2, yaw: 0, pitch: 0 },
    money: 500,
    items: initialItems(),
    heldId: null,
    bench: { ...BENCH_DEFAULT },
    toolIndex: 0,
    notes: '',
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
  if (!Array.isArray(merged.items)) merged.items = base.items;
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
