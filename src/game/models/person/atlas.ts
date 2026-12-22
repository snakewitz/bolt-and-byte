import * as THREE from 'three';

/** Shared texture atlas for all customers: fabrics, shirt prints and hair strands. Cached, never disposed. */
const CELLS = ['skin', 'cloth', 'denim', 'plaid', 'hair', 'gloss', 'metal', 'leather', 'stripe', 'rib', 'eye', 'flat', 'print0', 'print1', 'print2', 'print3'] as const;
export type Cell = (typeof CELLS)[number];

const N = 4;
const SIZE = 1024;
const S = SIZE / N;
const PAD = 6 / SIZE;

export function cellUv(cell: Cell, u: number, v: number): [number, number] {
  const i = CELLS.indexOf(cell);
  const k = 1 / N - PAD * 2;
  const c = (t: number): number => PAD + Math.min(1, Math.max(0, t)) * k;
  return [(i % N) / N + c(u), 1 - (Math.floor(i / N) + 1) / N + c(v)];
}

/** roughness, metalness (default: matte cloth) */
const SURFACE: Partial<Record<Cell, [number, number]>> = { skin: [0.6, 0], hair: [0.58, 0], gloss: [0.2, 0], metal: [0.32, 1], leather: [0.55, 0], eye: [0.1, 0], flat: [0.7, 0] };

type Ctx = CanvasRenderingContext2D;

function rnd(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function noise(g: Ctx, lo: number, hi: number, count: number, w: number, h: number, alpha: number): void {
  const r = rnd(count + w * 7 + h);
  for (let i = 0; i < count; i++) {
    const v = Math.round(lo + r() * (hi - lo));
    g.fillStyle = `rgba(${v},${v},${v},${alpha})`;
    g.fillRect(r() * S, r() * S, w * (0.5 + r()), h * (0.5 + r()));
  }
}

function strands(g: Ctx, lo: number, hi: number): void {
  const r = rnd(5);
  for (let i = 0; i < 420; i++) {
    const v = r() > 0.55 ? hi : lo;
    g.strokeStyle = `rgba(${v},${v},${v},${0.12 + r() * 0.25})`;
    g.lineWidth = 0.8 + r() * 2.2;
    const x = r() * S;
    g.beginPath();
    g.moveTo(x, -4);
    g.quadraticCurveTo(x + (r() - 0.5) * 16, S / 2, x + (r() - 0.5) * 10, S + 4);
    g.stroke();
  }
}

function word(g: Ctx, t: string, y: number, px: number): void {
  g.fillStyle = '#f6f3ea';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `800 ${px}px system-ui, sans-serif`;
  g.fillText(t, 128, y, 220);
}

const disc = (g: Ctx, x: number, y: number, r: number, c: string | CanvasGradient): void => {
  g.fillStyle = c;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.fill();
};

/** Colour layer: multiplied with the vertex colour, so fabrics are drawn in greys. Prints are cut out by alpha. */
function drawColor(cell: Cell, g: Ctx): void {
  if (!cell.startsWith('print')) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, S, S);
  }
  if (cell === 'cloth' || cell === 'rib') noise(g, 150, 255, 14000, 1.2, 1.2, 0.09);
  else if (cell === 'denim') {
    g.fillStyle = '#e4e4e4';
    g.fillRect(0, 0, S, S);
    noise(g, 90, 255, 12000, 1, 3.5, 0.11);
  } else if (cell === 'plaid') {
    for (let i = 0; i < 8; i++) {
      g.fillStyle = 'rgba(20,22,30,.42)';
      g.fillRect(i * 32, 0, 13, S);
      g.fillRect(0, i * 32, S, 13);
      g.fillStyle = 'rgba(255,250,235,.8)';
      g.fillRect(i * 32 + 21, 0, 2, S);
      g.fillRect(0, i * 32 + 21, S, 2);
    }
  } else if (cell === 'stripe') {
    g.fillStyle = 'rgba(25,28,38,.8)';
    for (let i = 0; i < 9; i++) g.fillRect(0, i * 28.5 + 6, S, 11);
  } else if (cell === 'hair') strands(g, 60, 255);
  else if (cell === 'print0') {
    disc(g, 128, 100, 34, '#ffb347');
    g.strokeStyle = '#f6f3ea';
    g.lineWidth = 10;
    g.beginPath();
    g.ellipse(128, 100, 78, 26, -0.4, 0, 7);
    g.stroke();
    word(g, 'NOVA', 206, 62);
  } else if (cell === 'print1') {
    g.fillStyle = '#f6f3ea';
    g.beginPath();
    g.roundRect(42, 52, 172, 84, 40);
    g.fill();
    for (const [x, tilt] of [[68, 0.4], [188, -0.4]] as const) {
      g.beginPath();
      g.ellipse(x, 128, 27, 42, tilt, 0, 7);
      g.fill();
    }
    g.fillStyle = '#23262e';
    g.fillRect(74, 73, 13, 42);
    g.fillRect(59.5, 87.5, 42, 13);
    for (const [x, y, c] of [[180, 74, '#e2574c'], [198, 93, '#ffb347'], [162, 93, '#3f8fd6'], [180, 112, '#46b06a']] as const) disc(g, x, y, 9, c);
    word(g, 'PLAYER ONE', 216, 38);
  } else if (cell === 'print2') {
    g.fillStyle = '#ffd24a';
    g.beginPath();
    for (const [x, y] of [[156, 12], [82, 112], [122, 112], [100, 178], [176, 78], [136, 78]] as const) g.lineTo(x, y);
    g.fill();
    word(g, 'ZIPDRIVE', 216, 48);
  } else if (cell === 'print3') {
    const s = g.createLinearGradient(0, 30, 0, 170);
    s.addColorStop(0, '#ffd24a');
    s.addColorStop(1, '#e2574c');
    disc(g, 128, 98, 74, s);
    for (let i = 0; i < 4; i++) g.clearRect(40, 104 + i * 16, 176, 4 + i * 2);
    word(g, 'ARCLIGHT', 216, 48);
  }
}

function drawBump(cell: Cell, g: Ctx): void {
  g.fillStyle = '#808080';
  g.fillRect(0, 0, S, S);
  if (cell === 'rib') {
    for (let i = 0; i < 48; i++) {
      g.fillStyle = i % 2 ? '#b8b8b8' : '#484848';
      g.fillRect((i * S) / 48, 0, S / 48, S);
    }
  } else if (cell === 'hair') strands(g, 20, 230);
  else if (cell === 'leather') noise(g, 80, 176, 1600, 4, 4, 0.3);
  else if (cell === 'cloth' || cell === 'plaid' || cell === 'stripe' || cell === 'denim') noise(g, 90, 166, 9000, 1.2, 1.2, 0.09);
}

function sheet(draw: (cell: Cell, g: Ctx) => void, srgb: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = SIZE;
  const g = c.getContext('2d')!;
  CELLS.forEach((cell, i) => {
    g.save();
    g.translate((i % N) * S, Math.floor(i / N) * S);
    g.beginPath();
    g.rect(0, 0, S, S);
    g.clip();
    draw(cell, g);
    g.restore();
  });
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

interface Atlas { map: THREE.Texture; rough: THREE.Texture; bump: THREE.Texture; glow: THREE.Texture }
let atlas: Atlas | null = null;

export function peopleAtlas(): Atlas {
  const fill = (f: (cell: Cell) => string) => (cell: Cell, g: Ctx): void => {
    g.fillStyle = f(cell);
    g.fillRect(0, 0, S, S);
  };
  const surf = (cell: Cell): string => {
    const [r, m] = SURFACE[cell] ?? [0.9, 0];
    return `rgb(0,${Math.round(r * 255)},${Math.round(m * 255)})`;
  };
  // glow: the hover highlight is softer on people than on objects
  return (atlas ??= { map: sheet(drawColor, true), bump: sheet(drawBump, false), rough: sheet(fill(surf), false), glow: sheet(fill(() => '#555555'), true) });
}
