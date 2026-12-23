import type { Aabb } from './placement';

/** State of the placeholder machine on the workbench (persisted). */
export interface BenchState {
  /** Rotation around the vertical axis, radians. */
  yaw: number;
  /** Lying on its right side so the left panel faces up. */
  laid: boolean;
  panelOff: boolean;
  /** Right side panel (behind the motherboard tray) taken off. */
  backOff?: boolean;
}

export const BENCH_DEFAULT: BenchState = { yaw: 0, laid: false, panelOff: false };

/** Case dimensions (w x h x d, meters) and where it sits on the bench. */
export interface Dims {
  w: number;
  h: number;
  d: number;
}
/** Where the build sits on the bench; `empty` is the size of the empty build spot. */
export const MACHINE = { empty: { w: 0.24, h: 0.28, d: 0.46 }, x: 2.4, z: -3.0, benchY: 0.93 } as const;
/** Where the removed side panel rests (flat on the bench). */
export const PANEL_REST = { x: 3.1, z: -2.85, yaw: 0.35 } as const;

/** Conservative axis-aligned box of the machine for placement checks. */
export function machineAabb(s: BenchState, dims: Dims): Aabb {
  const fx = s.laid ? dims.h : dims.w;
  const fz = dims.d;
  const height = s.laid ? dims.w : dims.h;
  const c = Math.abs(Math.cos(s.yaw));
  const sn = Math.abs(Math.sin(s.yaw));
  const hx = (c * fx + sn * fz) / 2;
  const hz = (sn * fx + c * fz) / 2;
  return {
    min: { x: MACHINE.x - hx, y: MACHINE.benchY, z: MACHINE.z - hz },
    max: { x: MACHINE.x + hx, y: MACHINE.benchY + height, z: MACHINE.z + hz },
  };
}

/** The loose side panel lying on the bench (only when removed). */
export function panelAabb(dims: Dims): Aabb {
  const hx = dims.h / 2;
  const hz = dims.d / 2;
  const c = Math.abs(Math.cos(PANEL_REST.yaw));
  const sn = Math.abs(Math.sin(PANEL_REST.yaw));
  const ex = (c * 2 * hx + sn * 2 * hz) / 2;
  const ez = (sn * 2 * hx + c * 2 * hz) / 2;
  return {
    min: { x: PANEL_REST.x - ex, y: MACHINE.benchY, z: PANEL_REST.z - ez },
    max: { x: PANEL_REST.x + ex, y: MACHINE.benchY + 0.03, z: PANEL_REST.z + ez },
  };
}
