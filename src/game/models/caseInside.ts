import type * as THREE from 'three';
import { BOARD_LAYOUTS } from '../../data/boardLayouts';
import { boardToCase, cageFront, CAGE_EAR_Z, psuBay } from '../../sim/machine/layout';
import type { CaseDef, FormFactor } from '../../sim/parts/types';
import { type Builder, swatch } from './atlas';
import { rect, round, sheet } from './sheet';

const WALL = 0.012;

/** Motherboard tray with grommets and tie-down loops, PSU bay guides. */
export function buildTray(d: CaseDef, b: Builder, chassis: ReturnType<typeof swatch>): void {
  const [w, h, dd] = d.size;
  const [hw, hh, hd] = [w / 2, h / 2, dd / 2];
  const ff: FormFactor = d.formFactors.includes('atx') ? 'atx' : d.formFactors.includes('matx') ? 'matx' : 'itx';
  const L = BOARD_LAYOUTS[ff];
  const yAt = (v: number): number => hh - d.topGapMm / 1000 - v / 1000;
  const bay = psuBay(d);
  const psuTop = bay.pos[1] + bay.size[1] / 2;
  const z0 = -hd + 0.0014;
  const z1 = hd - 0.0195;
  const holes: THREE.Path[] = [];
  const at = hw - WALL;
  const cpu = boardToCase(d, ff, L.cpu);
  holes.push(rect(cpu[2], cpu[1], 0.105, 0.095, 0.008)); // cooler back-plate access
  const rubber = swatch(0x101114, 0.9);
  const lip = swatch(0x1d1f23, 0.8);
  const grommet = (z: number, y: number, gw: number, gh: number): void => {
    holes.push(rect(z, y, gw, gh, 0.006));
    sheet(b, rubber, 'x-', at - 0.0014, [z - gw / 2 - 0.003, y - gh / 2 - 0.003, z + gw / 2 + 0.003, y + gh / 2 + 0.003], [rect(z, y, gw - 0.004, gh - 0.004, 0.005)], 0.002, 0.008);
    // two rubber lips that meet in the middle
    const tall = gh > gw;
    for (const s of [-1, 1]) sheet(b, lip, 'x-', at + 0.0005, tall ? [z + (s > 0 ? 0.0005 : -gw / 2), y - gh / 2 + 0.001, z + (s > 0 ? gw / 2 : -0.0005), y + gh / 2 - 0.001] : [z - gw / 2 + 0.001, y + (s > 0 ? 0.0005 : -gh / 2), z + gw / 2 - 0.001, y + (s > 0 ? gh / 2 : -0.0005)], [], 0.0008);
  };
  const loop = (z: number, y: number): void => {
    // stamped cable-tie bridge
    b.box(0.003, 0.0045, 0.013, chassis, at - 0.0018, y, z, 0.0009);
    for (const s of [-1, 1]) b.box(0.0004, 0.0032, 0.0042, rubber, at - 0.0002, y + s * 0.0044, z, 0);
  };
  const zc = -hd + WALL + L.u / 1000 + 0.02;
  if (zc + 0.016 < z1) {
    for (const v of [62, 142, 222]) {
      const y = yAt(v);
      if (v + 40 > L.v + 10 || y - 0.036 < -hh + 0.03) continue;
      grommet(zc, y, 0.022, 0.062);
      loop(zc, y - 0.0385);
    }
  }
  if (d.topGapMm >= 30) for (const u of [55, 170]) grommet(-hd + WALL + u / 1000, yAt(-15), 0.05, 0.013);
  const yb = yAt(L.v + 12);
  if (yb - 0.012 > psuTop) for (const u of [60, 150]) grommet(-hd + WALL + u / 1000, yb, 0.05, 0.013);
  sheet(b, chassis, 'x-', at, [z0, -hh + WALL, z1, hh - 0.0012], holes);
  // PSU bay: side guides, rear stop and a foam strip on the floor
  const [px, py, pz] = bay.pos;
  const floor = -hh + WALL;
  for (const s of [-1, 1]) {
    const x = px + s * (bay.size[0] / 2 + 0.0022);
    if (Math.abs(x) > hw - WALL - 0.002) continue;
    b.box(0.0014, 0.014, bay.size[2] - 0.05, chassis, x, floor + 0.007, pz - 0.015, 0.0004);
    b.box(0.007, 0.0014, bay.size[2] - 0.05, chassis, x + s * 0.003, floor + 0.0008, pz - 0.015, 0.0003);
  }
  void py;
}

/** Drive cage: perforated steel frame with one pull-out tray per bay. Drives face the open side; the ears take the drive screws. */
export function buildCage(d: CaseDef, b: Builder): void {
  const n35 = d.bays35;
  const n25 = d.bays25;
  if (!n35 && !n25) return;
  const [w, h, dd] = d.size;
  const floor = -h / 2 + WALL;
  const zc = dd / 2 - 0.14;
  const x0 = cageFront(d);
  const x1 = Math.min(0.06, w / 2 - WALL - 0.002);
  const steel = swatch(0xa7adb5, 0.4, 0.7);
  const tray = swatch(0x24272c, 0.55, 0.15);
  const green = swatch(0x2fae62, 0.45);
  const dark = swatch(0x07080a, 0.9);
  const bays: { y: number; big: boolean; i: number }[] = [];
  for (let i = 0; i < n35; i++) bays.push({ y: -h / 2 + 0.05 + i * 0.04, big: true, i });
  for (let i = 0; i < n25; i++) bays.push({ y: -h / 2 + 0.05 + (n35 + i) * 0.035, big: false, i });
  const top = bays[bays.length - 1]!.y + (n25 ? 0.014 : 0.019);
  const zs = 0.0765;
  const cx = (x0 + x1) / 2;
  const deep = x1 - x0;
  // side walls with punched windows, top plate, front flanges
  for (const s of [-1, 1]) {
    const holes = bays.flatMap(({ y }) => [-0.3, 0, 0.3].map((k) => rect(cx + k * deep, y, deep * 0.2, 0.012, 0.003)));
    sheet(b, steel, 'z+', zc + s * zs + 0.0006, [x0, floor, x1, top], holes);
    const f: [number, number] = s > 0 ? [zc + zs - 0.0006, zc + zs + 0.012] : [zc - zs - 0.012, zc - zs + 0.0006];
    sheet(b, steel, 'x-', x0, [f[0], floor, f[1], top], bays.map(({ y }) => round(zc + s * CAGE_EAR_Z, y, 0.0018, 8)));
    b.box(deep, 0.0012, 0.012, steel, cx, floor + 0.0006, zc + s * (zs + 0.006), 0); // feet riveted to the floor
  }
  sheet(b, steel, 'y+', top, [x0, -zc - zs, x1, -zc + zs], [-0.045, 0, 0.045].map((k) => rect(cx, -zc + k, deep * 0.62, 0.026, 0.006)));
  for (const { y, big, i } of bays) {
    const pan = big ? y - 0.0146 : y - 0.0051;
    // guide rails on both walls
    for (const s of [-1, 1]) b.box(deep - 0.004, 0.0012, 0.004, steel, cx, pan - 0.0012, zc + s * (zs - 0.0025), 0);
    // tray: skeleton floor, side arms, ears, name plate and release tab
    sheet(b, tray, 'y+', pan + 0.0006, [x0 + 0.001, -zc - 0.0742, x1 - 0.004, -zc + 0.0742], [-0.036, 0.036].map((k) => rect(cx, -zc + k, deep * 0.66, 0.052, 0.006)), 0.0014);
    for (const s of [-1, 1]) {
      const armH = big ? 0.016 : 0.009;
      b.box(deep - 0.008, armH, 0.0011, tray, cx - 0.002, pan + armH / 2, zc + s * 0.0746, 0.0003);
      const u = zc + s * CAGE_EAR_Z;
      sheet(b, tray, 'x-', x0 - 0.0024, [u - 0.0068, y - (big ? 0.0146 : 0.0085), u + 0.0068, y + 0.0085], [round(u, y, 0.002)], 0.002, 0.002);
    }
    b.box(0.0024, big ? 0.0062 : 0.0058, 0.148, tray, x0 - 0.0012, pan - 0.0012, zc, 0.0006);
    b.box(0.0036, 0.005, 0.02, green, x0 - 0.0026, pan - 0.0012, zc + 0.058, 0.0008);
    b.box(0.0004, 0.0016, 0.012, dark, x0 - 0.0045, pan - 0.0012, zc + 0.058, 0);
    b.label(`bay-${big ? 35 : 25}-${i}`, 128, 16, (g, pw, ph) => {
      g.fillStyle = '#24272c';
      g.fillRect(0, 0, pw, ph);
      g.fillStyle = '#d5d9df';
      g.font = 'bold 13px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(`${big ? '3.5"' : '2.5"'} DRIVE ${i + 1}`, pw / 2, ph / 2 + 1);
    }, 0.036, 0.0045, x0 - 0.0026, pan - 0.0012, zc - 0.02, 0, -Math.PI / 2);
  }
}

/** One perforated blanking plate with its bent end tab. */
export function slotCover(b: Builder, s: ReturnType<typeof swatch>, x0: number, x1: number, y: number, z: number): void {
  const holes: THREE.Path[] = [];
  const n = Math.floor((x1 - x0 - 0.016) / 0.0085);
  for (let i = 0; i < n; i++) holes.push(rect(-(x0 + 0.012 + i * 0.0085), y, 0.0048, 0.0112, 0.002));
  sheet(b, s, 'z-', z - 0.0012, [-x1 - 0.002, y - 0.0089, -x0 + 0.012, y + 0.0089], holes, 0.0012, 0.0015);
}
