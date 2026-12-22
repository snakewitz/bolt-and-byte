import * as THREE from 'three';

/**
 * Shared, cached PBR materials with real surface structure (grain, brushing, powder coat, weave).
 * Use with `softBox(..., { tile })` / `projectUv` so the grain keeps its real-world scale.
 */
type Draw = (g: CanvasRenderingContext2D, s: number, rnd: () => number) => void;

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const texCache = new Map<string, THREE.CanvasTexture>();
function tex(key: string, size: number, srgb: boolean, draw: Draw): THREE.CanvasTexture {
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size, rng(key.length * 7919 + size));
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  texCache.set(key, t);
  return t;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
function cached(key: string, make: () => THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  let m = matCache.get(key);
  if (!m) matCache.set(key, (m = make()));
  return m;
}

/** Fine grey noise around mid grey: bump map of textured plastic and powder coat. */
const grain = (): THREE.CanvasTexture =>
  tex('grain', 256, false, (g, s, r) => {
    const img = g.createImageData(s, s);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 110 + r() * 50;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  });

const brush = (): THREE.CanvasTexture =>
  tex('brush', 512, false, (g, s, r) => {
    g.fillStyle = '#8c8c8c';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 2600; i++) {
      const v = Math.round(90 + r() * 130);
      g.fillStyle = `rgba(${v},${v},${v},0.22)`;
      g.fillRect(r() * s - 60, r() * s, 60 + r() * 300, 1);
    }
  });

/** Wood grain as brightness (multiplied with the material color); lines run along U. */
const woodGrain = (): THREE.CanvasTexture =>
  tex('wood', 1024, true, (g, s, r) => {
    g.fillStyle = '#e4e4e4';
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 260; i++) {
      const y = r() * s;
      const amp = 2 + r() * 7;
      const ph = r() * 6.28;
      const v = Math.round(95 + r() * 90);
      g.strokeStyle = `rgba(${v},${v - 6},${v - 14},${0.12 + r() * 0.3})`;
      g.lineWidth = 0.6 + r() * 2.4;
      g.beginPath();
      // whole waves only, so the texture tiles
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin((x / s) * 6.283 * (1 + (i % 3)) + ph) * amp);
      g.stroke();
    }
  });

/** Painted sheet metal / textured plastic. Tile 0.05. */
export const plastic = (color: number, rough = 0.55): THREE.MeshStandardMaterial =>
  cached(`pl${color}:${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, bumpMap: grain(), bumpScale: 0.25 }));

export const powderCoat = (color: number, rough = 0.5): THREE.MeshStandardMaterial =>
  cached(`pc${color}:${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.45, bumpMap: grain(), bumpScale: 0.35 }));

/** Brushed aluminium or steel. Tile 0.25. */
export const brushed = (color = 0xb9bec6, rough = 0.42): THREE.MeshStandardMaterial =>
  cached(`br${color}:${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough * 1.7, metalness: 0.92, roughnessMap: brush(), bumpMap: brush(), bumpScale: 0.12 }));

/** Wood with visible grain. Tile 0.7. */
export const wood = (color = 0xa9713f, rough = 0.55): THREE.MeshStandardMaterial =>
  cached(`wd${color}:${rough}`, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, map: woodGrain(), bumpMap: woodGrain(), bumpScale: 0.5 }));

export const cardboard = (color = 0xb98d5e): THREE.MeshStandardMaterial =>
  cached(`cb${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, map: woodGrain(), bumpMap: grain(), bumpScale: 0.3 }));

export const rubber = (color = 0x17181b): THREE.MeshStandardMaterial =>
  cached(`rb${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, bumpMap: grain(), bumpScale: 0.4 }));

export const chrome = (color = 0xe2e6ea): THREE.MeshStandardMaterial =>
  cached(`ch${color}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.16, metalness: 1 }));
