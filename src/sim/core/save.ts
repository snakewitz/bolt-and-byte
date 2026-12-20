/** Save-game schema + (de)serialization. The whole game state must stay plain JSON. */
export const SAVE_VERSION = 1;

export interface SaveGame {
  version: number;
  savedAt: number;
  rngState: number;
  /** Game clock in minutes since day 1, 00:00. */
  gameMinutes: number;
  player: { x: number; y: number; z: number; yaw: number; pitch: number };
  money: number;
  /** Placeholder for later phases (items, jobs, machines...). */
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
  // Future migrations go here: if (version < 2) {...}
  const base = newGame(0);
  const merged = { ...base, ...(o as Partial<SaveGame>), version: SAVE_VERSION };
  merged.player = { ...base.player, ...(o['player'] as Partial<SaveGame['player']> | undefined) };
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
