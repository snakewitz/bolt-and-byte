import type { BoardLayout } from '../../data/boardLayouts';
import type { MotherboardDef } from '../../sim/parts/types';
import type { BoardStyle } from './boardStyle';
import { css, fit, seeded } from './partKit';

export interface SilkMark { text: string; u: number; v: number; size?: number; turn?: boolean; left?: boolean }

/** Paints the board surface: solder mask, traces, vias, brand graphic and silkscreen. `k` = pixels per millimeter. */
export function paintBoard(g: CanvasRenderingContext2D, k: number, L: BoardLayout, d: MotherboardDef, st: BoardStyle, marks: SilkMark[], outlines: [number, number, number, number][], slotsFrom: number): void {
  const r = seeded(d.id);
  const W = L.u, H = L.v;
  g.scale(k, k);
  g.fillStyle = css(d.pcbColor);
  g.fillRect(0, 0, W, H);
  // copper planes shimmer through the mask
  for (let i = 0; i < 26; i++) {
    g.fillStyle = r() > 0.5 ? 'rgba(255,255,255,0.022)' : 'rgba(0,0,0,0.16)';
    const x = r() * W, y = r() * H, w = 18 + r() * 50, h = 14 + r() * 40, c = 5;
    g.beginPath();
    g.moveTo(x + c, y); g.lineTo(x + w, y); g.lineTo(x + w, y + h - c); g.lineTo(x + w - c, y + h); g.lineTo(x, y + h); g.lineTo(x, y + c);
    g.fill();
  }
  brandGraphic(g, W, H, d, st);
  // bundles of parallel traces with 45 degree corners
  const bundle = (x0: number, y0: number, x1: number, y1: number, n: number, pitch: number, horizontalFirst: boolean): void => {
    g.strokeStyle = 'rgba(205,215,235,0.13)';
    g.lineWidth = 0.28;
    const dx = x1 - x0, dy = y1 - y0, m = Math.min(Math.abs(dx), Math.abs(dy));
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * pitch;
      const ox = horizontalFirst ? 0 : o, oy = horizontalFirst ? o : 0;
      g.beginPath();
      g.moveTo(x0 + ox, y0 + oy);
      if (horizontalFirst) { const s = (Math.abs(dx) - m) / 2; g.lineTo(x0 + Math.sign(dx) * s, y0 + oy); g.lineTo(x0 + Math.sign(dx) * (s + m), y0 + oy + Math.sign(dy) * m); }
      else { const s = (Math.abs(dy) - m) / 2; g.lineTo(x0 + ox, y0 + Math.sign(dy) * s); g.lineTo(x0 + ox + Math.sign(dx) * m, y0 + Math.sign(dy) * (s + m)); }
      g.lineTo(x1 + ox, y1 + oy);
      g.stroke();
    }
  };
  const cu = L.cpu.u, cv = L.cpu.v;
  for (let i = 0; i < 5; i++) bundle(cu + 24, cv - 30 + i * 15, W - 90 + 60, cv - 44 + i * 22, 9, 0.75, true); // memory
  bundle(cu - 12, cv + 24, 52, slotsFrom - 6, 14, 0.8, false);
  bundle(cu + 8, cv + 24, 96, slotsFrom - 6, 14, 0.8, false);
  bundle(cu + 20, cv + 26, L.u - 74, L.v - 82, 10, 0.8, false);
  bundle(L.u - 60, L.v - 60, L.u - 26, L.v - 46, 10, 0.8, true);
  bundle(L.u - 88, L.v - 58, 24, L.v - 36, 9, 0.8, true);
  bundle(14, 60, 14, L.v - 40, 6, 0.8, false);
  for (let i = 0; i < 34; i++) {
    const x = r() * W, y = r() * H;
    bundle(x, y, x + (r() - 0.5) * 44, y + (r() - 0.5) * 44, 1 + Math.floor(r() * 4), 0.8, r() > 0.5);
  }
  for (let i = 0; i < 520; i++) {
    const x = r() * W, y = r() * H;
    g.fillStyle = 'rgba(190,175,130,0.5)';
    g.beginPath(); g.arc(x, y, 0.36, 0, 7); g.fill();
    g.fillStyle = 'rgba(0,0,0,0.7)';
    g.beginPath(); g.arc(x, y, 0.15, 0, 7); g.fill();
  }
  // component outlines
  g.strokeStyle = 'rgba(232,234,226,0.8)';
  g.lineWidth = 0.32;
  for (const [u, v, w, h] of outlines) g.strokeRect(u - w / 2, v - h / 2, w, h);
  if (d.socket !== 'AM4') for (const a of [-39, 39]) for (const b of [-39, 39]) mountRing(g, cu + a, cv + b, 2.1, 3.4);
  for (const h of L.holes) mountRing(g, h.u, h.v, 2, 4.6);
  g.fillStyle = 'rgba(238,240,232,0.92)';
  for (const m of marks) {
    g.save();
    g.translate(m.u, m.v);
    if (m.turn) g.rotate(-Math.PI / 2);
    fit(g, m.text, 0, 0, m.size ?? 2.6, 200, m.left ? 'left' : 'center');
    g.restore();
  }
  // reference designators next to nothing in particular, like every real board
  for (let i = 0; i < 90; i++) fit(g, `${'RCQLU'[Math.floor(r() * 5)]}${Math.floor(r() * 900) + 10}`, r() * W, r() * H, 1.4, 20, 'center', '');
}

function mountRing(g: CanvasRenderingContext2D, u: number, v: number, r0: number, r1: number): void {
  g.fillStyle = '#b9bcc0';
  g.beginPath(); g.arc(u, v, r1, 0, 7); g.fill();
  g.fillStyle = '#8d9196';
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.beginPath(); g.arc(u + Math.cos(a) * (r0 + r1) / 2, v + Math.sin(a) * (r0 + r1) / 2, 0.4, 0, 7); g.fill(); }
  g.fillStyle = '#050505';
  g.beginPath(); g.arc(u, v, r0, 0, 7); g.fill();
}

/** The big printed graphic that makes a series recognisable from afar. */
function brandGraphic(g: CanvasRenderingContext2D, W: number, H: number, d: MotherboardDef, st: BoardStyle): void {
  const band = (x: number, w: number, color: string): void => {
    g.fillStyle = color;
    g.beginPath(); g.moveTo(x, H); g.lineTo(x + w, H); g.lineTo(x + w + H * 0.6, 0); g.lineTo(x + H * 0.6, 0); g.fill();
  };
  const accent = css(st.accentHex);
  if (/PRIME/.test(d.model)) {
    for (let i = 0; i < 3; i++) band(-90 + i * 100, 34 - i * 6, 'rgba(226,230,236,0.62)');
  } else if (d.brand === 'ASUS') {
    for (let i = 0; i < 16; i++) band(-150 + i * 26, 2.2, 'rgba(120,124,134,0.28)');
    g.globalAlpha = 0.8; band(10, 5, accent); g.globalAlpha = 1;
  } else if (d.brand === 'Gigabyte') {
    for (let i = 0; i < 9; i++) band(-60 + i * 9, 3, 'rgba(150,154,162,0.24)');
    g.globalAlpha = 0.85; band(34, 3.4, accent); g.globalAlpha = 1;
  } else if (d.brand === 'MSI') {
    g.strokeStyle = 'rgba(160,165,175,0.3)';
    g.lineWidth = 5;
    for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(W * 0.2 + i * 14, H * 0.42); g.lineTo(W * 0.34 + i * 14, H * 0.7); g.lineTo(W * 0.2 + i * 14, H); g.stroke(); }
    g.strokeStyle = accent;
    g.lineWidth = 2;
    g.beginPath(); g.moveTo(W * 0.12, H * 0.42); g.lineTo(W * 0.26, H * 0.7); g.lineTo(W * 0.12, H); g.stroke();
  } else {
    g.strokeStyle = accent;
    g.globalAlpha = 0.55;
    g.lineWidth = 1.2;
    for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(W * 0.62, H * 0.72, 24 + i * 9, 0.6 + i * 0.3, 3.4 + i * 0.4); g.stroke(); }
    g.globalAlpha = 1;
  }
}
