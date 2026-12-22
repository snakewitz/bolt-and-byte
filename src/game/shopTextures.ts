import * as THREE from 'three';
import { rng } from './shopShapes';

/** Building materials of the room: painted brick, plaster, floor tiles, oak herringbone, ceiling tiles, slatwall. */
type G = CanvasRenderingContext2D;

function tex(size: number, srgb: boolean, draw: (g: G, s: number, r: () => number) => void, seed = 3): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size, rng(seed));
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const gray = (v: number, a = 1): string => `rgba(${v},${v},${v},${a})`;

/** Speckle that wraps around, for rollers, concrete and dust. */
function speckle(g: G, s: number, r: () => number, n: number, lo: number, hi: number, a: number, max: number): void {
  for (let i = 0; i < n; i++) {
    g.fillStyle = gray(Math.round(lo + r() * (hi - lo)), r() * a);
    g.fillRect(r() * s, r() * s, 1 + r() * max, 1 + r() * max);
  }
}

/** Running bond brick, 8 x 24 bricks. Tile 2 m. */
function bricks(bump: boolean): THREE.CanvasTexture {
  return tex(1024, !bump, (g, s, r) => {
    g.fillStyle = bump ? '#3a3a3a' : '#cfcfcf';
    g.fillRect(0, 0, s, s);
    const bw = s / 8;
    const bh = s / 24;
    for (let y = 0; y < 24; y++) for (let x = -1; x < 8; x++) {
      const px = x * bw + (y % 2 ? bw / 2 : 0);
      const v = bump ? 172 + r() * 40 : 226 + r() * 29;
      g.fillStyle = gray(Math.round(v));
      for (const ox of [0, s]) {
        if (x >= 0 && ox) continue;
        g.beginPath();
        g.roundRect(px + ox + 2.6, y * bh + 2.6, bw - 5.2, bh - 5.2, 5);
        g.fill();
      }
      if (bump) continue;
      g.fillStyle = 'rgba(0,0,0,0.13)'; // shaded lower edge
      g.fillRect(px + 4, (y + 1) * bh - 4.4, bw - 8, 1.8);
    }
    speckle(g, s, r, 9000, bump ? 90 : 160, 255, bump ? 0.22 : 0.12, 3);
  });
}

export function brickWall(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ map: bricks(false), bumpMap: bricks(true), bumpScale: 1.1, roughness: 0.66 });
}

/** Rolled wall paint. Tile 1 m. */
export function plaster(color: number): THREE.MeshStandardMaterial {
  const b = tex(512, false, (g, s, r) => {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, s, s);
    speckle(g, s, r, 16000, 70, 200, 0.3, 4);
  }, 11);
  return new THREE.MeshStandardMaterial({ color, bumpMap: b, bumpScale: 0.9, roughness: 0.88 });
}

/** Anti-static vinyl tiles, 4 x 4 of 0.5 m: marbled chips, thin joints, slightly different tones. Tile 2 m. */
export function workshopFloor(): THREE.MeshStandardMaterial {
  const map = tex(1024, true, (g, s, r) => {
    const q = s / 4;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
      const v = 74 + Math.floor(r() * 13);
      g.fillStyle = `rgb(${v},${v + 4},${v + 9})`;
      g.fillRect(x * q, y * q, q, q);
      for (let i = 0; i < 900; i++) {
        const c = [[118, 124, 132], [44, 47, 53], [146, 150, 154], [70, 88, 98]][Math.floor(r() * 4)]!;
        g.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${0.18 + r() * 0.42})`;
        g.save();
        g.translate(x * q + 4 + r() * (q - 8), y * q + 4 + r() * (q - 8));
        g.rotate(((x + y) % 2 ? 0.5 : -0.3) * Math.PI + r() * 0.9);
        g.fillRect(0, 0, 2 + r() * 8, 1 + r() * 2.2);
        g.restore();
      }
    }
    for (let i = 0; i < 4; i++) {
      g.fillStyle = '#25282d';
      g.fillRect(i * q - 1.2, 0, 2.4, s);
      g.fillRect(0, i * q - 1.2, s, 2.4);
      g.fillStyle = 'rgba(255,255,255,0.09)';
      g.fillRect(i * q + 1.4, 0, 1.2, s);
      g.fillRect(0, i * q + 1.4, s, 1.2);
    }
  }, 21);
  const rough = tex(512, false, (g, s, r) => {
    g.fillStyle = 'rgb(0,150,0)';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 240; i++) { // scuffs and polished spots
      g.fillStyle = `rgba(0,${r() < 0.5 ? 100 : 205},0,0.12)`;
      g.beginPath();
      g.ellipse(r() * s, r() * s, 10 + r() * 50, 4 + r() * 16, r() * 3, 0, 7);
      g.fill();
    }
  }, 22);
  return new THREE.MeshStandardMaterial({ map, roughnessMap: rough, roughness: 1, metalness: 0 });
}

/** Oak herringbone, blocks 0.4 x 0.1 m. Tile 1.6 m. */
export function oakHerringbone(): THREE.MeshStandardMaterial {
  const draw = (bump: boolean) => (g: G, s: number, r: () => number): void => {
    const c = s / 16;
    const n = 4;
    const plank = (x: number, y: number, w: number, h: number, seed: number): void => {
      const q = rng(seed * 7919 + 5);
      const l = 50 + q() * 15;
      g.save();
      g.beginPath();
      g.rect(x, y, w, h);
      g.clip();
      g.fillStyle = bump ? '#a8a8a8' : `hsl(${29 + q() * 5}, ${38 + q() * 8}%, ${l}%)`;
      g.fillRect(x, y, w, h);
      const lying = w > h;
      for (let i = 0; i < 15; i++) {
        const t = q();
        g.strokeStyle = bump ? gray(90, 0.35) : `hsla(24, 42%, ${l - 14 - q() * 12}%, ${0.18 + q() * 0.3})`;
        g.lineWidth = 0.7 + q() * 1.8;
        const o = (q() - 0.5) * 12;
        g.beginPath();
        if (lying) { g.moveTo(x, y + t * h); g.quadraticCurveTo(x + w / 2, y + t * h + o, x + w, y + t * h + o * 0.4); } else { g.moveTo(x + t * w, y); g.quadraticCurveTo(x + t * w + o, y + h / 2, x + t * w + o * 0.4, y + h); }
        g.stroke();
      }
      g.strokeStyle = bump ? '#000' : 'rgba(40,20,8,0.65)';
      g.lineWidth = 1.6;
      g.strokeRect(x, y, w, h);
      g.restore();
    };
    void r;
    for (let j = -n; j < 16 + n; j++) for (let i = -n; i < 16 + n; i++) {
      const k = (((i - j) % (2 * n)) + 2 * n) % (2 * n);
      const id = ((i + 32) % 16) * 16 + ((j + 32) % 16);
      if (k === 0) plank(i * c, j * c, n * c, c, id);
      else if (k === n) plank(i * c, (j - n + 1) * c, c, n * c, id + 400);
    }
  };
  return new THREE.MeshStandardMaterial({ map: tex(1024, true, draw(false)), bumpMap: tex(1024, false, draw(true)), bumpScale: 0.6, roughness: 0.42 });
}

/** Mineral fibre ceiling tiles in a T-bar grid, 2 x 2 of 0.6 m. Tile 1.2 m. */
export function ceilingTiles(): THREE.MeshStandardMaterial {
  const draw = (bump: boolean) => (g: G, s: number, r: () => number): void => {
    g.fillStyle = bump ? '#a0a0a0' : '#ecebe6';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = bump ? gray(20, 0.7) : `rgba(110,106,98,${0.12 + r() * 0.3})`;
      g.beginPath();
      g.ellipse(r() * s, r() * s, 0.8 + r() * 3.2, 0.7 + r() * 1.1, r() * 3, 0, 7);
      g.fill();
    }
    const q = s / 2;
    for (let i = 0; i <= 2; i++) for (const v of [0, 1]) {
      const bar = (o: number, w: number, c: string): void => { g.fillStyle = c; if (v) g.fillRect(i * q + o, 0, w, s); else g.fillRect(0, i * q + o, s, w); };
      bar(-13, 26, bump ? '#404040' : '#bdbbb4');
      bar(-10, 20, bump ? '#f0f0f0' : '#fbfaf7');
    }
  };
  return new THREE.MeshStandardMaterial({ map: tex(1024, true, draw(false), 31), bumpMap: tex(1024, false, draw(true), 31), bumpScale: 0.6, roughness: 0.92 });
}

/** View through the frosted street window: soft sky and blurred houses. Multiplied with the daylight color. */
export function streetBlur(): THREE.CanvasTexture {
  return tex(256, true, (g, s, r) => {
    const sky = g.createLinearGradient(0, 0, 0, s);
    sky.addColorStop(0, '#ffffff'); sky.addColorStop(0.7, '#e9f0f2'); sky.addColorStop(1, '#cfd6d4');
    g.fillStyle = sky; g.fillRect(0, 0, s, s);
    g.filter = 'blur(5px)';
    let x = -10;
    while (x < s) {
      const w = 30 + r() * 40;
      const h = 60 + r() * 80;
      const v = 150 + Math.floor(r() * 50);
      g.fillStyle = `rgb(${v},${v - 6},${v - 14})`;
      g.fillRect(x, s - h, w, h);
      g.fillStyle = 'rgba(70,85,100,0.55)';
      for (let wy = s - h + 12; wy < s - 14; wy += 22) for (let wx = x + 7; wx < x + w - 8; wx += 16) g.fillRect(wx, wy, 8, 12);
      x += w + 2;
    }
    g.fillStyle = 'rgba(86,122,80,0.85)';
    for (const [cx, cy, q] of [[40, 200, 34], [66, 216, 28], [190, 210, 30]] as const) { g.beginPath(); g.arc(cx, cy, q, 0, 7); g.fill(); }
    g.filter = 'none';
  }, 41);
}

/** Row of houses across the street, 24 x 8 m. */
export function facades(): THREE.MeshStandardMaterial {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 384;
  const g = c.getContext('2d')!;
  const r = rng(51);
  const cols = ['#b98f74', '#d8cdb8', '#9fa9ad', '#c9a98a', '#8f7466', '#cfd3cf'];
  let x = 0;
  for (let i = 0; x < 1024; i++) {
    const w = 130 + Math.floor(r() * 70);
    const top = 20 + Math.floor(r() * 60);
    g.fillStyle = cols[i % cols.length]!; g.fillRect(x, top, w, 384 - top);
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x, top, w, 7); g.fillRect(x + w - 2, top, 2, 384);
    const n = Math.floor(w / 38);
    for (let f = 0; f < 3; f++) for (let k = 0; k < n; k++) {
      const wx = x + (w - n * 36) / 2 + k * 36 + 8;
      const wy = top + 26 + f * 74;
      g.fillStyle = '#efece4'; g.fillRect(wx - 3, wy - 3, 26, 42);
      g.fillStyle = '#4c5d6b'; g.fillRect(wx, wy, 20, 36);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.beginPath(); g.moveTo(wx, wy + 24); g.lineTo(wx + 16, wy); g.lineTo(wx, wy); g.fill();
      g.fillStyle = '#efece4'; g.fillRect(wx + 9, wy, 2, 36);
    }
    // ground floor: shop window with awning
    g.fillStyle = '#2c3138'; g.fillRect(x + 8, 292, w - 16, 92);
    g.fillStyle = '#8fa3ad'; g.fillRect(x + 14, 308, w - 58, 66); g.fillRect(x + w - 38, 300, 22, 84);
    for (let k = 0; k < (w - 16) / 10; k++) { g.fillStyle = k % 2 ? '#f3efe6' : ['#b3261e', '#2e7d4f', '#2f6bb0'][i % 3]!; g.fillRect(x + 8 + k * 10, 284, 10, 18); }
    x += w;
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.95 });
  m.color.setScalar(2.1); // the houses face away from the sun
  return m;
}
