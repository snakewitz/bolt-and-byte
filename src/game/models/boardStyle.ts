import type { MotherboardDef } from '../../sim/parts/types';
import { swatch, type Swatch } from './atlas';
import { css, fit, rectPts, type Plan, type Print, type Pts } from './partKit';

/** Look of a board series, derived from brand, model and tier. */
export interface BoardStyle {
  /** heatsink finish */
  sink: Swatch;
  sinkHex: number;
  accent: Swatch;
  accentHex: number;
  cut: 'fins' | 'chevron' | 'slash' | 'steps';
  /** plastic cover over the rear connectors */
  cover: boolean;
  topSink: boolean;
  armor: boolean;
  slotB: Swatch;
  name: string;
  caps: Swatch;
}

export function boardStyle(d: MotherboardDef): BoardStyle {
  const grey = [16, 8, 0].every((s) => Math.abs(((d.accent >> s) & 255) - ((d.accent >> 8) & 255)) < 20);
  const black = d.tier >= 3 && !/MORTAR/.test(d.model);
  const sinkHex = black ? 0x26282d : grey ? 0xa6acb5 : 0x5b616b;
  const cut = d.tier === 1 ? 'fins' : d.brand === 'ASUS' ? 'slash' : d.brand === 'MSI' ? 'chevron' : d.brand === 'Gigabyte' ? 'fins' : 'steps';
  const accentHex = grey ? 0xe6e8ec : d.accent;
  const words = d.model.replace(/WIFI|GAMING|DDR4|D4|\/ax/gi, '').trim().split(/\s+/);
  return {
    sink: swatch(sinkHex, black ? 0.42 : 0.36, black ? 0.6 : 0.85), sinkHex, cut, accentHex, accent: swatch(accentHex, 0.4, grey ? 0.6 : 0.1),
    cover: d.tier >= 3, topSink: d.tier >= 2 && d.formFactor !== 'itx', armor: d.tier >= 4,
    slotB: d.tier <= 2 ? swatch(0x747a84, 0.5) : swatch(0x1d1f23, 0.6),
    name: words.length > 1 && /\d/.test(words[0]!) ? words.slice(1).join(' ') : words.slice(0, 2).join(' '),
    caps: swatch(d.brand === 'MSI' ? 0x3a7bd5 : d.brand === 'ASRock' ? 0x8a3fc0 : d.brand === 'Gigabyte' ? 0x24262b : 0x2b2d33, 0.5),
  };
}

/** VRM heatsink: chamfered extrusion with cooling channels; the cut pattern is the brand's signature. */
export function vrmSink(p: Plan, st: BoardStyle, along: 'u' | 'v', len: number, wide: number, u: number, v: number, h: number): void {
  const base: Pts = [[-wide / 2, 1.5], [wide / 2, 1.5], [wide / 2, 5], [-wide / 2, 5]];
  p.bar(base, len, st.sink, u, v, along, 0, 0.4);
  const at = (a: number): [number, number] => (along === 'u' ? [u + a, v] : [u, v + a]);
  if (st.cut === 'fins') {
    // many thin plates with an angled top edge
    const n = Math.round(len / 3.1);
    for (let i = 0; i < n; i++) p.bar([[-wide / 2, 4], [wide / 2, 4], [wide / 2, h * 0.68], [wide * 0.12, h], [-wide / 2, h]], 1.15, st.sink, ...at(-len / 2 + 0.7 + (i * (len - 1.4)) / (n - 1)), along);
    return;
  }
  const c = Math.min(4, wide * 0.28);
  const prof: Pts = [[-wide / 2, 4], [wide / 2, 4], [wide / 2, h - c * 1.5], [wide / 2 - c, h], [-wide / 2 + 1, h], [-wide / 2, h - 1]];
  const n = st.cut === 'steps' ? Math.round(len / 11) : st.cut === 'slash' ? 5 : Math.round(len / 7.5);
  const seg = len / n;
  for (let i = 0; i < n; i++) {
    const k = st.cut === 'steps' && i % 2 ? 0.84 : 1;
    const gap = st.cut === 'slash' && i % 2 ? 1 : 1.6;
    p.bar(prof.map(([a, y]): [number, number] => [a, y > 4 ? 4 + (y - 4) * k : y]), seg - gap, st.sink, ...at(-len / 2 + seg * (i + 0.5)), along, 0, 0.5);
  }
  // accent inlay in one of the channels
  const [au, av] = at(-len / 2 + seg * Math.max(1, Math.floor(n / 2)));
  p.put(along === 'u' ? 1.2 : wide - 3, h - 3, along === 'u' ? wide - 3 : 1.2, st.accent, au, av, 2, 0.2);
}

/** Low, sculpted heatsink over the chipset with the brand print. */
export function chipsetSink(p: Plan, pr: Print, st: BoardStyle, d: MotherboardDef, u: number, v: number, w: number, dd: number, cell: readonly [number, number, number, number]): void {
  p.put(w * 0.7, 2, dd * 0.7, swatch(0x0d0e10, 0.42), u, v);
  const h = 9.5;
  if (st.cut === 'fins' && d.tier <= 2) {
    p.put(w, 3, dd, st.sink, u, v, 2, 0.4);
    const n = Math.round(w / 3);
    for (let i = 0; i < n; i++) {
      const x = u - w / 2 + 0.8 + (i * (w - 1.6)) / (n - 1);
      if (Math.abs(x - u) < w * 0.2) for (const k of [-1, 1]) p.bit(1.1, h - 4, dd * 0.24, st.sink, x, v + k * dd * 0.38, 4.8);
      else p.bit(1.1, h - 4, dd, st.sink, x, v, 4.8);
    }
    p.put(w * 0.42, 1, dd * 0.5, st.sink, u, v, 5, 0.3);
    pr.up(cell, w * 0.00038, dd * 0.00046, p.x(u), p.y(6.1), p.z(v));
    return;
  }
  const x = w / 2, z = dd / 2;
  const pts: [number, number][] = st.cut === 'slash' ? [[-x + 9, -z], [x, -z], [x, z - 9], [x - 9, z], [-x, z], [-x, -z + 9]]
    : st.cut === 'chevron' ? [[-x, -z], [x - 8, -z], [x, -z + 8], [x, z], [-x + 8, z], [-x, z - 8]]
      : rectPts(0, 0, w, dd, st.cut === 'steps' ? 6 : 3);
  p.slab(pts.map(([a, b]): [number, number] => [u + a, v + b]), h - 2, st.sink, 2, 1.1);
  for (let i = 0; i < 4; i++) p.put(w * 0.72, 0.9, 1.1, swatch(0x0b0c0e, 0.6), u, v + z - 3.2 - i * 2.3, h - 0.55, 0.2);
  p.put(w * 0.72, 0.7, 1.2, st.accent, u, v - z + 3.4, h - 0.35, 0.2);
  pr.up(cell, w * 0.0008, dd * 0.00046, p.x(u), p.y(h + 0.1), p.z(v - dd * 0.12));
}

/** Prints shared by the heatsinks and covers. */
export function printLabels(pr: Print, st: BoardStyle, d: MotherboardDef, x: number, y: number): { chipset: [number, number, number, number]; cover: [number, number, number, number]; m2: [number, number, number, number] } {
  const bg = css(st.sinkHex);
  const ink = st.sinkHex > 0x808080 ? '#23262b' : '#e9ebef';
  return {
    chipset: pr.cell(x, y, 200, 120, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = ink;
      fit(g, d.brand.toUpperCase(), w / 2, h * 0.36, 52, w - 12, 'center', 'italic bold');
      g.fillStyle = css(st.accentHex);
      g.fillRect(w * 0.2, h * 0.58, w * 0.6, 4);
      g.fillStyle = ink;
      fit(g, d.chipset, w / 2, h * 0.8, 30, w - 20);
    }),
    cover: pr.cell(x, y + 124, 200, 40, (g, w, h) => {
      g.fillStyle = '#17181c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#eceef2';
      fit(g, st.name.toUpperCase(), w / 2, h / 2 + 1, 28, w - 10, 'center', 'italic bold');
    }),
    m2: pr.cell(x, y + 168, 200, 44, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = css(st.accentHex);
      for (let i = 0; i < 4; i++) { g.save(); g.transform(1, 0, -0.6, 1, 14 + i * 9, 0); g.fillRect(12, 6, 4, h - 12); g.restore(); }
      g.fillStyle = ink;
      fit(g, 'M.2 THERMAL GUARD', 124, h / 2 + 1, 17, 136);
    }),
  };
}
