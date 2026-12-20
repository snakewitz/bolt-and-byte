import type { FlagId } from '../../flags';

/** A second kind of repairable device, described purely as data (see docs/EXTENDING.md). */
export interface DeviceSlot {
  id: string;
  label: string;
  /** Part role this slot takes. */
  role: string;
}

export interface DevicePartDef {
  id: string;
  role: string;
  brand: string;
  name: string;
  price: number;
}

export type BootScreen = 'ok' | 'black' | 'no-power' | 'glitch';

export interface DeviceFaultDef {
  id: string;
  name: string;
  /** Which part role can carry this fault. */
  role: string;
  symptom: string;
  fix: string;
  /** What booting does while the fault is present. `works: true` = starts anyway, with a warning. */
  effect: { screen: BootScreen; message: string; works: boolean };
}

export interface DeviceType {
  id: string;
  name: string;
  /** Hidden unless this feature flag is on. */
  flag: FlagId;
  slots: DeviceSlot[];
  parts: DevicePartDef[];
  faults: DeviceFaultDef[];
}

export interface DevicePartInstance {
  partId: string;
  fault?: string;
}

export interface DeviceState {
  typeId: string;
  mounts: Record<string, DevicePartInstance | null>;
}

export interface DeviceBoot {
  ok: boolean;
  screen: BootScreen;
  messages: string[];
}
