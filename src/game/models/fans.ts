import * as THREE from 'three';
import type { FanDef } from '../../sim/parts/types';
import { Builder, swatch, type Swatch } from './atlas';
import { fanRotor, mat } from './kit';
import { round, sheet } from './sheet';

/** Small print helper for atlas labels: one centered line. */
export const line = (text: string, bg: string, fg: string, size = 0.6) => (g: CanvasRenderingContext2D, w: number, h: number): void => {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = `bold ${Math.round(h * size)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 1, w - 6);
};

/** Axial fan frame around the origin, axis z, `s` wide and `t` deep: two flanges with screw holes, barrel, and the motor on four struts at the back (-z). */
export function fanFrame(s: number, t: number, frame: Swatch, brand: string): Builder {
  const b = new Builder();
  const r = s * 0.468;
  const hole = 0.0525 * (s < 0.1 ? s / 0.12 : 1);
  const corners = [-1, 1].flatMap((x) => [-1, 1].map((y) => round(x * hole, y * hole, 0.0022 * Math.min(1, s / 0.1))));
  const f = 0.0036 * (t / 0.025) + 0.0004;
  for (const z of [t / 2, -t / 2 + f]) sheet(b, frame, 'z+', z, [-s / 2, -s / 2, s / 2, s / 2], [round(0, 0, r, 40), ...corners], f, s * 0.05);
  // barrel between the flanges, flared at the intake
  const prof: [number, number][] = [[r, -t / 2], [r, t * 0.3], [r + 0.0012, t / 2], [r + 0.0022, t / 2], [r + 0.0022, -t / 2], [r, -t / 2]];
  b.add(new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x, y)).reverse(), 40), frame, 0, 0, 0, Math.PI / 2);
  // stator struts and motor plate with the maker's sticker on the back
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2 + 0.25;
    b.box(r * 0.8, 0.0042, 0.0022, frame, Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, -t / 2 + 0.0012, 0.0004, 0, 0, a + 0.2);
  }
  b.cyl(r * 0.31, r * 0.31, 0.003, frame, 0, 0, -t / 2 + 0.0016, 'z', 28);
  b.label(`fan-back-${brand}`, 80, 80, (g, w, h) => {
    g.fillStyle = '#e6e8ec';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#17191d';
    g.textAlign = 'center';
    g.font = 'bold 15px system-ui, sans-serif';
    g.fillText(brand, w / 2, 32, w - 14);
    g.font = '10px system-ui, sans-serif';
    g.fillText('DC 12V  0.20A', w / 2, 52, w - 10);
  }, r * 0.38, r * 0.38, 0, 0, -t / 2 - 0.0002, 0, Math.PI);
  return b;
}

/** Fan native pose: square frame, axis along z, intake side +z. */
export function buildFan(d: FanDef): THREE.Group {
  const g = new THREE.Group();
  const [w, , dd] = d.size;
  const noctua = d.brand === 'Noctua';
  const b = fanFrame(w, dd, swatch(noctua ? 0xcdb791 : d.color, 0.55), d.brand);
  // rubber anti-vibration pads and the cable stub that leads to the plug
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) b.add(new THREE.TorusGeometry(0.0036, 0.0011, 6, 14), swatch(noctua ? 0x7a4630 : 0x0d0e10, 0.9), x * 0.0525, y * 0.0525, z * (dd / 2 - 0.0004));
  b.tube([[0.004, -0.008, -dd / 2 + 0.002], [0.012, -w * 0.3, -dd / 2 + 0.0015], [0, -w / 2 + 0.014, -dd / 2 + 0.002]], 0.0016, swatch(0x101114, 0.7), 14, 6);
  g.add(b.build(true));
  if (d.rgb) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(w * 0.477, 0.0016, 8, 48), mat(0xf4eaff, 0.35, 0, 0xb44cff));
    (ring.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.55;
    ring.position.z = dd / 2 + 0.0004;
    g.add(ring);
  }
  fanRotor(g, w * 0.452, 0, 0, 0.001, 'z', noctua ? 0x6e3f2b : d.rgb ? 0xd4d8e0 : 0x1a1c21, d.mm === 140 ? 7 : 9);
  return g;
}
