import type { FormFactor } from '../sim/parts/types';

/** Motherboard layouts in millimeters. u = distance from the rear (I/O) edge, v = distance from the top edge. */
export interface Pt {
  u: number;
  v: number;
}
export interface BoardLayout {
  u: number;
  v: number;
  cpu: Pt;
  dimmLen: number;
  dimms: Pt[];
  pcie: Pt;
  pcieLen: number;
  m2: Pt[];
  m2Len: number;
  /** The four mounting holes (standoff / screw positions). */
  holes: Pt[];
}

const dimmsAtx = [152, 162, 172, 182].map((u) => ({ u, v: 85 }));

export const BOARD_LAYOUTS: Record<FormFactor, BoardLayout> = {
  atx: { u: 244, v: 305, cpu: { u: 85, v: 75 }, dimmLen: 133, dimms: dimmsAtx, pcie: { u: 22, v: 175 }, pcieLen: 89, m2: [{ u: 95, v: 125 }, { u: 95, v: 245 }], m2Len: 80, holes: [{ u: 12, v: 12 }, { u: 232, v: 12 }, { u: 12, v: 293 }, { u: 232, v: 293 }] },
  matx: { u: 244, v: 244, cpu: { u: 85, v: 75 }, dimmLen: 133, dimms: dimmsAtx, pcie: { u: 22, v: 175 }, pcieLen: 89, m2: [{ u: 95, v: 125 }, { u: 95, v: 205 }], m2Len: 80, holes: [{ u: 12, v: 12 }, { u: 232, v: 12 }, { u: 12, v: 232 }, { u: 232, v: 232 }] },
  itx: { u: 170, v: 170, cpu: { u: 85, v: 62 }, dimmLen: 133, dimms: [140, 150].map((u) => ({ u, v: 80 })), pcie: { u: 22, v: 154.68 }, pcieLen: 89, m2: [{ u: 95, v: 100 }, { u: 95, v: 124 }], m2Len: 80, holes: [{ u: 12, v: 12 }, { u: 158, v: 12 }, { u: 12, v: 158 }, { u: 158, v: 158 }] },
};

export const standoffId = (p: Pt): string => `so-${p.u}-${p.v}`;
