import * as THREE from 'three';
import { boardPlaneX, psuBay, rearSlots } from '../../sim/machine/layout';
import type { CaseDef } from '../../sim/parts/types';
import { Builder, swatch } from './atlas';
import { buildCaseDetail } from './caseDetail';
import { buildFront } from './caseFront';
import { buildCage, buildTray, slotCover } from './caseInside';
import { buildPanel, PANEL_T, SKIRT } from './casePanel';
import { thumbParts } from './fasteners';
import { socketParts } from './ports';
import { honeycomb, rect, round, sheet, slotField } from './sheet';

export const WALL = 0.012;

export interface CaseShell {
  /** Everything except the left side panel. Front = +z, motherboard tray = +x. */
  body: THREE.Group;
  /** Left side panel (-x), centered on its own origin. */
  panel: THREE.Mesh;
  /** Where the panel's origin sits when attached. */
  panelAnchor: THREE.Vector3;
}

/** Steel chassis: rear wall with cut-outs, skins with folded edges and shadow gaps, feet, tray, cage and front. */
function buildBody(d: CaseDef): THREE.Mesh[] {
  const [w, h, dd] = d.size;
  const [hw, hh, hd] = [w / 2, h / 2, dd / 2];
  const b = new Builder();
  const white = d.color >= 0xe0e0e0;
  const paint = swatch(d.color, 0.42, 0.25);
  const chassis = swatch(white ? 0x7f858d : 0x33373e, 0.5, 0.4);
  const dark = swatch(0x0c0d10, 0.85);
  const cover = swatch(white ? 0x6d737b : 0x24272c, 0.45, 0.6);
  const floor = -hh + WALL;
  const bay = psuBay(d);
  const slots = rearSlots(d);
  const plane = boardPlaneX(d);
  const yAt = (v: number): number => hh - d.topGapMm / 1000 - v / 1000;
  const z1 = hd - 0.0195;

  // ---- rear wall (z- plane: u = -x) ----
  const holes: THREE.Path[] = [];
  const slotTop = slots.ys[0]! + 0.0104;
  const slotBot = slots.ys[slots.ys.length - 1]! - 0.0104;
  const ioX0 = plane - 0.045;
  if (yAt(-8) < hh - 0.003) holes.push(rect(-(ioX0 + plane + 0.001) / 2, (yAt(-8) + yAt(110)) / 2, plane + 0.001 - ioX0 - 0.002, yAt(-8) - yAt(110) - 0.002, 0.002));
  holes.push(rect(-(slots.x0 + slots.x1) / 2, (slotTop + slotBot) / 2, slots.x1 - slots.x0, slotTop - slotBot, 0.001));
  const pw = Math.min(bay.size[0], w - 0.03);
  holes.push(rect(-bay.pos[0], bay.pos[1], pw - 0.02, bay.size[1] - 0.012, 0.004));
  const fan = d.fanMounts.some((f) => f.startsWith('rear'));
  const fy = yAt(75);
  const fr = fan ? 0.057 : 0.04;
  holes.push(...honeycomb(-0.06, fy - 0.06, 0.06, fy + 0.06, 0.0085, (u, y) => Math.hypot(u, y - fy) < fr && -u < ioX0 - 0.006 && -u > -hw + 0.03 && y > slotTop + 0.008 && y < hh - 0.008));
  if (fan) for (const s of [-1, 1]) holes.push(round(0.0525, fy + s * 0.0525, 0.0021));
  sheet(b, paint, 'z-', -hd, [-hw + 0.0016, floor - 0.0012, hw - 0.0125, hh - 0.0014], holes);
  // slot covers from the third slot down (the top two belong to the graphics card, see caseDetail)
  slots.ys.forEach((y, i) => i > 1 && slotCover(b, cover, slots.x0, slots.x1, y, -hd));
  // folded return flange around the rear edge
  b.box(0.0012, h - 0.022, 0.012, chassis, -hw + 0.0132, 0.004, -hd + 0.0074, 0);

  // ---- outer skins, separated by shadow gaps ----
  const top = [-hw + 0.0126, -z1, hw - 0.0028, hd - 0.0002] as const;
  const mounts = d.fanMounts.filter((f) => f.startsWith('top')).map((f) => -(-hd + 0.09 + Number(f.split('-')[1]) * 0.125));
  const vents = mounts.length
    ? mounts.flatMap((v) => [...slotField(-0.056, v - 0.058, 0.056, v + 0.058, (x, y) => Math.hypot(x, Math.abs(y - v) + 0.006) < 0.06, 0.018), ...[-1, 1].map((s) => round(s * 0.0525, v - s * 0.0525, 0.0021))])
    : d.topGapMm > 20 ? slotField(-hw + 0.034, hd - 0.14, hw - 0.034, hd - 0.035) : [];
  sheet(b, paint, 'y+', hh, top, vents);
  b.box(0.0014, 0.009, z1 + hd, paint, hw - 0.0035, hh - 0.0052, (z1 - hd) / 2, 0.0004); // folded edges
  b.box(top[2] - top[0], 0.008, 0.0012, paint, (top[0] + top[2]) / 2, hh - 0.0046, -hd + 0.0007, 0.0004);
  b.box(0.0018, h - SKIRT - 0.0004, z1 + hd - 0.001, paint, hw - 0.0009, SKIRT / 2, (z1 - hd) / 2, 0.0008); // right side panel
  b.box(0.0105, 0.0012, z1 + hd - 0.004, paint, hw - 0.0062, -hh + SKIRT + 0.0008, (z1 - hd) / 2, 0.0003);
  // floor with an intake below the power supply, dust filter frame, feet
  const [, , pz] = bay.pos;
  sheet(b, chassis, 'y+', floor, [-hw + 0.0126, -z1, hw - 0.002, hd - 0.0012], slotField(-pw / 2 + 0.018, -pz - 0.05, pw / 2 - 0.018, -pz + 0.05));
  b.box(pw - 0.02, 0.0016, 0.12, dark, 0, floor - 0.0026, pz, 0);
  const fx = hw - 0.026;
  for (const x of fx > 0.03 ? [-fx, fx] : [0]) for (const z of [-hd + 0.045, hd - 0.055]) {
    b.cyl(0.0135, 0.0115, 0.0085, dark, x, -hh + 0.0062, z, 'y', 24);
    b.cyl(0.0118, 0.0118, 0.0022, swatch(0x24262a, 0.95), x, -hh + 0.0011, z, 'y', 24);
  }

  // ---- open side: chassis lip with the slots for the panel hooks (x- plane: u = z) ----
  const y0 = -hh + SKIRT;
  const D = z1 + hd;
  const hooks: THREE.Path[] = [];
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) hooks.push(rect(-hd + D * (0.14 + i * 0.24), (hh - 0.0004 + y0) / 2 + s * ((hh - 0.0004 - y0) / 2 - 0.0105), 0.017, 0.0072));
  sheet(b, chassis, 'x-', -hw + 0.0126, [-hd + 0.0014, floor - 0.0012, z1, hh - 0.0013], [rect((-hd + z1) / 2, (floor + hh) / 2, D - 0.026, hh - floor - 0.03, 0.006), ...hooks.filter((_, i) => i > 3 || floor + 0.004 < y0 + 0.0105 - 0.0036)]);

  // ---- front chassis wall with fan mounts (z- plane) ----
  const fronts = d.fanMounts.filter((f) => f.startsWith('front')).map((f) => hh - 0.115 - Number(f.split('-')[1]) * 0.125);
  const fh = fronts.flatMap((y) => [round(0, y, Math.min(0.056, hw - 0.02), 40), ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => round(sx * 0.0525, y + sy * 0.0525, 0.0021)))]);
  sheet(b, chassis, 'z-', z1, [-hw + 0.0016, floor, hw - 0.0125, hh - 0.0012], hw > 0.07 ? fh : []);
  for (const y of hw > 0.07 ? fronts : []) {
    // finger guard: a sheet with a fine honeycomb behind the opening
    sheet(b, dark, 'z-', z1 + 0.0016, [-0.06, y - 0.06, 0.06, y + 0.06], honeycomb(-0.056, y - 0.056, 0.056, y + 0.056, 0.0125, (u, v) => Math.hypot(u, v - y) < 0.051), 0.0006);
  }
  buildTray(d, b, chassis);
  buildCage(d, b);
  const front = buildFront(d, b);
  const body = b.build(true);
  return front ? [body, front] : [body];
}

const cache = new Map<string, THREE.Mesh[]>();

export function buildCaseShell(d: CaseDef): CaseShell {
  let parts = cache.get(d.id);
  if (!parts) cache.set(d.id, (parts = buildBody(d)));
  const body = new THREE.Group();
  for (const p of parts) {
    const m = p.clone();
    m.userData['shell'] = true;
    body.add(m);
  }
  return { body, panel: buildPanel(d), panelAnchor: new THREE.Vector3(-d.size[0] / 2 + PANEL_T / 2, 0, 0) };
}

/** Closed case as a carriable item (body + attached panel, blanking plates and thumbscrews). */
export function buildCaseItem(d: CaseDef): THREE.Group {
  const { body, panel, panelAnchor } = buildCaseShell(d);
  panel.position.copy(panelAnchor);
  body.add(panel);
  const [w, h, dd] = d.size;
  const extra = new Builder();
  for (const y of [h / 2 - 0.018, -h / 2 + 0.2 * h]) extra.merge(thumbParts(), -w / 2 + 0.016, y, -dd / 2 - 0.0012, -Math.PI / 2);
  extra.merge(socketParts('usb'), -0.03, h / 2 - 0.035, dd / 2 + 0.0005);
  buildCaseDetail({ c: d, mobo: false, gpu: false, psu: null }, extra);
  body.add(extra.build());
  return body;
}

