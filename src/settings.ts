import type { KeyValueStore } from './sim/core/save';

export type Quality = 'low' | 'medium' | 'high';

export interface Settings {
  quality: Quality;
  renderScale: number; // 0.5 - 1.5
  fov: number; // degrees
  mouseSensitivity: number; // 0.2 - 3
  invertY: boolean;
  volumeMaster: number; // 0..1
  volumeSfx: number;
  volumeAmbience: number;
  volumeMusic: number;
  hints: 'off' | 'subtle' | 'strong';
  assistOverlays: boolean;
  /** Faint glow on the screws of the part you point at. */
  screwHints: boolean;
  minigames: 'full' | 'quick' | 'auto';
  tutorial: boolean;
}

export const DEFAULT_SETTINGS: Settings = {
  quality: 'high',
  renderScale: 1,
  fov: 75,
  mouseSensitivity: 1,
  invertY: false,
  volumeMaster: 0.8,
  volumeSfx: 0.9,
  volumeAmbience: 0.5,
  volumeMusic: 0.3,
  hints: 'off',
  assistOverlays: true,
  screwHints: true,
  minigames: 'auto',
  tutorial: true,
};

const KEY = 'bolt-and-byte:settings';

export class SettingsStore {
  private value: Settings;
  private listeners = new Set<(s: Settings) => void>();

  constructor(private store: KeyValueStore) {
    this.value = { ...DEFAULT_SETTINGS };
    const raw = store.getItem(KEY);
    if (raw) {
      try {
        this.value = { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<Settings>) };
      } catch {
        /* corrupt settings -> defaults */
      }
    }
  }

  get(): Readonly<Settings> {
    return this.value;
  }

  set(patch: Partial<Settings>): void {
    this.value = { ...this.value, ...patch };
    this.store.setItem(KEY, JSON.stringify(this.value));
    for (const l of this.listeners) l(this.value);
  }

  subscribe(l: (s: Settings) => void): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}
