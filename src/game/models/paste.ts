import * as THREE from 'three';
import type { PasteDef } from '../../sim/parts/types';
import { Builder, swatch } from './atlas';
import { canvasMat } from './kit';

/** Thermal paste syringe lying along x: capped tip at +x, thumb plate of the plunger at -x. */
export function buildPaste(d: PasteDef): THREE.Group {
  const g = new THREE.Group();
  const [w] = d.size;
  const b = new Builder();
  const R = 0.0082;
  const x0 = -w * 0.2;
  const x1 = w * 0.29;
  const clear = swatch(0xdfe4ea, 0.18);
  const white = swatch(0xf0f1f3, 0.4);
  const cap = swatch(d.brand === 'Noctua' ? 0x7a4630 : d.brand === 'Arctic' ? 0x1f6fb8 : 0xd4582a, 0.45);
  const lathe = (pts: [number, number][], s: typeof clear): void => void b.add(new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), 28), s, 0, 0, 0, 0, 0, -Math.PI / 2);
  // barrel with shoulder and Luer tip, screwed-on cap with ribs
  lathe([[0.0001, x0], [R, x0], [R, x1 - 0.002], [R * 0.8, x1 + 0.001], [0.0032, x1 + 0.003], [0.0026, x1 + 0.009]], clear);
  lathe([[0.0044, x1 + 0.0042], [0.0046, x1 + 0.005], [0.0044, x1 + 0.013], [0.0026, x1 + 0.0205], [0.0001, x1 + 0.021]], cap);
  for (let i = 0; i < 12; i++) b.box(0.0075, 0.0007, 0.0008, cap, x1 + 0.0088, Math.cos(i * 0.5236) * 0.0045, Math.sin(i * 0.5236) * 0.0045, 0, -i * 0.5236);
  // finger flange, cross-ribbed plunger rod, thumb plate
  b.box(0.0022, 0.0075, 0.0235, clear, x0, 0, 0, 0.001);
  const back = -w / 2 + 0.0022;
  b.box(x0 - back, 0.0105, 0.0014, white, (x0 + back) / 2, 0, 0, 0.0003);
  b.box(x0 - back, 0.0014, 0.0105, white, (x0 + back) / 2, 0, 0, 0.0003);
  b.cyl(0.0072, 0.0072, 0.0012, white, x0 - 0.006, 0, 0, 'x', 24);
  b.cyl(0.0088, 0.0088, 0.0022, white, back, 0, 0, 'x', 28);
  // graduation marks and the grey paste showing through the barrel
  b.cyl(R + 0.0001, R + 0.0001, 0.0035, swatch(0x8d9198, 0.5), x1 - 0.0042, 0, 0, 'x', 28);
  b.cyl(R + 0.0001, R + 0.0001, 0.0022, swatch(0x24262a, 0.8), x0 + 0.004, 0, 0, 'x', 28);
  g.add(b.build(true));
  // wrap-around label
  const [bg, fg, bar] = d.brand === 'Noctua' ? ['#e9dcc3', '#5b2f1f', '#7a4630'] : d.brand === 'Arctic' ? ['#ffffff', '#14304f', '#1f6fb8'] : ['#17181b', '#ffffff', '#d4582a'];
  const len = 0.034;
  const m = canvasMat(512, 384, (c) => {
    c.fillStyle = bg!;
    c.fillRect(0, 0, 512, 384);
    c.fillStyle = bar!;
    c.fillRect(0, 0, 512, 34);
    c.fillRect(0, 350, 512, 34);
    c.fillStyle = fg!;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = 'bold 74px system-ui, sans-serif';
    c.fillText(d.brand, 256, 110, 480);
    c.font = 'bold 86px system-ui, sans-serif';
    c.fillText(d.model, 256, 200, 480);
    c.font = '34px system-ui, sans-serif';
    c.fillText('THERMAL COMPOUND  4 g', 256, 290, 480);
  }, 0.5, 0);
  // open cylinder strip, seam at the bottom, text along the barrel
  const wrap = new THREE.CylinderGeometry(R + 0.0003, R + 0.0003, len, 24, 1, true, 0, 3.8);
  const uv = wrap.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getY(i), 1 - uv.getX(i));
  wrap.rotateY(-1.9 - Math.PI / 2).rotateZ(Math.PI / 2);
  const lab = new THREE.Mesh(wrap, m);
  lab.position.x = (x0 + x1) / 2;
  g.add(lab);
  return g;
}
