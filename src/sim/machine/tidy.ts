import type { MachineState } from './types';

/** Cable management: plugged cables can be tied down. Big power cables matter most for airflow. */
const HEAVY = /^psu:(atx24|eps8|pcie|hpwr)/;

const weight = (srcId: string): number => (HEAVY.test(srcId) ? 2 : 1);

export function isTied(m: MachineState, srcId: string): boolean {
  return !!m.tied?.[srcId] && !!m.cables[srcId];
}

/** A loose cable hangs into the rear case fan. */
export function snagged(m: MachineState): boolean {
  return !!m.snag && !!m.cables[m.snag] && !isTied(m, m.snag) && !!m.mounts['fan-rear-0'];
}

export function setTied(m: MachineState, srcId: string, on: boolean): void {
  m.tied ??= {};
  if (on) {
    m.tied[srcId] = true;
    if (m.snag === srcId) m.snag = undefined;
  }
  else delete m.tied[srcId];
}

export function cableCount(m: MachineState): number {
  return Object.keys(m.cables).length;
}

/** 0..100. Untied cables sit at 25 (they hang loose), every tie raises it. No cables = tidy by definition. */
export function tidiness(m: MachineState): number {
  const srcs = Object.keys(m.cables);
  if (srcs.length === 0) return 100;
  let total = 0;
  let tied = 0;
  for (const s of srcs) {
    total += weight(s);
    if (isTied(m, s)) tied += weight(s);
  }
  return Math.round(25 + 75 * (tied / total));
}

/** A side panel cannot close over a heap of loose cables. */
export function tooMessyToClose(m: MachineState): boolean {
  return cableCount(m) >= 8 && tidiness(m) < 40;
}

/** Fraction of cooling kept (1 = perfect airflow, 0.92 = a rat's nest). */
export function airflowFactor(m: MachineState): number {
  return 0.92 + 0.08 * (tidiness(m) / 100);
}
