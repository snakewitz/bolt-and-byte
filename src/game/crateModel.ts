import * as THREE from 'three';
import { softBox } from './geo';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder, swatch } from './models/atlas';
import { wood } from './surfaces';

export const CRATE = { x: -0.55, z: -3.1, w: 0.7, h: 0.55, d: 0.5 } as const;

type G2 = CanvasRenderingContext2D;
type Art = (g: G2, w: number, h: number) => void;
const fan = (g: G2, x: number, y: number, r: number, c: string): void => {
  g.strokeStyle = c;
  g.lineWidth = 3;
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.stroke();
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283;
    g.beginPath();
    g.moveTo(x + Math.cos(a) * r * 0.25, y + Math.sin(a) * r * 0.25);
    g.quadraticCurveTo(x + Math.cos(a + 0.2) * r * 0.7, y + Math.sin(a + 0.2) * r * 0.7, x + Math.cos(a + 0.6) * r * 0.9, y + Math.sin(a + 0.6) * r * 0.9);
    g.stroke();
  }
};
/** Pictures printed on the retail boxes (w x h pixels, leave the top 40 px for the title). */
const ART: Record<string, Art> = {
  gpu: (g, w, h) => {
    g.fillStyle = '#2a2f38';
    g.fillRect(14, h * 0.42, w - 28, h * 0.36);
    for (const k of [0.32, 0.68]) fan(g, w * k, h * 0.6, h * 0.14, '#7ee081');
  },
  board: (g, w, h) => {
    g.fillStyle = '#1f3b33';
    g.fillRect(w * 0.2, h * 0.32, w * 0.6, h * 0.58);
    g.fillStyle = '#cfd4db';
    g.fillRect(w * 0.38, h * 0.42, w * 0.2, h * 0.16);
    g.fillStyle = '#d9a93a';
    for (let i = 0; i < 4; i++) g.fillRect(w * 0.64 + i * 7, h * 0.38, 4, h * 0.26);
    for (let i = 0; i < 3; i++) g.fillRect(w * 0.27, h * (0.68 + i * 0.07), w * 0.38, 4);
  },
  psu: (g, w, h) => {
    g.fillStyle = '#23262d';
    g.fillRect(w * 0.18, h * 0.36, w * 0.64, h * 0.52);
    fan(g, w / 2, h * 0.62, h * 0.21, '#f2c230');
  },
  ram: (g, w, h) => {
    g.fillStyle = '#c0392b';
    g.fillRect(12, h * 0.45, w - 24, h * 0.24);
    g.fillStyle = '#d9a93a';
    for (let i = 0; i < 16; i++) g.fillRect(16 + (i * (w - 34)) / 16, h * 0.7, 4, 8);
  },
  ssd: (g, w, h) => {
    g.fillStyle = '#15171b';
    g.fillRect(w * 0.22, h * 0.36, w * 0.56, h * 0.5);
    g.fillStyle = '#e8eaee';
    g.fillRect(w * 0.28, h * 0.44, w * 0.44, h * 0.18);
  },
};

function retail(b: Builder, kind: string, brand: string, name: string, w: number, h: number, d: number, color: number, x: number, y: number, z: number, rx: number, ry: number): void {
  const p = new Builder();
  const css = `#${color.toString(16).padStart(6, '0')}`;
  p.box(w, h, d, swatch(0x181b21, 0.45), 0, 0, 0, 0.0015);
  const pw = 160;
  const ph = Math.round((160 * h) / w);
  p.label(`crate-${kind}`, pw, ph, (g, cw, ch) => {
    g.fillStyle = '#181b21';
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = css;
    g.fillRect(0, ch - 12, cw, 12);
    g.fillRect(0, 0, 8, ch);
    ART[kind]!(g, cw, ch);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffffff';
    g.font = 'bold 21px system-ui, sans-serif';
    g.fillText(brand, 16, 17, cw - 22);
    g.fillStyle = css;
    g.font = 'bold 13px system-ui, sans-serif';
    g.fillText(name, 16, 36, cw - 22);
  }, w - 0.002, h - 0.002, 0, 0, d / 2 + 0.0004);
  // the top edge names the content too: that is what you see from above
  const th = Math.min(48, Math.max(20, Math.round((160 * d) / w)));
  p.label(`crate-top-${kind}`, pw, th, (g, cw, ch) => {
    g.fillStyle = css;
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#ffffff';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `bold ${Math.min(18, ch - 4)}px system-ui, sans-serif`;
    g.fillText(name, cw / 2, ch / 2 + 1, cw - 10);
  }, w - 0.002, d - 0.002, 0, h / 2 + 0.0004, 0, -Math.PI / 2);
  b.merge(p, x, y, z, rx, ry);
}

/** The free test-stock crate on the floor between the test station and the workbench: planks, corner posts, packed retail boxes. */
export function buildCrate(): THREE.Group {
  const g = new THREE.Group();
  const { w, h, d } = CRATE;
  const planks: THREE.BufferGeometry[] = [];
  const plank = (pw: number, ph: number, pd: number, x: number, y: number, z: number): void => void planks.push(softBox(pw, ph, pd, { r: 0.0025, tile: 0.7 }).translate(x, y, z));
  const b = new Builder();
  const nail = swatch(0x8d9299, 0.4, 0.8);
  for (let i = 0; i < 5; i++) {
    const y = 0.075 + i * 0.1;
    for (const s of [-1, 1]) {
      plank(w - 0.004, 0.09, 0.016, 0, y, s * (d / 2 - 0.008));
      if (i !== 3) plank(0.016, 0.09, d - 0.034, s * (w / 2 - 0.008), y, 0);
      else for (const e of [-1, 1]) plank(0.016, 0.09, 0.15, s * (w / 2 - 0.008), y, e * 0.158); // hand hole
      for (const x of [-1, 1]) for (const o of [-0.022, 0.022]) b.cyl(0.0035, 0.0035, 0.0014, nail, x * (w / 2 - 0.03), y + o, s * (d / 2 + 0.0002), 'z', 10);
    }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) plank(0.036, h - 0.03, 0.036, x * (w / 2 - 0.036), h / 2 - 0.005, z * (d / 2 - 0.036));
  for (const x of [-0.26, 0, 0.26]) plank(0.07, 0.028, d - 0.01, x, 0.014, 0);
  const pine = wood(0xc59a64, 0.75).clone();
  const body = new THREE.Mesh(mergeGeometries(planks, false), pine);
  body.castShadow = body.receiveShadow = true;
  g.add(body);
  // crumpled packing paper
  const paper = new THREE.PlaneGeometry(w - 0.034, d - 0.034, 26, 18).rotateX(-Math.PI / 2);
  const p = paper.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) p.setY(i, 0.27 + 0.016 * Math.sin(i * 12.9898) + 0.01 * Math.sin(i * 78.233));
  const crumpled = paper.toNonIndexed();
  crumpled.computeVertexNormals();
  crumpled.setIndex(Array.from({ length: crumpled.getAttribute('position').count }, (_, i) => i));
  b.add(crumpled, swatch(0xc9a873, 0.95));
  retail(b, 'board', 'ARCLIGHT', 'MOTHERBOARD', 0.25, 0.25, 0.06, 0x7c5cff, -0.17, 0.375, -0.15, -0.1, 0.05);
  retail(b, 'gpu', 'NOVA GX', 'GRAPHICS CARD', 0.29, 0.19, 0.075, 0x3fae5a, 0.15, 0.36, -0.13, -0.12, -0.06);
  retail(b, 'psu', 'VOLT-LINK', 'POWER SUPPLY', 0.19, 0.15, 0.09, 0xd9822b, 0.2, 0.33, 0.03, -0.14, -0.1);
  retail(b, 'ram', 'FLUX DDR4', 'MEMORY', 0.15, 0.1, 0.02, 0xd6405a, -0.21, 0.32, 0.12, -0.3, 0.2);
  retail(b, 'ssd', 'ZIPDRIVE', 'SSD 1 TB', 0.1, 0.12, 0.025, 0x2aa7d6, -0.04, 0.325, 0.13, -0.28, -0.15);
  // a loose 120 mm case fan on top
  const f = new Builder();
  const dark = swatch(0x1b1d22, 0.5);
  for (const s of [-1, 1]) {
    f.box(0.12, 0.007, 0.025, dark, 0, s * 0.0565, 0, 0.001);
    f.box(0.007, 0.12, 0.025, dark, s * 0.0565, 0, 0, 0.001);
  }
  f.add(new THREE.TorusGeometry(0.056, 0.0035, 8, 36), dark);
  f.cyl(0.019, 0.019, 0.018, dark, 0, 0, 0.002, 'z', 24);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    f.merge(new Builder().box(0.036, 0.022, 0.0016, swatch(0xd8dce2, 0.35), 0.035, 0, 0, 0, 0.6), 0, 0, 0, 0, 0, a);
  }
  b.merge(f, -0.13, 0.335, -0.01, -1.15, 0.35);
  // paper tag stapled to the front
  b.label('crate-tag', 256, 112, (c, cw, ch) => {
    c.fillStyle = '#f4f2ea';
    c.fillRect(0, 0, cw, ch);
    c.fillStyle = '#d9822b';
    c.fillRect(0, 0, cw, 30);
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#ffffff';
    c.font = 'bold 20px system-ui, sans-serif';
    c.fillText('INCOMING STOCK', cw / 2, 16);
    c.fillStyle = '#1a1c20';
    c.font = 'bold 25px system-ui, sans-serif';
    c.fillText('PC PARTS', cw / 2, 56);
    c.font = '17px system-ui, sans-serif';
    c.fillText('test parts \u2013 free to use', cw / 2, 88);
  }, 0.21, 0.092, 0, 0.275, d / 2 + 0.0012);
  g.add(b.build(true));
  g.position.set(CRATE.x, 0, CRATE.z);
  return g;
}
