import * as THREE from 'three';
import type { CaseDef } from '../../sim/parts/types';
import { projectUv, softBox } from '../geo';
import { type Builder, swatch } from './atlas';
import { SKIRT } from './casePanel';
import { indexed, rect, round, sheet } from './sheet';

/** Front fascia per case: painted panel with an intake, or a framed perforated mesh. The I/O strip stays at the height the ports use. */
type Look = { kind: 'plain'; intake: 'slots' | 'sides' | 'grid' | 'none' } | { kind: 'mesh'; hole: 'hex' | 'tri' | 'round'; facets?: boolean; frame?: number };
const LOOK: Record<string, Look> = {
  'case-nzxt-h510': { kind: 'plain', intake: 'slots' },
  'case-coolermaster-q300l': { kind: 'plain', intake: 'grid' },
  'case-bequiet-pure-base-500dx': { kind: 'plain', intake: 'sides' },
  'case-coolermaster-nr200p': { kind: 'plain', intake: 'grid' },
  'case-fractal-node-202': { kind: 'plain', intake: 'none' },
  'case-thermaltake-core-v1': { kind: 'mesh', hole: 'round', frame: 0.02 },
  'case-corsair-4000d-airflow': { kind: 'mesh', hole: 'tri' },
  'case-corsair-3000d-airflow': { kind: 'mesh', hole: 'tri', frame: 0.02 },
  'case-fractal-meshify-c': { kind: 'mesh', hole: 'hex', facets: true, frame: 0.008 },
  'case-lianli-lancool-215': { kind: 'mesh', hole: 'round' },
};
const look = (d: CaseDef): Look => LOOK[d.id] ?? (d.style === 'mesh' ? { kind: 'mesh', hole: 'hex' } : { kind: 'plain', intake: 'slots' });

const TILE = 0.02;
const meshMats = new Map<string, THREE.MeshStandardMaterial>();
/** Perforated sheet metal: painted web, dark holes. */
function perforated(color: number, hole: 'hex' | 'tri' | 'round'): THREE.MeshStandardMaterial {
  const key = `${color}:${hole}`;
  const hit = meshMats.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  g.fillStyle = `#${color.toString(16).padStart(6, '0')}`;
  g.fillRect(0, 0, 128, 128);
  g.fillStyle = '#050607';
  const n = 4;
  const p = 128 / n;
  for (let j = -1; j <= n; j++) for (let i = -1; i <= n; i++) {
    const x = (i + (j % 2 ? 1 : 0.5)) * p;
    const y = (j + 0.5) * p;
    g.beginPath();
    const sides = hole === 'tri' ? 3 : hole === 'hex' ? 6 : 20;
    for (let k = 0; k < sides; k++) g.lineTo(x + Math.sin((k / sides) * 6.2832 + (hole === 'tri' && j % 2 ? Math.PI : 0)) * p * 0.4, y + Math.cos((k / sides) * 6.2832 + (hole === 'tri' && j % 2 ? Math.PI : 0)) * p * 0.4);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5, metalness: 0.4 });
  meshMats.set(key, m);
  return m;
}

/** Low-poly creased surface like the Meshify's front. */
function facets(w: number, h: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(w, h, 2, 6).toNonIndexed();
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const [x, y] = [p.getX(i), p.getY(i)];
    const edge = Math.abs(x) > w / 2 - 1e-4 || Math.abs(y) > h / 2 - 1e-4;
    if (!edge) {
      const k = Math.sin(y * 91 + 1.3);
      p.setXYZ(i, x + k * w * 0.24, y, 0.0035 + 0.0035 * Math.abs(Math.cos(y * 57)));
    }
  }
  g.computeVertexNormals();
  return indexed(g);
}

/** Adds the fascia to `b`; returns the perforated front as a separate mesh when the case has one. */
export function buildFront(d: CaseDef, b: Builder): THREE.Mesh | null {
  const [w, h, dd] = d.size;
  const l = look(d);
  const hd = dd / 2;
  const face = hd + 0.004; // the strip with the ports is recessed behind this
  const back = hd - 0.0185;
  const T = face - back;
  const zc = (face + back) / 2;
  const paint = swatch(d.color, 0.42, 0.2);
  const dark = swatch(0x0c0d10, 0.6);
  const mesh = swatch(0x1c1f24, 0.7, 0.3);
  const y0 = -h / 2 + SKIRT;
  const y1 = h / 2;
  const rowY = h / 2 - 0.035;
  const sw = Math.min(w - 0.014, 0.196);
  const sh = 0.03;
  // surround of the I/O strip
  const capH = y1 - (rowY + sh / 2);
  b.box(w, capH, T, paint, 0, y1 - capH / 2, zc, 0.003);
  for (const s of [-1, 1]) b.box((w - sw) / 2, sh + 0.002, T - 0.0006, paint, s * (sw / 2 + (w - sw) / 4), rowY, zc - 0.0003, 0.0008);
  b.box(sw + 0.002, sh + 0.002, 0.012, dark, 0, rowY, hd - 0.006, 0);
  const top = rowY - sh / 2;
  const H = top - y0;
  const cy = (top + y0) / 2;
  let front: THREE.Mesh | null = null;
  const logo = (y: number, z: number, bg: number, fg: string): void => {
    const lw = Math.min(0.05, w * 0.4);
    b.label(`case-logo-${d.id}`, 160, 32, (g, pw, ph) => {
      g.fillStyle = `#${bg.toString(16).padStart(6, '0')}`;
      g.fillRect(0, 0, pw, ph);
      g.fillStyle = fg;
      g.font = 'bold 24px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(d.brand, pw / 2, ph / 2 + 1, pw - 8);
    }, lw, lw / 5, 0, y, z);
  };
  const light = (d.color & 0xff) > 0x80;
  const ink = light ? '#4a4e56' : '#c9ced6';
  if (l.kind === 'mesh') {
    const f = l.frame ?? 0.013;
    const chin = 0.03;
    for (const s of [-1, 1]) b.box(f, H, T, paint, s * (w / 2 - f / 2), cy, zc, 0.0025);
    b.box(w - f * 2 + 0.002, chin, T - 0.0004, paint, 0, y0 + chin / 2, zc - 0.0002, 0.0015);
    b.box(w - f * 2 + 0.002, 0.006, T - 0.0004, paint, 0, top - 0.003, zc - 0.0002, 0.0015);
    const [mw, mh, my] = [w - f * 2, H - chin - 0.006, (y0 + chin + top - 0.006) / 2];
    b.box(mw + 0.002, mh + 0.002, 0.002, dark, 0, my, back + 0.006, 0);
    front = new THREE.Mesh(projectUv(l.facets ? facets(mw, mh) : softBox(mw, mh, 0.0015, { r: 0.0005 }), TILE), perforated(light ? 0xd4d6da : 0x2a2d33, l.hole));
    front.position.set(0, my, l.facets ? face - 0.006 : face - 0.0025);
    front.receiveShadow = front.castShadow = true;
    logo(y0 + chin / 2, face - 0.0002, d.color, ink);
    return front;
  }
  // painted panel: one big sheet with a real opening for the intake, 1.5 mm seam to the I/O part
  const holes: THREE.Path[] = [];
  const pt = top - 0.0015;
  const inX = w / 2 - 0.022;
  if (l.intake === 'slots') for (let i = 0; i < 7; i++) holes.push(rect(0, y0 + 0.046 + i * 0.0095, inX * 2, 0.0052, 0.0024));
  if (l.intake === 'sides') for (const s of [-1, 1]) for (let i = 0; i < 22; i++) holes.push(rect(s * (w / 2 - 0.028), y0 + 0.05 + (i * (H - 0.08)) / 21, 0.03, 0.006, 0.0026));
  if (l.intake === 'grid') {
    const n = Math.floor((inX * 2) / 0.0125);
    const m = Math.floor((H - 0.075) / 0.0125);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) holes.push(round((i - (n - 1) / 2) * 0.0125, y0 + 0.052 + j * 0.0125, 0.0046, 8));
  }
  sheet(b, paint, 'z+', face, [-w / 2 + 0.0008, y0, w / 2 - 0.0008, pt], holes, 0.0024, 0.003);
  for (const s of [-1, 1]) b.box(0.003, pt - y0 - 0.002, T - 0.001, paint, s * (w / 2 - 0.0015), (pt + y0) / 2, zc - 0.0005, 0.0012);
  for (const y of [y0 + 0.0015, pt - 0.0015]) b.box(w - 0.003, 0.003, T - 0.0034, paint, 0, y, zc - 0.0016, 0);
  if (holes.length) {
    // dust filter behind the openings: dark frame with a fine weave of ribs
    b.box(w - 0.008, H - 0.01, 0.001, dark, 0, cy, face - 0.0072, 0);
    const span = l.intake === 'slots' ? 0.07 : H - 0.05;
    const fy = l.intake === 'slots' ? y0 + 0.075 : cy + 0.005;
    for (let i = 0; i < 34; i++) b.box(0.0011, span, 0.0008, mesh, (i / 33 - 0.5) * (w - 0.034), fy, face - 0.0058, 0);
  }
  if (l.intake === 'sides') for (const s of [-1, 1]) b.box(0.0024, H - 0.06, 0.0012, swatch(0xe8f0ff, 0.3), s * (w / 2 - 0.05), cy + 0.008, face + 0.0002, 0.0004); // light bars
  logo(y0 + 0.02, face + 0.0002, d.color, ink);
  return front;
}
