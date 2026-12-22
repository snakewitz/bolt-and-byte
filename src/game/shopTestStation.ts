import * as THREE from 'three';
import { Builder, swatch } from './models/atlas';
import { buildMonitor, SCREEN_Y, SCREEN_Z } from './models/monitor';
import { buildTower } from './models/towerItem';
import { softBox } from './geo';
import type { ShopKit } from './shopKit';
import { extrude, font, geoOf, lathe, type P3, type ShopPens } from './shopShapes';
import { tower } from './shopShelves';
import { steelDrawer } from './shopSmallParts';
import { wood } from './surfaces';

/** Second bench: test monitor, microscope and soldering place. Same beech and steel as the big workbench. */
const X = -2.6;
const Z = -3.05;
const TOP = 0.93;

const steel = () => swatch(0xb4b9c1, 0.32, 0.9);
const dark = () => swatch(0x1b1d22, 0.5);
const rubber = () => swatch(0x15161a, 0.9);

/** Stereo microscope on a pillar stand with ring light; origin = center of the base plate, on the bench. */
function microscope(): Builder {
  const b = new Builder();
  const ivory = swatch(0xe6e4dc, 0.38);
  const gray = swatch(0x4a5059, 0.45, 0.2);
  b.box(0.2, 0.022, 0.26, ivory, 0, 0.013, 0, 0.008);
  for (const x of [-0.085, 0.085]) for (const z of [-0.115, 0.115]) b.cyl(0.01, 0.01, 0.004, rubber(), x, 0.002, z, 'y', 14);
  b.cyl(0.047, 0.047, 0.003, swatch(0x111214, 0.3), 0, 0.0245, 0.045, 'y', 40);
  for (const s of [-1, 1]) {
    b.box(0.012, 0.0014, 0.06, steel(), s * 0.062, 0.027, 0.03, 0, 0, s * 0.35);
    b.cyl(0.0055, 0.0055, 0.008, steel(), s * 0.074, 0.028, 0.0, 'y', 14);
  }
  // little board under inspection
  b.box(0.05, 0.0016, 0.036, swatch(0x1c5a34, 0.4), 0, 0.027, 0.045, 0);
  b.box(0.014, 0.0022, 0.014, dark(), -0.006, 0.0288, 0.043, 0);
  for (let i = 0; i < 6; i++) b.box(0.003, 0.0015, 0.0018, steel(), 0.012 + (i % 2) * 0.006, 0.0284, 0.033 + Math.floor(i / 2) * 0.009, 0);
  // pillar with focus carriage
  b.cyl(0.024, 0.027, 0.022, ivory, 0, 0.034, -0.09, 'y', 28);
  b.cyl(0.0125, 0.0125, 0.36, steel(), 0, 0.21, -0.09, 'y', 24);
  b.box(0.052, 0.07, 0.062, ivory, 0, 0.24, -0.084, 0.008);
  b.cyl(0.013, 0.013, 0.026, dark(), 0, 0.19, -0.09, 'y', 20);
  for (const s of [-1, 1]) {
    b.cyl(0.0205, 0.0205, 0.016, gray, s * 0.036, 0.24, -0.08, 'x', 26);
    b.cyl(0.012, 0.012, 0.012, steel(), s * 0.048, 0.24, -0.08, 'x', 22);
  }
  b.box(0.036, 0.038, 0.08, ivory, 0, 0.25, -0.025, 0.006);
  // head: ring holder, body, objective, ring light
  const hz = 0.045;
  b.cyl(0.044, 0.044, 0.03, ivory, 0, 0.25, hz, 'y', 36);
  b.add(lathe([[0.03, 0.178], [0.033, 0.182], [0.036, 0.205], [0.04, 0.235]], 32), gray, 0, 0, hz);
  b.cyl(0.0245, 0.0245, 0.006, swatch(0x20384a, 0.08, 0.3), 0, 0.179, hz, 'y', 28);
  b.add(lathe([[0.034, 0.17], [0.05, 0.17], [0.052, 0.173], [0.052, 0.186], [0.049, 0.189], [0.034, 0.189], [0.034, 0.17]], 40), dark(), 0, 0, hz);
  for (let i = 0; i < 16; i++) b.cyl(0.003, 0.003, 0.002, swatch(0xffffff, 0.2), Math.cos((i / 16) * 6.283) * 0.043, 0.1694, hz + Math.sin((i / 16) * 6.283) * 0.043, 'y', 8);
  b.add(extrude([[-0.034, 0], [0.05, 0], [0.056, 0.03], [0.03, 0.066], [-0.02, 0.07], [-0.036, 0.05]], 0.086, { bevel: 0.006 }), ivory, 0, 0.262, hz, 0, Math.PI / 2 + Math.PI);
  b.cyl(0.011, 0.011, 0.108, gray, 0, 0.288, hz, 'x', 22);
  // eyepieces lean towards the user
  for (const s of [-1, 1]) {
    const e = new Builder();
    e.cyl(0.0185, 0.0205, 0.04, ivory, 0, 0.012, 0, 'y', 28);
    e.cyl(0.0145, 0.0145, 0.03, dark(), 0, 0.045, 0, 'y', 26);
    e.add(lathe([[0.0165, 0.056], [0.0185, 0.06], [0.018, 0.074], [0.0205, 0.084], [0.017, 0.085], [0.012, 0.08], [0, 0.0795]], 26), rubber(), 0, 0, 0);
    b.merge(e, s * 0.031, 0.316, hz + 0.024, 0.72, 0, -s * 0.06);
  }
  b.tube([[0.03, 0.18, hz - 0.045], [0.05, 0.16, -0.04], [0.04, 0.08, -0.11], [0.03, 0.02, -0.15], [0.02, 0.004, -0.23], [0.02, 0.003, -0.32]], 0.0022, rubber(), 40, 6);
  return b;
}

/** Soldering station: display unit, iron in its spring stand, brass wool, solder spool. Origin = center of the unit, bench level. */
function soldering(p: ShopPens, wx: number, wz: number): Builder {
  const b = new Builder();
  const blue = swatch(0x2c5f96, 0.45);
  b.box(0.16, 0.092, 0.18, dark(), 0, 0.051, 0, 0.007);
  b.box(0.146, 0.08, 0.004, blue, 0, 0.051, 0.0895, 0.002);
  for (const x of [-0.06, 0.06]) for (const z of [-0.07, 0.07]) b.cyl(0.009, 0.009, 0.006, rubber(), x, 0.003, z, 'y', 14);
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) b.box(0.001, 0.045, 0.004, rubber(), s * 0.0802, 0.055, -0.06 + i * 0.012, 0);
  p.prints.face('solder-lcd', 128, 56, (g, w, h) => {
    g.fillStyle = '#081018'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffa53a'; font(g, 40, 'bold', 'monospace'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('350', w * 0.42, h / 2 + 2); font(g, 16); g.fillText('\u00b0C', w * 0.84, h * 0.32);
  }, 0.064, 0.028, wx - 0.03, TOP + 0.068, wz + 0.0918, { lit: true });
  b.cyl(0.0165, 0.018, 0.014, dark(), 0.045, 0.064, 0.097, 'z', 28);
  b.box(0.0022, 0.012, 0.002, swatch(0xf2f2f2, 0.5), 0.045, 0.071, 0.1045, 0);
  b.cyl(0.009, 0.009, 0.01, steel(), -0.045, 0.03, 0.096, 'z', 20);
  b.box(0.014, 0.02, 0.006, swatch(0xc4231a, 0.35), 0.052, 0.027, 0.0925, 0.002);
  // stand left of the unit: weighted foot, sponge tray, spiral holder with the iron
  const sx = -0.165;
  const sz = 0.115;
  b.box(0.09, 0.014, 0.12, dark(), sx, 0.008, sz, 0.005);
  b.add(lathe([[0.024, 0], [0.024, 0.016], [0.0265, 0.018], [0.027, 0], [0.024, 0]].reverse() as [number, number][], 28), steel(), sx, 0.014, sz + 0.028);
  for (let i = 0; i < 26; i++) b.add(new THREE.TorusGeometry(0.006 + (i % 3) * 0.002, 0.0009, 4, 12), swatch(0xc99a3c, 0.3, 0.9), sx + Math.cos(i * 2.4) * 0.012, 0.024 + (i % 4) * 0.002, sz + 0.028 + Math.sin(i * 2.4) * 0.012, i, i * 1.7);
  const iron = new Builder(); // axis = y, tip down
  const coil: P3[] = [];
  for (let i = 0; i <= 90; i++) coil.push([Math.cos(i * 0.698) * (0.0125 + i * 0.00004), 0.012 + i * 0.00088, Math.sin(i * 0.698) * (0.0125 + i * 0.00004)]);
  iron.tube(coil, 0.0012, steel(), 540, 5);
  iron.cyl(0.0034, 0.0034, 0.06, steel(), 0, 0.055, 0, 'y', 14);
  iron.cyl(0.0032, 0.0006, 0.014, swatch(0xc9b27a, 0.3, 0.8), 0, 0.018, 0, 'y', 12);
  iron.add(lathe([[0, 0.084], [0.013, 0.085], [0.014, 0.091], [0.0095, 0.096], [0.0088, 0.14], [0.0105, 0.175], [0.009, 0.196], [0.005, 0.202], [0.004, 0.225], [0, 0.226]], 22), blue, 0, 0, 0);
  iron.add(lathe([[0.0094, 0.1], [0.0102, 0.103], [0.0098, 0.138], [0.009, 0.14]], 22), rubber(), 0, 0, 0);
  const tilt = 0.8;
  const iy = 0.046;
  const iz = sz - 0.04;
  b.merge(iron, sx, iy, iz, tilt);
  b.box(0.01, 0.062, 0.006, steel(), sx, 0.044, iz + 0.022, 0.001);
  const end: P3 = [sx, iy + Math.cos(tilt) * 0.225, iz + Math.sin(tilt) * 0.225];
  b.tube([end, [sx + 0.012, end[1] + 0.006, end[2] + 0.025], [sx + 0.055, 0.12, end[2] + 0.02], [sx + 0.09, 0.03, end[2] - 0.03], [sx + 0.1, 0.006, end[2] - 0.06], [sx + 0.112, 0.012, 0.13], [-0.045, 0.03, 0.115], [-0.045, 0.03, 0.1]], 0.003, rubber(), 60, 8);
  // solder spool lying on its flange
  const sp: P3 = [0.02, 0, 0.16];
  b.add(lathe([[0.009, 0], [0.027, 0], [0.027, 0.003], [0.02, 0.004], [0.02, 0.032], [0.027, 0.033], [0.027, 0.036], [0.009, 0.036], [0.009, 0]], 32), swatch(0xe8e4da, 0.45), ...sp);
  for (let i = 0; i < 12; i++) b.add(new THREE.TorusGeometry(0.0215, 0.0013, 6, 32), steel(), sp[0], 0.0055 + i * 0.0023, sp[2], Math.PI / 2);
  b.tube([[sp[0] + 0.022, 0.03, sp[2]], [sp[0] + 0.036, 0.036, sp[2] + 0.014], [sp[0] + 0.05, 0.02, sp[2] + 0.024], [sp[0] + 0.062, 0.001, sp[2] + 0.02]], 0.0007, steel(), 20, 5);
  return b;
}

/** Third hand: weighted foot, two ball-jointed arms with crocodile clips, magnifier. */
function helpingHands(): { solid: Builder; lens: THREE.BufferGeometry } {
  const b = new Builder();
  b.add(lathe([[0, 0], [0.036, 0], [0.038, 0.004], [0.036, 0.013], [0.016, 0.017], [0, 0.0175]], 36), swatch(0x24272d, 0.4, 0.5));
  b.cyl(0.0032, 0.0032, 0.05, steel(), 0, 0.04, 0, 'y', 14);
  b.cyl(0.0028, 0.0028, 0.17, steel(), 0, 0.066, 0, 'x', 14);
  b.cyl(0.0075, 0.0075, 0.014, steel(), 0, 0.066, 0, 'z', 18);
  b.box(0.016, 0.004, 0.004, steel(), 0, 0.066, 0.011, 0.001);
  for (const s of [-1, 1]) {
    b.add(new THREE.SphereGeometry(0.0055, 16, 12), steel(), s * 0.084, 0.066, 0);
    b.cyl(0.0022, 0.0022, 0.04, steel(), s * 0.084, 0.069, 0.022, 'z', 10);
    const clip = new Builder();
    for (const k of [-1, 1]) clip.add(extrude([[0, 0], [0.012, 0.0055], [0.026, 0.0062], [0.046, 0.0012], [0.046, 0.0002], [0.026, 0.0036], [0.012, 0.0028]], 0.0055).scale(1, k, 1), steel());
    clip.box(0.018, 0.003, 0.0065, swatch(s < 0 ? 0xb3261e : 0x1b1c20, 0.5), 0.012, 0.0048, 0, 0.001);
    clip.box(0.018, 0.003, 0.0065, swatch(s < 0 ? 0xb3261e : 0x1b1c20, 0.5), 0.012, -0.0048, 0, 0.001);
    b.merge(clip, s * 0.084, 0.07, 0.04, 0, -Math.PI / 2 - s * 0.9);
  }
  // magnifier on its own arm, tilted towards the user
  b.tube([[0, 0.07, -0.004], [0, 0.1, -0.012], [0, 0.128, -0.004]], 0.0024, steel(), 14, 8);
  const tilt = -0.55;
  const c: P3 = [0, 0.162, 0.014];
  b.add(new THREE.TorusGeometry(0.036, 0.0034, 10, 40), swatch(0x24272d, 0.35, 0.4), ...c, tilt);
  const lens = new THREE.CylinderGeometry(0.0345, 0.0345, 0.003, 32).rotateX(Math.PI / 2 + tilt).translate(...c);
  return { solid: b, lens };
}

/** Lab power supply, 8-port switch: the measuring corner. Origin of each = center, bench level. */
function labSupply(p: ShopPens, wx: number, wz: number): Builder {
  const b = new Builder();
  b.box(0.17, 0.16, 0.2, swatch(0xcfd3d6, 0.45, 0.2), 0, 0.09, 0, 0.005);
  b.box(0.158, 0.148, 0.004, swatch(0x2a2d33, 0.5), 0, 0.09, 0.1, 0.002);
  for (const x of [-0.065, 0.065]) b.box(0.02, 0.012, 0.18, rubber(), x, 0.005, 0, 0.002);
  p.prints.face('lab-psu', 176, 72, (g, w, h) => {
    g.fillStyle = '#0a0d0b'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; g.textAlign = 'right';
    font(g, 34, 'bold', 'monospace'); g.fillStyle = '#ff4438'; g.fillText('12.00', 128, 20); g.fillStyle = '#58e07a'; g.fillText('01.85', 128, 54); font(g, 20); g.fillText('A', 156, 55); g.fillStyle = '#ff4438'; g.fillText('V', 156, 21);
  }, 0.12, 0.049, wx, TOP + 0.13, wz + 0.1026, { lit: true });
  for (const x of [-0.045, 0, 0.045]) {
    b.cyl(0.011, 0.012, 0.013, swatch(0x15161a, 0.4), x, 0.082, 0.108, 'z', 24);
    b.box(0.002, 0.009, 0.0016, swatch(0xf2f2f2, 0.5), x, 0.087, 0.1148, 0);
  }
  for (const [i, c] of [0x111214, 0x2e7d4f, 0xc4231a].entries()) {
    b.cyl(0.0085, 0.0095, 0.018, swatch(c, 0.4), -0.045 + i * 0.045, 0.042, 0.11, 'z', 20);
    b.cyl(0.0032, 0.0032, 0.0185, steel(), -0.045 + i * 0.045, 0.042, 0.1105, 'z', 12);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) b.box(0.001, 0.07, 0.005, rubber(), s * 0.0852, 0.095, -0.07 + i * 0.013, 0);
  return b;
}

function netSwitch(): Builder {
  const b = new Builder();
  b.box(0.24, 0.03, 0.11, swatch(0x2b3037, 0.42, 0.45), 0, 0.018, 0, 0.003);
  for (let i = 0; i < 8; i++) {
    const x = -0.095 + i * 0.022;
    b.box(0.0165, 0.0145, 0.002, steel(), x, 0.016, 0.0548, 0);
    b.box(0.0128, 0.0105, 0.002, swatch(0x060708, 0.9), x, 0.016, 0.0556, 0);
    b.box(0.003, 0.0018, 0.001, swatch(i < 3 ? 0x5dff8a : 0x2a3a30, 0.2), x - 0.004, 0.028, 0.0552, 0);
  }
  b.box(0.003, 0.003, 0.001, swatch(0x5dff8a, 0.2), 0.1, 0.018, 0.0552, 0);
  for (const x of [-0.1, 0.1]) b.box(0.02, 0.004, 0.09, rubber(), x, 0.002, 0, 0);
  return b;
}

export function buildTestStation(kit: ShopKit, p: ShopPens, clear: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  kit.group.add(g);
  kit.ghost(2.0, 0.06, 0.8, X, 0.9, Z, { collide: true, surface: 'test', parent: g });
  kit.ghost(1.9, 0.84, 0.7, X, 0.42, Z, { collide: true, parent: g });
  kit.ghost(0.6, 0.36, 0.03, X, 1.2, -3.2, { block: true, parent: g });
  kit.ghost(0.04, 0.18, 0.04, X, 0.99, -3.2, { block: true, parent: g });
  const top = new THREE.Mesh(softBox(1.992, 0.038, 0.792, { r: 0.003, tile: 0.7 }).translate(X, TOP - 0.0205, Z), wood(0xc08a52, 0.5).clone());
  const b = new Builder();
  const frame = swatch(0x2b3037, 0.5, 0.35);
  const inner = swatch(0x1c1f24, 0.7, 0.1);
  const edge = swatch(0x6f4a2a, 0.55);
  b.box(2.0, 0.036, 0.004, edge, X, TOP - 0.021, Z + 0.398, 0.0015);
  for (const s of [-1, 1]) b.box(0.004, 0.036, 0.8, edge, X + s * 0.998, TOP - 0.021, Z, 0.0015);
  for (const s of [-1, 1]) b.box(1.9, 0.042, 0.03, frame, X, 0.868, Z + s * 0.335, 0.003);
  // drawer pedestal left, leg frame right, low shelf between them
  b.box(0.6, 0.76, 0.66, frame, -3.25, 0.468, Z, 0.004);
  b.box(0.55, 0.088, 0.6, rubber(), -3.25, 0.045, Z - 0.02, 0.002);
  const list: [string, string][] = [['SOLDER', 'wire \u00b7 flux \u00b7 wick'], ['TEST LEADS', 'probes, clips'], ['SPARE PARTS', 'tested, working']];
  const hh = 0.745 / list.length;
  list.forEach(([t, s], i) => steelDrawer(b, p.prints, 0.58, hh - 0.008, -3.25, 0.843 - hh * (i + 0.5), Z + 0.349, t, s));
  for (const z of [-0.32, 0.32]) {
    b.box(0.04, 0.846, 0.04, frame, -1.68, 0.424, Z + z, 0.004);
    b.cyl(0.02, 0.022, 0.006, rubber(), -1.68, 0.003, Z + z, 'y', 18);
  }
  b.box(0.04, 0.04, 0.6, frame, -1.68, 0.16, Z, 0.004);
  b.box(1.26, 0.02, 0.62, frame, -2.31, 0.17, Z, 0.003);
  b.box(1.26, 0.5, 0.01, inner, -2.31, 0.6, Z - 0.335, 0);
  const meshes = [top, b.build(true)];
  for (const m of meshes) {
    m.castShadow = m.receiveShadow = true;
    m.raycast = () => undefined;
    g.add(m);
  }

  // machines waiting on the low shelf
  const s = p.b;
  s.raw(geoOf(buildTower([0.2, 0.44, 0.42])), -2.02, 0.4005, Z + 0.06);
  s.merge(tower('office'), -2.36, 0.1805, Z + 0.09);
  s.merge(tower('white'), -2.7, 0.1805, Z + 0.09);

  // on top
  s.raw(geoOf(buildMonitor()), X, TOP, -3.2);
  p.prints.face('test-screen', 256, 144, (c, w, h) => {
    c.fillStyle = '#0a1420'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(80,140,170,0.35)'; c.lineWidth = 1;
    for (let i = 1; i < 10; i++) { c.beginPath(); c.moveTo((i * w) / 10, 26); c.lineTo((i * w) / 10, 108); c.stroke(); }
    for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(0, 26 + i * 16.4); c.lineTo(w, 26 + i * 16.4); c.stroke(); }
    c.strokeStyle = '#ffd23a'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= w; x += 2) c.lineTo(x, 50 + Math.sin(x * 0.09) * 14); c.stroke();
    c.strokeStyle = '#35d0c0'; c.beginPath(); for (let x = 0; x <= w; x += 2) c.lineTo(x, Math.floor(x / 22) % 2 ? 78 : 98); c.stroke();
    c.fillStyle = '#e8f2f6'; font(c, 14); c.textAlign = 'left'; c.fillText('BENCH SCOPE', 8, 17); c.fillStyle = '#58e07a'; c.fillText('RUN', w - 38, 17);
    c.fillStyle = '#ffd23a'; font(c, 12); c.fillText('CH1  12.0 V', 8, 126); c.fillStyle = '#35d0c0'; c.fillText('CH2  5.0 V', 98, 126); c.fillStyle = '#9fb3bd'; c.fillText('2 ms', w - 40, 126);
  }, 0.5, 0.281, X, TOP + SCREEN_Y, -3.2 + SCREEN_Z + 0.0022, { lit: true });
  kit.ghost(0.2, 0.03, 0.26, -3.35, 0.945, -3.1, { block: true });
  s.merge(microscope(), -3.35, TOP + 0.0004, -3.1);
  kit.ghost(0.16, 0.1, 0.18, -3.0, 0.98, -3.15, { block: true });
  s.merge(soldering(p, -3.0, -3.15), -3.0, TOP + 0.0004, -3.15);
  // iron stand, spool and third hand keep their place free
  kit.ghost(0.3, 0.2, 0.17, -3.08, 1.03, -2.98, { block: true });
  const hands = helpingHands();
  s.merge(hands.solid, -3.42, TOP + 0.0004, -2.8);
  kit.add(hands.lens.translate(-3.42, TOP, -2.8), clear, false);
  kit.ghost(0.2, 0.2, 0.1, -3.42, 1.03, -2.79, { block: true });
  s.merge(labSupply(p, -1.8, -3.3), -1.8, TOP + 0.0004, -3.3);
  kit.ghost(0.17, 0.18, 0.21, -1.8, 1.02, -3.295, { block: true });
  s.merge(netSwitch(), -2.1, TOP + 0.0004, -3.36);
  kit.ghost(0.24, 0.04, 0.12, -2.1, 0.95, -3.36, { block: true });
  // fume arm: gooseneck from the back edge, funnel above the iron
  const blk = swatch(0x2a2d33, 0.55);
  s.cyl(0.036, 0.04, 0.014, blk, -3.18, TOP + 0.0075, -3.4, 'y', 28);
  const neck = new THREE.CatmullRomCurve3([[-3.18, 0.94, -3.4], [-3.18, 1.2, -3.41], [-3.175, 1.4, -3.3], [-3.17, 1.43, -3.13], [-3.165, 1.34, -3.03]].map((v) => new THREE.Vector3(...(v as P3))));
  s.add(new THREE.TubeGeometry(neck, 60, 0.0205, 14), blk);
  for (let i = 1; i < 46; i++) {
    const at = neck.getPointAt(i / 46);
    const t = neck.getTangentAt(i / 46);
    s.add(new THREE.TorusGeometry(0.0212, 0.0024, 5, 16).rotateX(-Math.atan2(t.y, t.z)), blk, at.x, at.y, at.z);
  }
  s.add(lathe([[0.062, 0], [0.064, 0.003], [0.03, 0.05], [0.0225, 0.062], [0.02, 0.062], [0.027, 0.048], [0.06, 0.002], [0.062, 0]], 32), swatch(0x3a4049, 0.4, 0.2), -3.1645, 1.296, -3.01, -0.42);
  return g;
}
