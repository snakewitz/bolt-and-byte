import type { GpuDef } from '../../sim/parts/types';
import { swatch, type Swatch } from './atlas';
import { css, fit, type Pts } from './partKit';

/** Look of a graphics card series, derived from brand and model. */
export interface GpuStyle {
  body: Swatch;
  bodyHex: number;
  /** second tone of the shroud plates */
  trim: Swatch;
  accent: Swatch;
  accentHex: number;
  /** cut-off at the shroud corners, mm */
  corner: number;
  plates: 'facet' | 'slash' | 'layer' | 'slats' | 'frame';
  blades: number;
  sweep: number;
  /** fans with an outer ring joining the blade tips */
  ringFan: boolean;
  pipe: Swatch;
  title: string;
}

const PLATE: Record<string, [GpuStyle['plates'], number, number]> = {
  ASUS: ['facet', 0x686e78, 13], MSI: ['slash', 0x868c95, 9], Gigabyte: ['layer', 0x6f7682, 6], EVGA: ['slats', 0x50545c, 20],
  XFX: ['slats', 0x6a6266, 12], Sapphire: ['frame', 0x5a606a, 16], PowerColor: ['slash', 0x6c727c, 14],
};

export function gpuStyle(d: GpuDef): GpuStyle {
  const [plates, trim, corner] = PLATE[d.brand] ?? ['facet', 0x4b4f57, 10];
  const nitro = /NITRO/.test(d.model), tuf = /TUF/.test(d.model);
  return {
    body: swatch(d.color, 0.46, 0.25), bodyHex: d.color,
    trim: swatch(nitro ? 0x9aa0a9 : trim, 0.36, nitro || tuf ? 0.6 : 0.2),
    accent: swatch(d.accent, 0.4), accentHex: d.accent, corner: tuf ? 7 : corner, plates: tuf ? 'layer' : plates,
    blades: d.tier >= 4 ? 11 : d.brand === 'EVGA' ? 13 : 9, sweep: d.brand === 'MSI' ? 0.75 : 0.5, ringFan: d.tier >= 3,
    pipe: d.tier >= 3 ? swatch(0xb9bec5, 0.25, 0.95) : swatch(0xb8703a, 0.3, 0.95),
    title: d.model.replace(/GeForce|Radeon|GTX|RTX|RX|GT|\b\d{3,4}\b|\bXTX?\b|\bTi\b|SUPER|\bOC\b|\bV2\b|2GD4 LP/g, '').replace(/\s+/g, ' ').trim(),
  };
}

/** Raised plates on the fan side: `gaps` are the centres between fans (mm), `r` the fan opening. Outline in x/z. */
export function shroudPlates(st: GpuStyle, x0: number, x1: number, gaps: number[], r: number): { pts: Pts; tone: 'trim' | 'accent' }[] {
  const out: { pts: Pts; tone: 'trim' | 'accent' }[] = [];
  const z = 54;
  const ends = [x0 + 3, x1 - 3];
  if (st.plates === 'facet') {
    // hourglass wedges reaching in between the fans
    for (const g of gaps) for (const k of [-1, 1]) {
      out.push({ pts: [[g - 27, k * z], [g + 27, k * z], [g + 7, k * (r * 0.62)], [g - 7, k * (r * 0.62)]], tone: 'trim' });
      out.push({ pts: [[g - 1.2, k * (r * 0.58)], [g + 1.2, k * (r * 0.58)], [g + 1.2, k * (r * 0.3)], [g - 1.2, k * (r * 0.3)]], tone: 'accent' });
    }
    ends.forEach((e, i) => { const s = i ? -1 : 1; for (const k of [-1, 1]) out.push({ pts: [[e, k * 12], [e, k * (z - st.corner)], [e + s * st.corner, k * z], [e + s * (st.corner + 9), k * z]], tone: 'trim' }); });
  } else if (st.plates === 'slash') {
    for (const g of gaps) {
      out.push({ pts: [[g + 6, -z], [g + 30, -z], [g + 7, -r * 0.6], [g + 1, -r * 0.42]], tone: 'trim' });
      out.push({ pts: [[g - 6, z], [g - 30, z], [g - 7, r * 0.6], [g - 1, r * 0.42]], tone: 'trim' });
      out.push({ pts: [[g + 1, -z], [g + 4, -z], [g - 1, -r * 0.45], [g - 4, -r * 0.45]], tone: 'accent' });
    }
    ends.forEach((e, i) => { const s = i ? -1 : 1; out.push({ pts: [[e, s * 6], [e, s * (z - st.corner)], [e + s * st.corner, s * z], [e + s * (st.corner + 20), s * z]], tone: 'trim' }); });
  } else if (st.plates === 'layer') {
    for (const k of [-1, 1]) for (const g of gaps) out.push({ pts: [[g - 22, k * z], [g + 22, k * z], [g + 14, k * (z - 7)], [g + 5, k * (r * 0.72)], [g - 5, k * (r * 0.72)], [g - 14, k * (z - 7)]], tone: 'trim' });
    for (const [i, e] of ends.entries()) { const s = i ? -1 : 1; out.push({ pts: [[e, -26], [e, 26], [e + s * 4, 20], [e + s * 4, -20]], tone: 'accent' }); }
  } else if (st.plates === 'slats') {
    for (const g of gaps) for (const k of [-1, 1]) for (let i = 0; i < 4; i++) {
      const w = 23 - i * 5.5, a = k * (z - 1 - i * 4.4);
      out.push({ pts: [[g - w, a], [g + w, a], [g + w - 3.4, a - k * 2.6], [g - w + 3.4, a - k * 2.6]], tone: i === 3 ? 'accent' : 'trim' });
    }
  } else {
    for (const g of gaps) {
      out.push({ pts: [[g - 3.4, -z], [g + 3.4, -z], [g + 1.8, -8], [g + 1.8, 8], [g + 3.4, z], [g - 3.4, z], [g - 1.8, 8], [g - 1.8, -8]], tone: 'trim' });
      for (const k of [-1, 1]) out.push({ pts: [[g + k * 6, z], [g + k * 25, z], [g + k * 8.5, z - 14]], tone: 'accent' });
    }
  }
  return out;
}

/** Backplate print. `s` = pixels per mm; the plate runs from the bracket (left) to the free end. */
export function paintBackplate(g: CanvasRenderingContext2D, w: number, h: number, s: number, d: GpuDef, st: GpuStyle): void {
  g.fillStyle = css(st.bodyHex);
  g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.16;
  g.strokeStyle = '#cfd4dc';
  g.lineWidth = 1.1 * s;
  if (st.plates === 'slash' || st.plates === 'facet') for (let i = -4; i < 16; i++) { g.beginPath(); g.moveTo(w * 0.45 + i * 9 * s, h); g.lineTo(w * 0.45 + i * 9 * s + h * 0.7, 0); g.stroke(); }
  else if (st.plates === 'layer') for (let i = 0; i < 9; i++) g.strokeRect(w * 0.5 + i * 5 * s, h * 0.1 + i * 4 * s, w * 0.44 - i * 10 * s, h * 0.8 - i * 8 * s);
  else for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(w * 0.42, h * (0.15 + i * 0.09)); g.lineTo(w * 0.98 - i * 6 * s, h * (0.15 + i * 0.09)); g.stroke(); }
  g.globalAlpha = 1;
  g.fillStyle = css(d.accent);
  g.fillRect(6 * s, h * 0.2, 2.2 * s, 26 * s);
  g.fillStyle = '#eceef2';
  fit(g, d.brand.toUpperCase(), 12 * s, h * 0.2 + 6 * s, 13 * s, w * 0.5, 'left', 'italic bold');
  fit(g, st.title || d.brand, 12 * s, h * 0.2 + 19 * s, 8 * s, w * 0.5, 'left', '');
  fit(g, `${d.vendor === 'NVIDIA' ? 'GEFORCE ' : 'RADEON '}${d.chip.toUpperCase()}`, w - 7 * s, h - 12 * s, 9.5 * s, w * 0.6, 'right');
  fit(g, `${d.vramGb} GB GRAPHICS MEMORY`, w - 7 * s, h - 5 * s, 3.6 * s, w * 0.5, 'right', '');
  // regulatory label
  g.fillStyle = '#e8e9ea';
  g.fillRect(12 * s, h - 20 * s, 34 * s, 13 * s);
  g.fillStyle = '#17181b';
  fit(g, `S/N ${(d.lengthMm * 7919) % 100000}${d.tdp}`, 14 * s, h - 9.6 * s, 2.6 * s, 30 * s, 'left', '');
  for (let i = 0; i < 40; i++) if ((i * 7 + d.lengthMm) % 5 > 1) g.fillRect((14 + i * 0.75) * s, h - 18.6 * s, 0.5 * s, 6.6 * s);
}
