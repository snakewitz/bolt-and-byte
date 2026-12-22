import * as THREE from 'three';
import { Builder, swatch } from './atlas';

/** A closed midi tower: steel body, mesh front with two intake fans, glass-free side panels, full rear. Front = +z. */
export function buildTower(size: readonly [number, number, number]): THREE.Object3D {
  const [w, h, d] = size;
  const b = new Builder();
  const steel = swatch(0x2b2e35, 0.48, 0.35);
  const panel = swatch(0x33373f, 0.42, 0.4);
  const dark = swatch(0x0b0c0f, 0.8);
  const metal = swatch(0xb4b9c1, 0.32, 0.9);
  const foot = 0.014;
  const y0 = -h / 2 + foot;
  const H = h - foot - 0.002;
  const cy = y0 + H / 2;
  const front = d / 2;
  // feet, body, separate side panels with a shadow gap
  for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(0.03, foot + 0.002, 0.05, dark, x * (w / 2 - 0.026), -h / 2 + foot / 2, z * (d / 2 - 0.05), 0.003);
  b.box(w - 0.008, H - 0.004, d - 0.03, steel, 0, cy, -0.012, 0.002);
  for (const s of [-1, 1]) {
    b.box(0.0045, H - 0.006, d - 0.034, panel, s * (w / 2 - 0.00225), cy, -0.012, 0.0012);
    b.box(0.0006, 0.09, 0.008, dark, s * (w / 2 - 0.0002), cy, -d / 2 + 0.03, 0);
  }
  // front bezel: frame around a recessed mesh with the fans behind it
  const bz = front - 0.011;
  const fr = 0.014;
  for (const s of [-1, 1]) b.box(fr, H, 0.022, steel, s * (w / 2 - fr / 2), cy, bz, 0.003);
  b.box(w - fr * 2 + 0.002, 0.03, 0.022, steel, 0, y0 + H - 0.015, bz, 0.002);
  b.box(w - fr * 2 + 0.002, 0.034, 0.022, steel, 0, y0 + 0.017, bz, 0.002);
  b.box(w - fr * 2, H - 0.06, 0.002, dark, 0, cy, bz - 0.009, 0);
  const mw = w - fr * 2;
  const my0 = y0 + 0.034;
  const mh = H - 0.064;
  for (const k of [0.3, 0.7]) {
    const fy = my0 + mh * k;
    b.add(new THREE.TorusGeometry(0.07, 0.004, 8, 32), swatch(0x35d0c0, 0.3), 0, fy, bz - 0.005);
    b.cyl(0.02, 0.02, 0.004, swatch(0x24272d, 0.5), 0, fy, bz - 0.006, 'z', 20);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      b.box(0.046, 0.02, 0.0016, swatch(0x24272d, 0.5), Math.cos(a) * 0.042, fy + Math.sin(a) * 0.042, bz - 0.006, 0, 0, 0, a + 0.4);
    }
  }
  for (let i = 0; i < 30; i++) b.box(0.0016, mh, 0.0016, steel, -mw / 2 + ((i + 0.5) / 30) * mw, my0 + mh / 2, bz + 0.004, 0);
  for (let i = 0; i < 22; i++) b.box(mw, 0.0012, 0.0012, steel, 0, my0 + ((i + 0.5) / 22) * mh, bz + 0.0034, 0);
  b.label('tower-logo', 128, 32, (g, pw, ph) => {
    g.fillStyle = '#2b2e35';
    g.fillRect(0, 0, pw, ph);
    g.fillStyle = '#d5d9df';
    g.font = 'bold 24px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('N O V A', pw / 2, ph / 2 + 1);
  }, 0.044, 0.011, 0, y0 + 0.017, front + 0.0002);
  // top: power button, USB, audio, magnetic dust filter
  const ty = y0 + H;
  b.cyl(0.008, 0.008, 0.002, metal, 0.06, ty, front - 0.03, 'y', 24);
  b.cyl(0.0052, 0.0052, 0.0024, steel, 0.06, ty, front - 0.03, 'y', 24);
  for (const x of [0.015, -0.01]) {
    b.box(0.0145, 0.0012, 0.007, metal, x, ty, front - 0.03, 0);
    b.box(0.0122, 0.0014, 0.0048, dark, x, ty + 0.0002, front - 0.03, 0);
  }
  b.cyl(0.0035, 0.0035, 0.0016, metal, -0.035, ty, front - 0.03, 'y', 16);
  b.cyl(0.0018, 0.0018, 0.002, dark, -0.035, ty, front - 0.03, 'y', 12);
  b.box(0.15, 0.0024, 0.28, dark, 0, ty, -0.04, 0.0008);
  for (let i = 0; i < 26; i++) b.box(0.14, 0.001, 0.0045, panel, 0, ty + 0.0012, -0.17 + i * 0.0104, 0);
  // rear: I/O shield, exhaust fan, slot covers, power supply
  const rz = -d / 2 + 0.0022;
  const back = (bw: number, bh: number, bd: number, s: typeof steel, x: number, y: number): Builder => b.box(bw, bh, bd, s, x, y, rz, 0);
  back(0.044, 0.155, 0.002, metal, 0.066, h / 2 - 0.115);
  const io: [number, number, number, number, number][] = [[0, 0.064, 0.013, 0.012, 0x2a5fb0], [0, 0.047, 0.013, 0.012, 0x2a5fb0], [0, 0.026, 0.015, 0.006, 0x0b0c0f], [0, 0.008, 0.016, 0.014, 0x0b0c0f], [0, -0.012, 0.013, 0.012, 0xb03030]];
  for (const [x, y, iw, ih, c] of io) b.box(iw, ih, 0.002, swatch(c), 0.066 + x, h / 2 - 0.115 + y, rz - 0.0008, 0);
  for (let i = 0; i < 3; i++) b.cyl(0.0034, 0.0034, 0.002, swatch([0x7fd08a, 0x6fb4e8, 0xe89ab0][i]!), 0.066, h / 2 - 0.15 - i * 0.0115, rz - 0.0008, 'z', 14);
  b.cyl(0.054, 0.054, 0.0014, dark, -0.022, h / 2 - 0.1, rz, 'z', 36);
  for (const r of [0.053, 0.04, 0.027, 0.014]) b.add(new THREE.TorusGeometry(r, 0.0009, 6, 36), metal, -0.022, h / 2 - 0.1, rz - 0.0012);
  for (const a of [0.785, 2.356]) b.box(0.106, 0.0016, 0.0012, metal, -0.022, h / 2 - 0.1, rz - 0.001, 0, 0, 0, a);
  for (let i = 0; i < 7; i++) back(0.105, 0.014, 0.0026, metal, 0.02, h / 2 - 0.215 - i * 0.0185);
  const py = y0 + 0.052;
  back(0.15, 0.084, 0.0022, dark, 0, py);
  for (let i = 0; i < 9; i++) back(0.07, 0.003, 0.0032, panel, -0.03, py - 0.032 + i * 0.008);
  back(0.03, 0.022, 0.0034, swatch(0x17181c), 0.043, py + 0.016);
  back(0.022, 0.014, 0.0038, dark, 0.043, py + 0.016);
  back(0.016, 0.022, 0.0036, swatch(0xc4231a, 0.4), 0.043, py - 0.016);
  return b.build();
}
