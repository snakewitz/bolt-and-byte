import * as THREE from 'three';
import type { RamDef } from '../../sim/parts/types';
import { swatch } from './atlas';
import { C } from './boardParts';
import { canvasMat } from './kit';
import { css, fit, MM, Plan, Print } from './partKit';

type Top = 'comb' | 'teeth' | 'angular' | 'steps' | 'crown' | 'flat' | 'bare';

/** Heat spreader family of a memory series. */
function family(d: RamDef): Top {
  if (/^DDR5$/.test(d.model)) return 'bare';
  if (/Dominator/.test(d.model)) return 'crown';
  if (/Trident|Vulcan/.test(d.model)) return 'angular';
  if (/Ripjaws V/.test(d.model)) return 'teeth';
  if (/LPX|Vengeance/.test(d.model)) return 'comb';
  if (/Ballistix|FURY/.test(d.model)) return 'steps';
  return 'flat';
}

/** Upper edge of the spreader from left to right: [x, drop below the top] in mm. */
function skyline(t: Top, w: number): [number, number][] {
  const x = w / 2;
  const out: [number, number][] = [];
  switch (t) {
    case 'teeth':
      for (let i = 0; i < 7; i++) { const a = -x + 4 + i * ((w - 8) / 7); out.push([a, 7], [a + 4, 0], [a + 13, 0], [a + (w - 8) / 7 - 0.8, 5]); }
      return [[-x, 9], ...out, [x, 9]];
    case 'comb':
      for (let i = 0; i < 9; i++) { const a = -x + 9 + i * ((w - 18) / 9), b = a + (w - 18) / 9; out.push([a + 1.4, 0], [b - 4, 0], [b - 3, 3], [b - 0.6, 3]); }
      return [[-x, 5], [-x + 5, 0], [-x + 9, 0], ...out, [x - 5, 0], [x, 5]];
    case 'angular':
      return [[-x, 8], [-x + 9, 0], [-20, 0], [-14, 4], [14, 4], [20, 0], [x - 9, 0], [x, 8]];
    case 'steps':
      return [[-x, 5], [-x + 4, 1.5], [-x + 24, 1.5], [-x + 27, 0], [-10, 0], [-6, 2.6], [6, 2.6], [10, 0], [x - 27, 0], [x - 24, 1.5], [x - 4, 1.5], [x, 5]];
    case 'crown':
      return [[-x, 14], [-x + 2, 13], [x - 2, 13], [x, 14]];
    default:
      return [[-x, 2], [-x + 2, 0], [x - 2, 0], [x, 2]];
  }
}

/** RAM native pose (mm): x = length, y = thickness, z = height with the contacts at -z. Every module ends at the same depth, so it reaches its slot. */
export function buildRam(d: RamDef): THREE.Group {
  const g = new THREE.Group();
  const w = d.size[0] * 1000, h = d.size[2] * 1000;
  const z0 = -17, z1 = z0 + h;
  const pcbTop = z0 + Math.min(31.2, h - 0.5);
  const t = family(d);
  const p = new Plan();
  const x = w / 2;
  const key = d.type === 'DDR5' ? 1.5 : 5.2;
  const pcb = swatch(t === 'bare' ? 0x1c5a38 : 0x15181b, 0.5);
  const n0 = z0 + 13, n1 = z0 + 17.5; // side notches for the latches
  p.slab([[-x, z0 + 1], [-x + 1, z0], [key - 0.8, z0], [key - 0.8, z0 + 3.6], [key + 0.8, z0 + 3.6], [key + 0.8, z0], [x - 1, z0], [x, z0 + 1], [x, n0], [x - 2.4, n0], [x - 2.4, n1], [x, n1], [x, pcbTop], [-x, pcbTop], [-x, n1], [-x + 2.4, n1], [-x + 2.4, n0], [-x, n0]], 1.3, pcb, -0.65);
  for (let i = 0; i < 76; i++) {
    const a = -x + 3 + i * ((w - 6) / 75);
    if (Math.abs(a - key) > 1.5) p.bit(1.15, 1.44, 3.6, C.gold(), a, z0 + 2.4, -0.72);
  }
  const pr = new Print(512, 256);
  if (t === 'bare') {
    // plain module: memory chips, power chip and a paper label
    for (const k of [-1, 1]) for (let i = 0; i < 8; i++) p.put(9.4, 1.1, 12, C.chip(), -x + 11 + i * 14.4 + (i > 3 ? 8.4 : 0), z0 + 14.5, k > 0 ? 0.65 : -1.75, 0.2);
    p.put(5, 1, 5, C.chip(), 0.5, z0 + 24, 0.65, 0.2);
    for (let i = 0; i < 40; i++) p.bit(1, 0.7, 0.6, i % 3 ? C.mlcc() : C.tin(), -x + 6 + i * 3.1, z0 + 6.6 + (i % 2) * 0.9, 0.65);
    const cell = pr.cell(0, 0, 512, 110, (c, cw, ch) => sticker(c, cw, ch, d));
    pr.up(cell, 0.052, 0.0112, -0.028, 1.9 * MM, (z0 + 14.5) * MM);
    g.add(p.b.build(true), pr.build(0.7, 0));
    return g;
  }
  const lightish = (d.color & 255) > 0x90;
  // silver spreaders are bare aluminium: a darker base keeps them from blowing out; prints use the same finish
  const white = d.color === 0xe8e8ee;
  const skinHex = lightish ? (white ? 0xd2d3d8 : 0x8b8f97) : d.color;
  const metal = white ? 0.05 : 0.5;
  const skin = swatch(skinHex, 0.42, metal);
  const trim = swatch(lightish ? 0x2b2d33 : 0x8d939c, 0.35, 0.8);
  const sw = w - 3, bottom = z0 + 6.2;
  const topZ = d.rgb && t !== 'crown' ? z1 - 5.5 : z1;
  const edge = skyline(t, sw).map(([a, drop]): [number, number] => [a, topZ - drop]);
  const outline: [number, number][] = [[-sw / 2 + 3, bottom], [-sw / 2, bottom + 2.4], [-sw / 2, n0 - 1], ...edge, [sw / 2, n0 - 1], [sw / 2, bottom + 2.4], [sw / 2 - 3, bottom]];
  const crest = Math.max(...edge.map(([, z]) => z));
  const flat = Math.min(...edge.map(([, z]) => z));
  for (const k of [-1, 1]) {
    const y = (lo: number, thick: number): number => (k > 0 ? lo : -lo - thick);
    p.slab(outline, 1.7, skin, y(1.5, 1.7), 0.5);
    p.bit(sw - 8, 1.2, flat - bottom - 4, C.chip(), 0, (flat + bottom) / 2, y(0.6, 1.2)); // memory chips and thermal pad behind the plate
    // raised plate or ribs give every series its own relief
    if (t === 'comb') for (let i = 0; i < 9; i++) for (const s of [-1, 1]) p.put(1.3, 0.7, flat - bottom - 5, skin, s * (sw * 0.27 + i * 3.6), (flat + bottom) / 2, y(3, 0.7), 0.3);
    else if (t === 'teeth') for (const s of [-1, 1]) for (let i = 0; i < 5; i++) p.slab([[s * (30 + i * 6), bottom + 3], [s * (32 + i * 6), bottom + 3], [s * (38 + i * 6), flat - 2], [s * (36 + i * 6), flat - 2]], 0.7, skin, y(3, 0.7), 0.25);
    else if (t === 'steps' || t === 'angular') for (const s of [-1, 1]) {
      p.slab([[s * 30, bottom + 2], [s * (sw / 2 - 5), bottom + 2], [s * (sw / 2 - 1.5), bottom + 6], [s * (sw / 2 - 1.5), flat - 1], [s * 40, flat - 1]], 0.8, t === 'angular' ? trim : skin, y(3, 0.8), 0.3);
      if (t === 'steps') p.slab([[s * 36, bottom + 5], [s * 54, bottom + 5], [s * 56, bottom + 7], [s * 38, bottom + 7]], 0.3, trim, y(3.7, 0.3));
    } else if (t === 'crown') for (let i = 0; i < 2; i++) p.put(sw - 6, 0.6, 0.9, trim, 0, flat - 2 - i * (flat - bottom - 4), y(3, 0.6), 0.2);
  }
  if (t === 'crown') {
    // milled top bar with cooling teeth, held by the light strip
    for (let i = 0; i < 24; i++) p.put(3.4, 7.4, 6, trim, -sw / 2 + 5 + i * ((sw - 10) / 23), z1 - 5.2, -3.7, 0.5);
    p.put(sw - 1, 6.4, 3, skin, 0, z1 - 9.2, -3.2, 0.6);
  } else if (!d.rgb) p.put(sw - 26, 3.4, 2, skin, 0, flat - 1.2, -1.7, 0.4); // spine closing the gap between both plates
  const ink = lightish ? '#1c1e22' : '#eceef1';
  const face = pr.cell(0, 0, 512, 150, (c, cw, ch) => {
    c.fillStyle = css(skinHex);
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = ink;
    fit(c, d.brand.toUpperCase(), cw / 2, ch * 0.32, 66, cw - 20, 'center', 'italic bold');
    fit(c, `${d.model.toUpperCase()}   ${d.type} ${d.gb}GB ${d.mts}`, cw / 2, ch * 0.76, 32, cw - 20);
  });
  const fw = 50, fd = Math.min((fw * 150) / 512, flat - bottom - 2.5);
  for (const k of [1, -1]) pr.quad(face, fw * MM, fd * MM, 0, k * 3.28 * MM, ((flat + bottom) / 2) * MM, (-k * Math.PI) / 2);
  // name on the upper edge: the side you see once the module is installed
  const nameZ = t === 'crown' ? z1 - 1 : crest;
  const name = pr.cell(0, 160, 512, 52, (c, cw, ch) => {
    c.fillStyle = css(skinHex);
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = ink;
    fit(c, d.model.toUpperCase(), cw / 2, ch / 2 + 2, 40, cw - 16);
  });
  if (!d.rgb) {
    p.put(46, 5.4, 1.6, skin, 0, nameZ - 0.7, -2.7, 0.3);
    pr.quad(name, 0.044, 0.0044, 0, 0, (nameZ + 0.2) * MM);
  } else {
    const glow = canvasMat(256, 8, (c) => {
      const grd = c.createLinearGradient(0, 0, 256, 0);
      ['#ff3d6e', '#ff9d2e', '#7dff6a', '#2ee6ff', '#5a6bff', '#d44dff'].forEach((q, i) => grd.addColorStop(i / 5, q));
      c.fillStyle = grd;
      c.fillRect(0, 0, 256, 8);
    }, 0.35, 0);
    glow.emissive.setHex(0xffffff);
    glow.emissiveMap = glow.map;
    glow.emissiveIntensity = 0.75;
    const bar = new Plan();
    if (t === 'crown') bar.put(sw - 4, 4.4, 2.4, C.white(), 0, z1 - 1.2, -2.2, 0.3);
    else bar.slab([[-sw / 2 + 1, flat - 3], [sw / 2 - 1, flat - 3], [sw / 2 - 1, z1 - 2.5], [sw / 2 - 4, z1], [-sw / 2 + 4, z1], [-sw / 2 + 1, z1 - 2.5]], 5.4, C.white(), -2.7, 0.7);
    const mesh = bar.b.build();
    const pos = mesh.geometry.getAttribute('position'), uv = mesh.geometry.getAttribute('uv');
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / (w * MM) + 0.5, 0.5);
    mesh.material = glow;
    mesh.castShadow = false;
    g.add(mesh);
  }
  for (const s of [-1, 1]) p.put(2, 5, 1.2, trim, s * (sw / 2 - 6), bottom + 1.4, -2.5, 0.3); // clips joining both plates
  g.add(p.b.build(true), pr.build(0.42, metal));
  return g;
}

function sticker(c: CanvasRenderingContext2D, w: number, h: number, d: RamDef): void {
  c.fillStyle = '#f1f1ee';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#17181b';
  fit(c, d.brand, 12, h * 0.28, 40, w * 0.5, 'left', 'italic bold');
  fit(c, `${d.gb}GB ${d.type}-${d.mts} CL${d.cl} UDIMM`, 12, h * 0.7, 26, w * 0.64, 'left');
  for (let i = 0; i < 34; i++) if ((i * 5) % 7 > 2) c.fillRect(w * 0.7 + i * 4, h * 0.16, 3, h * 0.66);
}
