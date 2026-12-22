import * as THREE from 'three';
import { Builder, swatch } from './atlas';
import { plate } from './sockets';

/** Center height of the 0.5 x 0.28 m screen above the desk, and the z of its glass. */
export const SCREEN_Y = 0.31;
export const SCREEN_Z = -0.0045;

/** 23" monitor: thin bezel, bulged back with vents, neck with cable hole, flat foot and a port dock on the foot's right side. */
export function buildMonitor(): THREE.Mesh {
  const b = new Builder();
  const shell = swatch(0x1d1f24, 0.5, 0.05);
  const bezel = swatch(0x0c0d10, 0.35);
  const alu = swatch(0x9aa0aa, 0.35, 0.85);
  const dark = swatch(0x050607, 0.9);
  const w = 0.514;
  const top = SCREEN_Y + 0.147;
  const bottom = 0.147;
  const h = top - bottom;
  const cy = (top + bottom) / 2;
  // frame: outer rim, black glass border behind the screen, slightly deeper chin
  b.add(plate(w, h, 0.004, 0.014, [], 0.0012), bezel, 0, cy, SCREEN_Z - 0.0006);
  const rim = 0.0035;
  for (const s of [-1, 1]) b.box(rim, h, 0.017, shell, s * (w / 2 - rim / 2), cy, -0.0115, 0.0012);
  b.box(w, rim, 0.017, shell, 0, top - rim / 2, -0.0115, 0.0012);
  b.box(w, 0.0195, 0.0172, shell, 0, bottom + 0.00975, -0.0112, 0.0014);
  // back: a soft bulge that swallows the electronics
  const NX = 28;
  const NY = 18;
  const back = new THREE.PlaneGeometry(w - 0.003, h - 0.003, NX, NY).rotateY(Math.PI);
  const p = back.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / (w / 2);
    const y = p.getY(i) / (h / 2);
    const edge = Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x), 6)), 0.5) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(y), 6)), 0.5);
    const hump = Math.exp(-Math.pow(Math.abs(x) / 0.62, 6) - Math.pow(Math.abs(y + 0.12) / 0.72, 6));
    p.setZ(i, -0.0185 - 0.009 * edge - 0.02 * hump);
  }
  back.computeVertexNormals();
  b.add(back, shell, 0, cy, 0);
  for (let i = 0; i < 17; i++) b.box(0.006, 0.0022, 0.004, dark, -0.104 + i * 0.013, cy + 0.052, -0.0465, 0);
  for (let i = 0; i < 17; i++) b.box(0.006, 0.0022, 0.004, dark, -0.104 + i * 0.013, cy + 0.045, -0.0467, 0);
  // power inlet on the back, low on the right side seen from the front
  b.box(0.034, 0.026, 0.012, dark, 0, bottom + 0.043, -0.0455, 0.002);
  // print on the chin
  const chin = (t: string, px: number, color: string) => (g: CanvasRenderingContext2D, pw: number, ph: number): void => {
    g.fillStyle = '#1d1f24';
    g.fillRect(0, 0, pw, ph);
    g.fillStyle = color;
    g.font = `bold ${px}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(t, pw / 2, ph / 2 + 1);
  };
  b.label('mon-logo', 128, 28, chin('A R C L I G H T', 17, '#c9ced6'), 0.05, 0.0109, 0, bottom + 0.0098, -0.0024);
  b.label('mon-pwr', 32, 32, (g) => {
    g.fillStyle = '#1d1f24';
    g.fillRect(0, 0, 32, 32);
    g.strokeStyle = '#e8ebf0';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(16, 18, 9, -0.9, Math.PI + 0.9);
    g.moveTo(16, 5);
    g.lineTo(16, 17);
    g.stroke();
  }, 0.0085, 0.0085, 0.2, bottom + 0.0095, -0.0024);
  // neck: tapered column with a cable hole, tilting hinge at the panel
  const side = new THREE.Shape([[-0.03, 0.012], [0.004, 0.012], [-0.03, 0.2], [-0.034, 0.3], [-0.058, 0.3], [-0.058, 0.18]].map(([x, y]) => new THREE.Vector2(x, y)));
  const neck = new THREE.ExtrudeGeometry(side, { depth: 0.05, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 });
  neck.clearGroups();
  neck.setIndex(Array.from({ length: neck.getAttribute('position').count }, (_, i) => i));
  b.add(neck.translate(0, 0, -0.025), alu, 0, 0, -0.004, 0, -Math.PI / 2);
  b.box(0.085, 0.085, 0.016, shell, 0, 0.29, -0.05, 0.003);
  b.cyl(0.0145, 0.0145, 0.054, dark, 0, 0.085, -0.028, 'z', 24);
  // foot
  b.add(plate(0.23, 0.165, 0.018, 0.011, [], 0.002), alu, 0, 0.0125, -0.01, -Math.PI / 2);
  for (const x of [-0.09, 0.09]) for (const z of [-0.07, 0.05]) b.cyl(0.008, 0.008, 0.003, dark, x, 0.0012, z, 'y', 16);
  // dock: HDMI + USB hub, outlets face right
  b.box(0.05, 0.045, 0.17, shell, 0.125, 0.0225, 0, 0.005);
  b.box(0.0006, 0.028, 0.118, bezel, 0.1499, 0.0225, -0.034, 0);
  const dock = (g: CanvasRenderingContext2D, pw: number, ph: number): void => {
    g.fillStyle = '#1d1f24';
    g.fillRect(0, 0, pw, ph);
    g.fillStyle = '#e8ebf0';
    g.font = 'bold 20px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.save();
    g.translate(pw / 2, ph * 0.31);
    g.fillText('USB', 0, 0);
    g.restore();
    g.fillText('HDMI', pw / 2, ph * 0.72);
  };
  // text reads from the right side of the desk, next to the sockets it names
  b.label('mon-dock', 64, 128, dock, 0.036, 0.075, 0.127, 0.0453, -0.0265, -Math.PI / 2);
  // captive lead from the dock up through the cable hole to the panel
  b.tube([[0.11, 0.02, -0.084], [0.108, 0.022, -0.105], [0.06, 0.05, -0.105], [0.012, 0.14, -0.09], [0.03, 0.19, -0.075], [0.035, 0.205, -0.045]], 0.0033, dark, 40, 8);
  return b.build();
}
