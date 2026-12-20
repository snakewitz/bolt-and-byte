import type { KeyValueStore } from './sim/core/save';

/** Feature flags for work-in-progress content. Off by default; see docs/EXTENDING.md. */
export interface Flags {
  /** Proof of concept: a second device type (handheld console) next to PCs. */
  console: boolean;
  /** Test mode: whenever the workbench is empty, a customer PC with a random fault appears on it (no customers walk in). Disable with `?flags=-testPc`. */
  testPc: boolean;
}

export const DEFAULT_FLAGS: Flags = { console: false, testPc: true };
export type FlagId = keyof Flags;
const KEY = 'bolt-and-byte:flags';

/** Reads flags from storage (JSON) and from a URL query like `?flags=console` (enables the named flags). */
export function readFlags(store: KeyValueStore, search = ''): Flags {
  const flags: Flags = { ...DEFAULT_FLAGS };
  const raw = store.getItem(KEY);
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<Flags>;
      for (const id of Object.keys(flags) as FlagId[]) if (typeof parsed[id] === 'boolean') flags[id] = parsed[id];
    } catch {
      /* corrupt -> defaults */
    }
  }
  const q = new URLSearchParams(search).get('flags');
  if (q) for (const raw of q.split(',')) {
      const off = raw.startsWith('-');
      const name = off ? raw.slice(1) : raw;
      if (name in flags) flags[name as FlagId] = !off;
    }
  return flags;
}
