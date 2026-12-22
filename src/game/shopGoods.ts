import * as THREE from 'three';
import { Builder, swatch } from './models/atlas';
import { extrude, font, ring, type P3, type PrintSheet, type Pt } from './shopShapes';
import { fanFrameParts } from './shopSmallParts';

/** Unpacked goods on display. Every builder faces +z and stands on y = 0. */

/** Graphics card leaning in an acrylic cradle, fans to the front. 0.29 x 0.13 m. */
export function showCard(accent: number, fans: 2 | 3): Builder {
  const b = new Builder();
  const L = fans === 3 ? 0.3 : 0.25;
  const body = swatch(0x24272d, 0.4, 0.2);
  const hot = swatch(accent, 0.35);
  const c = new Builder();
  const r = Math.min(0.045, L / fans / 2 - 0.004);
  const xs = Array.from({ length: fans }, (_, i) => -L / 2 + (L / fans) * (i + 0.5));
  const shroud: Pt[] = [[-L / 2, -0.05], [-L / 2 + 0.014, -0.06], [L / 2 - 0.02, -0.06], [L / 2, -0.042], [L / 2, 0.046], [L / 2 - 0.014, 0.06], [-L / 2 + 0.02, 0.06], [-L / 2, 0.044]];
  c.add(extrude(shroud, 0.01, { bevel: 0.0018, holes: xs.map((x) => ring(r, 32, x)) }), body, 0, 0, 0.018);
  c.box(L - 0.012, 0.11, 0.004, swatch(0x0b0c0e, 0.8), 0, 0, 0.0, 0);
  for (let i = 0; i < 52; i++) c.box(0.0008, 0.108, 0.018, swatch(0xa9afb7, 0.38, 0.9), -L / 2 + 0.012 + (i * (L - 0.024)) / 51, 0, 0.004, 0);
  for (const x of xs) {
    const f = fanFrameParts(r * 2.06, 0x17181b, 0x2a2d33, 0x3a3e46);
    c.merge(f, x, 0, 0.0135);
    c.add(new THREE.TorusGeometry(r + 0.0012, 0.0012, 6, 36), hot, x, 0, 0.0232);
  }
  c.box(0.05, 0.005, 0.002, hot, -L / 2 + 0.045, 0.0535, 0.0232, 0);
  c.box(L, 0.112, 0.002, body, 0, 0, -0.014, 0.0008);
  c.box(0.085, 0.01, 0.0016, swatch(0xc99a3c, 0.3, 0.9), -L / 2 + 0.075, -0.0625, -0.009, 0);
  c.box(0.0016, 0.12, 0.04, swatch(0xc4c9d0, 0.3, 0.9), -L / 2 - 0.004, 0.002, 0.004, 0);
  c.box(0.02, 0.012, 0.012, swatch(0x0b0c0e, 0.6), L / 2 - 0.07, 0.061, -0.004, 0.001);
  b.merge(c, 0, 0.08, 0, -0.22);
  const clear = swatch(0xc9d6db, 0.12);
  for (const s of [-1, 1]) b.add(extrude([[-0.05, 0], [0.055, 0], [0.055, 0.03], [0.046, 0.03], [0.038, 0.01], [-0.012, 0.01], [-0.036, 0.075], [-0.044, 0.075]], 0.005), clear, s * L * 0.3, 0, 0, 0, -Math.PI / 2);
  return b;
}

/** Gaming mouse, low detail for the display counters. Button side = -z like the real one on the desk. */
export function showMouse(shell: number, accent: number): Builder {
  const b = new Builder();
  const g = new THREE.SphereGeometry(1, 22, 9, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    // squarish outline, waist in the middle, highest point behind the center
    const k = 1 / Math.pow(Math.pow(Math.abs(x), 3) + Math.pow(Math.abs(z), 3) + 1e-6, 1 / 3) * Math.hypot(x, z);
    p.setXYZ(i, x * k * (0.031 - 0.0035 * Math.cos(z * 2.2)), Math.pow(y, 0.7) * (0.031 + 0.007 * z), z * k * 0.06);
  }
  g.computeVertexNormals();
  b.add(g, swatch(shell, 0.4), 0, 0.0015, 0);
  const dark = swatch(0x0e0f12, 0.7);
  b.box(0.0011, 0.004, 0.05, dark, 0, 0.0275, -0.032, 0, -0.32);
  b.cyl(0.0095, 0.0095, 0.0075, swatch(0x24272d, 0.85), 0, 0.0195, -0.034, 'x', 18);
  b.cyl(0.0097, 0.0097, 0.002, swatch(accent, 0.3), 0, 0.0195, -0.034, 'x', 18);
  b.tube([[0, 0.008, -0.057], [0.004, 0.004, -0.09], [0.03, 0.003, -0.12], [0.05, 0.003, -0.1], [0.045, 0.003, -0.08]], 0.0016, dark, 24, 5);
  return b;
}

/** Headset on a stand. */
export function showHeadset(accent: number, shell: number): Builder {
  const b = new Builder();
  const pad = swatch(0x1b1c20, 0.85);
  const body = swatch(shell, 0.4);
  const alu = swatch(0xb4b9c1, 0.32, 0.85);
  b.add(new THREE.CylinderGeometry(0.055, 0.06, 0.012, 36), swatch(0x24272d, 0.4), 0, 0.006, 0);
  b.cyl(0.006, 0.006, 0.225, alu, 0, 0.12, -0.012, 'y', 16);
  b.box(0.034, 0.012, 0.046, swatch(0x24272d, 0.5), 0, 0.236, 0, 0.005);
  const arc = (r: number, a: number): P3[] => Array.from({ length: 13 }, (_, i): P3 => { const t = a + (i / 12) * (Math.PI - a * 2); return [Math.cos(t) * r, 0.17 + Math.sin(t) * r, 0]; });
  b.tube(arc(0.0835, -0.1), 0.006, body, 36, 8);
  b.tube(arc(0.0755, 0.45), 0.0078, pad, 28, 8);
  for (const s of [-1, 1]) {
    const x = s * 0.076;
    b.box(0.007, 0.05, 0.016, alu, s * 0.085, 0.145, 0, 0.002);
    b.add(new THREE.CylinderGeometry(0.031, 0.037, 0.024, 30).scale(1, 1, 0.86), body, x + s * 0.008, 0.122, 0, 0, 0, -s * Math.PI / 2);
    b.add(new THREE.TorusGeometry(0.0265, 0.0105, 10, 28).scale(0.86, 1.12, 1).rotateY(Math.PI / 2), pad, x - s * 0.008, 0.122, 0);
    b.add(new THREE.TorusGeometry(0.022, 0.0018, 6, 30).rotateY(Math.PI / 2), swatch(accent, 0.3), x + s * 0.0205, 0.122, 0);
  }
  b.tube([[-0.086, 0.105, 0.012], [-0.092, 0.075, 0.05], [-0.075, 0.066, 0.082], [-0.05, 0.068, 0.095]], 0.0026, pad, 20, 7);
  b.add(new THREE.SphereGeometry(0.0072, 14, 10).scale(1.5, 1, 1), pad, -0.046, 0.068, 0.096);
  return b;
}

/** Flat wall monitor, screen art from the print sheet. Center (x, y, z) = back on the wall, turned by ry. */
export function wallScreen(b: Builder, p: PrintSheet, art: 0 | 1 | 2, w: number, h: number, x: number, y: number, z: number, ry: number): void {
  const m = new Builder();
  m.box(w, h, 0.018, swatch(0x17181b, 0.4), 0, 0, 0.046, 0.004);
  m.box(w * 0.6, h * 0.62, 0.02, swatch(0x24262b, 0.55), 0, -0.01, 0.03, 0.006);
  m.box(0.1, 0.1, 0.024, swatch(0x3a4049, 0.4, 0.4), 0, 0, 0.012, 0.002);
  m.box(w - 0.004, 0.018, 0.004, swatch(0x24272d, 0.4), 0, -h / 2 + 0.01, 0.0555, 0.001);
  m.box(0.012, 0.003, 0.001, swatch(0x5dff8a, 0.2), w / 2 - 0.03, -h / 2 + 0.01, 0.058, 0);
  b.merge(m, x, y, z, 0, ry);
  const o = 0.0556;
  p.face(`demo-${art}`, 240, 135, demoArt(art), w - 0.016, h - 0.03, x + Math.sin(ry) * o, y + 0.007, z + Math.cos(ry) * o, { ry, lit: true });
}

const demoArt = (i: 0 | 1 | 2) => (g: CanvasRenderingContext2D, w: number, h: number): void => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  const set = [['#1b1040', '#ff6a5a', '#ffc46b'], ['#041d2b', '#0f7c8a', '#a6f0d4'], ['#0b1a3a', '#3a63c9', '#cfe2ff']][i]!;
  sky.addColorStop(0, set[0]!); sky.addColorStop(0.62, set[1]!); sky.addColorStop(1, set[2]!);
  g.fillStyle = sky; g.fillRect(0, 0, w, h);
  if (i === 0) { // sunset racing game
    g.fillStyle = '#ffe9a8'; g.beginPath(); g.arc(w / 2, h * 0.56, 24, 0, 7); g.fill(); g.fillStyle = '#23123f'; g.beginPath(); g.moveTo(0, h * 0.62); for (let k = 0; k <= 12; k++) g.lineTo((k * w) / 12, h * (k % 2 ? 0.45 : 0.6)); g.lineTo(w, h); g.lineTo(0, h); g.fill();
    g.fillStyle = '#17181d'; g.beginPath(); g.moveTo(w * 0.46, h * 0.62); g.lineTo(w * 0.54, h * 0.62); g.lineTo(w * 0.95, h); g.lineTo(w * 0.05, h); g.fill(); g.fillStyle = '#fff'; for (let k = 0; k < 4; k++) g.fillRect(w / 2 - 1 - k, h * (0.66 + k * 0.09), 2 + k * 2, 3 + k * 2);
    g.fillStyle = '#d8261c'; g.beginPath(); g.roundRect(w / 2 - 24, h * 0.78, 48, 17, 5); g.fill(); g.fillStyle = '#16181c'; g.fillRect(w / 2 - 17, h * 0.74, 34, 8); g.fillStyle = '#ffd23a'; g.fillRect(w / 2 - 21, h * 0.82, 9, 4); g.fillRect(w / 2 + 12, h * 0.82, 9, 4);
  } else if (i === 1) { // forest valley
    for (let l = 0; l < 3; l++) { g.fillStyle = ['#0d5a5f', '#0a4347', '#062b2e'][l]!; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 6) g.lineTo(x, h * (0.5 + l * 0.14) - Math.abs(Math.sin(x * 0.05 + l * 2)) * 16 - ((x / 6) % 2) * (5 + l * 3)); g.lineTo(w, h); g.fill(); }
    g.fillStyle = '#e9fff5'; g.beginPath(); g.arc(w * 0.75, h * 0.25, 13, 0, 7); g.fill();
  } else { // desktop with windows
    g.fillStyle = '#f4f6f9'; g.beginPath(); g.roundRect(24, 18, 120, 78, 4); g.fill(); g.fillStyle = '#2f6bb0'; g.fillRect(24, 18, 120, 10); g.fillStyle = '#c3ccd6'; for (let k = 0; k < 6; k++) g.fillRect(32, 36 + k * 9, 70 + ((k * 29) % 34), 4);
    g.fillStyle = '#1b1f27'; g.beginPath(); g.roundRect(120, 46, 98, 62, 4); g.fill(); g.strokeStyle = '#35d0c0'; g.lineWidth = 2; g.beginPath(); for (let x = 0; x < 86; x += 4) g.lineTo(126 + x, 86 - Math.sin(x * 0.12) * 12 - x * 0.12); g.stroke(); g.fillStyle = 'rgba(10,14,24,0.8)'; g.fillRect(0, h - 11, w, 11); g.fillStyle = '#ffb347'; for (let k = 0; k < 6; k++) g.fillRect(6 + k * 12, h - 9, 7, 7);
  }
  g.fillStyle = '#fff'; font(g, 12, '900'); g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(['ARCLIGHT 165 Hz', 'NOVA 4K', 'FLUX OFFICE'][i]!, 8, i === 2 ? 13 : 16);
};

/** Potted rubber plant, about 1.1 m tall: glossy bent leaves on several stems. */
export function plant(): { pot: Builder; leaves: THREE.BufferGeometry[] } {
  const b = new Builder();
  const terracotta = swatch(0xa85a34, 0.8);
  b.add(new THREE.CylinderGeometry(0.19, 0.19, 0.018, 36), swatch(0x8e4a2a, 0.8), 0, 0.009, 0);
  b.add(new THREE.LatheGeometry([[0.115, 0.012], [0.125, 0.02], [0.16, 0.26], [0.178, 0.262], [0.18, 0.31], [0.166, 0.312], [0.16, 0.28], [0, 0.28]].map(([x, y]) => new THREE.Vector2(x, y)), 40), terracotta);
  const soil = new THREE.SphereGeometry(0.155, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.12, 1);
  b.add(soil, swatch(0x2c1d14, 0.95), 0, 0.278, 0);
  const leaves: THREE.BufferGeometry[] = [];
  const bark = swatch(0x6d5a3c, 0.8);
  const stems: [number, number, number, number][] = [[0.02, 0.1, 0.98, 0.2], [-0.05, 1.9, 0.8, 0.26], [0.05, 4.1, 0.86, 0.24], [-0.02, 5.4, 0.62, 0.3]];
  stems.forEach(([o, dir, h, lean], si) => {
    const at = (t: number): THREE.Vector3 => new THREE.Vector3(o + Math.cos(dir) * lean * t * t, 0.28 + (h - 0.2) * t, o * 0.6 + Math.sin(dir) * lean * t * t);
    b.tube([0, 0.33, 0.66, 1].map((t) => at(t).toArray() as P3), 0.0065, bark, 20, 7);
    const n = Math.round(h * 13);
    for (let i = 0; i < n; i++) {
      const t = 0.25 + (0.75 * (i + 0.6)) / n;
      const p = at(Math.min(1, t));
      const yaw = i * 2.4 + si;
      const len = 0.24 * (1.08 - 0.35 * t);
      const g = new THREE.PlaneGeometry(len, 0.082, 8, 4);
      const pos = g.getAttribute('position') as THREE.BufferAttribute;
      for (let k = 0; k < pos.count; k++) {
        const u = pos.getX(k) / len + 0.5;
        const v = pos.getY(k) / 0.041;
        const half = 0.05 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(Math.max(0, u), 0.8))), 0.75);
        pos.setXYZ(k, u * len, Math.abs(v) * 0.012 - u * u * 0.05 + 0.01, v * half);
      }
      g.computeVertexNormals();
      const up = 0.95 - t * 0.35 + (i % 3) * 0.12;
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0, yaw, t > 0.93 ? 1.2 : up * 0.6, 'YXZ')).setPosition(p);
      const c = new THREE.Color().setHSL(0.36 + (i % 4) * 0.008, 0.42, 0.17 + ((i * 7) % 5) * 0.022);
      const col = new Float32Array(pos.count * 3);
      for (let k = 0; k < pos.count; k++) {
        const vein = Math.floor(k / 9) === 2 ? 1.7 : 1;
        col.set([c.r * vein, c.g * vein, c.b * vein], k * 3);
      }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
      leaves.push(g.applyMatrix4(m));
    }
  });
  return { pot: b, leaves };
}
