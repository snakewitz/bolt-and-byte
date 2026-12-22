import * as THREE from 'three';
import type { PlugType } from './ports';
import { Builder, swatch } from './atlas';

/** Molded cable plugs. Origin = contact plane, tip toward -z (into the socket), cable leaves toward +z at `exit`. */
export const PLUG_EXIT: Record<PlugType, number> = { hdmi: 0.05, rj45: 0.046, c13: 0.051, mains: 0.048 };

/** Side-profile extrusion (outline in the xy plane, depth along z), centered. */
function prism(pts: [number, number][], depth: number, bevel = 0.0008): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map((p) => new THREE.Vector2(...p)));
  const g = new THREE.ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2 });
  g.translate(0, 0, -depth / 2 + bevel);
  const n = g.getAttribute('position').count;
  g.clearGroups();
  g.setIndex(Array.from({ length: n }, (_, i) => i));
  return g;
}

export function plugParts(type: PlugType, cable: number): Builder {
  const b = new Builder();
  const body = swatch(type === 'rj45' ? cable : 0x1a1b1f, 0.5);
  const metal = swatch(0xc4c8cf, 0.28, 0.95);
  const gold = swatch(0xe0b04a, 0.3, 0.9);
  const groove = swatch(0x08090a, 0.8);
  const jacket = swatch(cable, 0.55);
  /** Ribbed strain relief that tapers into the cable. */
  const relief = (z0: number, z1: number, r: number, end: number): void => {
    b.cyl(end, r * 0.8, z1 - z0, body, 0, 0, (z0 + z1) / 2, 'z', 14);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const k = i / n;
      const rr = r * (1 - k) + (end + 0.0006) * k;
      b.cyl(rr, rr, ((z1 - z0) / n) * 0.55, body, 0, 0, z0 + ((i + 0.35) / n) * (z1 - z0), 'z', 14);
    }
    b.cyl(end * 0.9, end * 0.9, 0.006, jacket, 0, 0, z1, 'z', 10);
  };
  if (type === 'hdmi') {
    const o: [number, number][] = [[-0.0069, 0.0022], [-0.0069, 0.0004], [-0.0052, -0.0022], [0.0052, -0.0022], [0.0069, 0.0004], [0.0069, 0.0022]];
    b.add(prism(o, 0.012, 0.0002), metal, 0, 0, -0.001);
    b.add(prism(o.map(([x, y]) => [x * 0.86, y * 0.7]), 0.0004, 0.00005), groove, 0, 0, -0.0071);
    b.box(0.0095, 0.0007, 0.0006, gold, 0, 0, -0.0073);
    b.add(prism([[-0.0105, 0.005], [-0.0105, -0.001], [-0.0075, -0.0055], [0.0075, -0.0055], [0.0105, -0.001], [0.0105, 0.005]], 0.022, 0.0014), body, 0, 0, 0.0165);
    b.box(0.013, 0.0005, 0.012, groove, 0, 0.0049, 0.017);
    b.label('plug-hdmi', 96, 32, (g, w, h) => print(g, w, h, '#1a1b1f', 'HDMI'), 0.012, 0.004, 0, 0.0053, 0.017, -Math.PI / 2);
    relief(0.0275, 0.048, 0.0052, 0.0038);
  } else if (type === 'rj45') {
    const clear = swatch(0xdfe6ec, 0.12);
    b.box(0.0117, 0.008, 0.021, clear, 0, 0, 0.0005, 0.0005);
    for (let i = 0; i < 8; i++) {
      b.box(0.0005, 0.0012, 0.005, gold, -0.0036 + i * 0.00103, -0.0036, -0.0072);
      b.box(0.0008, 0.0006, 0.011, swatch([0xe88a2e, 0xf2f2f2, 0x3da35a, 0x2f6fb5, 0x9fc4ea, 0x8fd19e, 0x7a4a2a, 0xd8b999][i]!), -0.0036 + i * 0.00103, 0.00385, 0.002);
    }
    b.box(0.006, 0.0011, 0.015, clear, 0, 0.0058, 0, 0.0004, 0.16);
    b.box(0.0128, 0.0098, 0.014, body, 0, 0, 0.0175, 0.0018);
    b.box(0.0078, 0.003, 0.011, body, 0, 0.0063, 0.0125, 0.0012, 0.12);
    relief(0.0245, 0.044, 0.0045, 0.0032);
  } else if (type === 'c13') {
    const o: [number, number][] = [[-0.0115, 0.0072], [-0.0115, -0.0028], [-0.0072, -0.0072], [0.0072, -0.0072], [0.0115, -0.0028], [0.0115, 0.0072]];
    b.add(prism(o, 0.018), body, 0, 0, 0.004);
    for (const [x, y, w, h] of [[0, 0.0032, 0.0024, 0.0052], [-0.0065, -0.001, 0.0024, 0.0052], [0.0065, -0.001, 0.0024, 0.0052]] as const) b.box(w, h, 0.0006, groove, x, y, -0.0051);
    b.add(prism(o.map(([x, y]) => [x * 1.14, y * 1.2]), 0.018, 0.0024), body, 0, 0, 0.019);
    for (const x of [-0.0131, 0.0131]) for (let i = 0; i < 4; i++) b.box(0.0008, 0.008, 0.0012, groove, x, 0.002, 0.014 + i * 0.003);
    relief(0.0275, 0.049, 0.0075, 0.0058);
  } else {
    // round Schuko plug: the front half sits inside the socket well
    b.cyl(0.0182, 0.0182, 0.018, body, 0, 0, -0.006, 'z', 32);
    const prof = [[0.0001, 0.026], [0.009, 0.026], [0.0155, 0.022], [0.0192, 0.013], [0.0196, 0.004], [0.0182, 0.003]].map(([x, y]) => new THREE.Vector2(x!, y!));
    b.add(new THREE.LatheGeometry(prof.reverse(), 32), body, 0, 0, 0, Math.PI / 2);
    for (const x of [-0.0095, 0.0095]) {
      b.cyl(0.0024, 0.0024, 0.017, metal, x, 0, -0.0235, 'z', 12);
      b.add(new THREE.SphereGeometry(0.0024, 12, 8), metal, x, 0, -0.032);
    }
    for (const y of [-0.0176, 0.0176]) b.box(0.005, 0.0014, 0.014, metal, 0, y, -0.007);
    for (const a of [-1, 1]) for (let i = 0; i < 3; i++) b.box(0.001, 0.014, 0.0014, groove, a * (0.0191 - i * 0.0006), 0, 0.008 + i * 0.0035);
    relief(0.0245, 0.046, 0.0078, 0.0058);
  }
  return b;
}

function print(g: CanvasRenderingContext2D, w: number, h: number, bg: string, t: string): void {
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#c9ccd2';
  g.font = `bold ${Math.round(h * 0.8)}px system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(t, w / 2, h / 2 + 1);
}
