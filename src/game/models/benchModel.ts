import * as THREE from 'three';
import { projectUv, softBox } from '../geo';
import type { ShopKit } from '../shopKit';
import { wood } from '../surfaces';
import { Builder, swatch } from './atlas';

/** The big workbench: beech top, steel frame with two drawer pedestals, ESD mat, parts tray, desk lamp. */
const X = 2.0;
const TOP = 0.93;
const noRay = (m: THREE.Mesh): THREE.Mesh => {
  m.raycast = () => undefined; // simple invisible boxes take the hits
  return m;
};

type Rect = [w: number, h: number, d: number, x: number, y: number, z: number];

/** Card text in a label holder. */
export const card = (title: string, sub = '', color = '#d9822b') => (g: CanvasRenderingContext2D, w: number, h: number): void => {
  g.fillStyle = '#f4f2ea';
  g.fillRect(0, 0, w, h);
  g.fillStyle = color;
  g.fillRect(0, 0, 9, h);
  g.fillStyle = '#1a1c20';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `bold ${Math.round(h * (sub ? 0.42 : 0.56))}px system-ui, sans-serif`;
  g.fillText(title, w / 2 + 4, h * (sub ? 0.34 : 0.54), w - 20);
  if (!sub) return;
  g.font = `${Math.round(h * 0.26)}px system-ui, sans-serif`;
  g.fillText(sub, w / 2 + 4, h * 0.75, w - 20);
};

/** Drawer or door front with bar handle and a filled-in label holder. Front face at z. */
export function drawerFront(b: Builder, w: number, h: number, x: number, y: number, z: number, key: string, title: string, sub: string): void {
  const steel = swatch(0xb4b9c1, 0.32, 0.9);
  b.box(w, h, 0.02, swatch(0x55606c, 0.45, 0.25), x, y, z - 0.01, 0.003);
  const hy = y + h / 2 - 0.062; // handle below the card, so the card stays readable from above
  b.box(Math.min(0.2, w * 0.5), 0.009, 0.007, steel, x, hy, z + 0.022, 0.0028);
  for (const s of [-1, 1]) b.box(0.008, 0.009, 0.022, steel, x + s * Math.min(0.085, w * 0.21), hy, z + 0.01, 0.001);
  const ly = y + h / 2 - 0.026;
  b.box(0.118, 0.034, 0.002, steel, x, ly, z + 0.0006, 0.0008);
  b.label(key, 192, 52, card(title, sub), 0.108, 0.027, x, ly, z + 0.0019);
}

function matTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 560;
  const g = c.getContext('2d')!;
  g.fillStyle = '#2f6f86';
  g.fillRect(0, 0, 1024, 560);
  const px = 1024 / 1.28; // pixels per meter
  for (let i = 1; i < 128; i++) {
    const p = i * 0.01 * px;
    g.fillStyle = i % 10 === 0 ? 'rgba(235,245,248,0.5)' : i % 5 === 0 ? 'rgba(235,245,248,0.16)' : 'rgba(235,245,248,0.05)';
    g.fillRect(p, 0, i % 10 === 0 ? 1.6 : 1, 560);
    if (i < 70) g.fillRect(0, p, 1024, i % 10 === 0 ? 1.6 : 1);
  }
  g.strokeStyle = '#dfeef2';
  g.lineWidth = 3;
  g.strokeRect(12, 12, 1000, 536);
  g.fillStyle = '#eef6f8';
  g.font = 'bold 15px system-ui, sans-serif';
  for (let i = 1; i < 12; i++) g.fillText(String(i * 10), i * 0.1 * px + 4, 542);
  g.fillStyle = '#f2c230';
  g.beginPath();
  g.moveTo(40, 66);
  g.lineTo(62, 28);
  g.lineTo(84, 66);
  g.fill();
  g.fillStyle = '#14212a';
  g.font = 'bold 26px system-ui, sans-serif';
  g.fillText('!', 58, 62);
  g.fillStyle = '#eef6f8';
  g.font = 'bold 22px system-ui, sans-serif';
  g.fillText('ESD SAFE WORK AREA', 96, 56);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function buildWorkbench(kit: ShopKit): THREE.Group {
  const bench = new THREE.Group();
  kit.group.add(bench);
  // ---- gameplay volumes (invisible)
  const hidden = new THREE.MeshBasicMaterial({ visible: false });
  const unit = new THREE.BoxGeometry(1, 1, 1);
  const solid = ([w, h, d, x, y, z]: Rect, o: { collide?: boolean; block?: boolean; surface?: string }): void => {
    const m = new THREE.Mesh(unit, hidden);
    m.scale.set(w, h, d);
    m.position.set(x, y, z);
    bench.add(m);
    kit.occluders.push(m);
    const min = { x: x - w / 2, y: y - h / 2, z: z - d / 2 };
    const max = { x: x + w / 2, y: y + h / 2, z: z + d / 2 };
    if (o.collide) kit.colliders.push({ minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z });
    kit.blockers.push({ min, max });
    if (o.surface) kit.surfaces.push({ id: o.surface, minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z, y: max.y });
  };
  solid([3.0, 0.06, 0.9, X, 0.9, -3.0], { collide: true, surface: 'bench' });
  solid([2.9, 0.84, 0.8, X, 0.42, -3.0], { collide: true });
  solid([0.5, 0.02, 0.36, 1.3, 0.94, -2.85], { surface: 'tray' });
  solid([0.16, 0.02, 0.16, 0.8, 0.94, -3.1], { block: true });
  solid([0.02, 0.45, 0.02, 0.8, 1.17, -3.1], { block: true });

  // ---- top: glued beech with a darker edge band
  const beech = wood(0xc08a52, 0.5).clone();
  const top = new THREE.Mesh(softBox(2.992, 0.038, 0.892, { r: 0.003, tile: 0.7 }).translate(X, TOP - 0.0205, -3.0), beech);
  top.castShadow = top.receiveShadow = true;
  bench.add(noRay(top));

  const b = new Builder();
  const frame = swatch(0x2b3037, 0.5, 0.35);
  const inner = swatch(0x1c1f24, 0.7, 0.1);
  const edge = swatch(0x6f4a2a, 0.55);
  const steel = swatch(0xb4b9c1, 0.32, 0.9);
  const rubber = swatch(0x15161a, 0.9);
  b.box(3.0, 0.036, 0.004, edge, X, TOP - 0.021, -2.552, 0.0015);
  for (const s of [-1, 1]) b.box(0.004, 0.036, 0.9, edge, X + s * 1.498, TOP - 0.021, -3.0, 0.0015);
  // steel frame under the top
  b.box(2.9, 0.042, 0.03, frame, X, 0.868, -2.6, 0.003);
  b.box(2.9, 0.042, 0.03, frame, X, 0.868, -3.39, 0.003);
  b.box(1.62, 0.62, 0.012, inner, X, 0.55, -3.385, 0); // modesty panel
  b.box(1.62, 0.04, 0.04, frame, X, 0.2, -3.3, 0.004); // foot rail
  // pedestals
  const contents: [string, string][][] = [
    [['SCREWS', 'M2 \u00b7 M2.5 \u00b7 M3'], ['STANDOFFS', 'brass, M3'], ['CABLE TIES', '100 / 200 mm'], ['CLEANING', 'wipes, alcohol, brushes']],
    [['ADAPTERS', 'SATA \u00b7 USB \u00b7 PCIe'], ['CASE FANS', '120 / 140 mm'], ['SPARE PSUs', 'tested']],
  ];
  contents.forEach((list, p) => {
    const cx = p ? 3.125 : 0.875;
    b.box(0.65, 0.76, 0.76, frame, cx, 0.468, -3.0, 0.004);
    b.box(0.6, 0.088, 0.7, rubber, cx, 0.045, -3.02, 0.002);
    const hh = 0.745 / list.length;
    list.forEach(([t, s], i) => drawerFront(b, 0.63, hh - 0.008, cx, 0.843 - hh * (i + 0.5), -2.601, `drawer-${p}-${i}`, t, s));
  });
  // housing of the USB drawer
  for (const s of [-1, 1]) b.box(0.014, 0.25, 0.42, frame, X + s * 0.264, 0.728, -2.815, 0.002);
  b.box(0.54, 0.012, 0.42, frame, X, 0.606, -2.815, 0.002);
  b.box(0.54, 0.25, 0.01, inner, X, 0.728, -3.02, 0);

  // parts tray: pressed steel with a rolled rim, resting on a rubber foot
  b.box(0.496, 0.006, 0.356, swatch(0x9aa0a8, 0.42, 0.75), 1.3, 0.947, -2.85, 0.001);
  b.box(0.47, 0.016, 0.33, rubber, 1.3, 0.937, -2.85, 0.002);
  for (const s of [-1, 1]) {
    b.cyl(0.0042, 0.0042, 0.504, steel, 1.3, 0.9515, -2.85 + s * 0.179, 'x', 10);
    b.cyl(0.0042, 0.0042, 0.358, steel, 1.3 + s * 0.252, 0.9515, -2.85, 'z', 10);
  }

  // grounding snap of the ESD mat with its coiled lead over the back edge
  b.cyl(0.0075, 0.0085, 0.006, steel, 3.33, TOP + 0.003, -3.24, 'y', 20);
  b.cyl(0.012, 0.012, 0.007, rubber, 3.33, TOP + 0.008, -3.24, 'y', 20);
  const lead: [number, number, number][] = [[3.33, TOP + 0.009, -3.25], [3.335, TOP + 0.007, -3.29]];
  for (let i = 0; i <= 72; i++) lead.push([3.335 + Math.cos(i * 0.785) * 0.0045, TOP + 0.007 + Math.sin(i * 0.785) * 0.0045, -3.3 - i * 0.0016]);
  lead.push([3.34, TOP + 0.004, -3.44], [3.34, TOP - 0.01, -3.462], [3.34, 0.8, -3.46]);
  b.tube(lead, 0.0014, swatch(0xf2c230, 0.5), 520, 6);

  // desk lamp: weighted foot, two-part spring arm, bell head
  const lamp = swatch(0x25282e, 0.4, 0.3);
  b.cyl(0.078, 0.082, 0.02, lamp, 0.8, 0.94, -3.1, 'y', 40);
  b.cyl(0.012, 0.016, 0.04, steel, 0.8, 0.968, -3.1, 'y', 20);
  const joints: [number, number, number][] = [[0.8, 0.985, -3.1], [0.742, 1.23, -3.16], [0.872, 1.455, -3.06]];
  const rod = (p: [number, number, number], q: [number, number, number], r: number, s: typeof lamp, off: number): void => {
    b.tube([[p[0], p[1], p[2] + off], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2 + off], [q[0], q[1], q[2] + off]], r, s, 2, 10);
  };
  for (const o of [-0.012, 0.012]) {
    rod(joints[0]!, joints[1]!, 0.0048, lamp, o);
    rod(joints[1]!, joints[2]!, 0.0048, lamp, o);
  }
  const mix = (p: [number, number, number], q: [number, number, number], t: number): [number, number, number] => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t];
  rod(mix(joints[0]!, joints[1]!, 0.12), mix(joints[0]!, joints[1]!, 0.5), 0.0055, steel, 0);
  rod(mix(joints[1]!, joints[2]!, 0.1), mix(joints[1]!, joints[2]!, 0.45), 0.0055, steel, 0);
  for (const j of joints) b.cyl(0.0125, 0.0125, 0.042, steel, ...j, 'z', 20);
  const bell = [[0.022, 0.085], [0.026, 0.05], [0.034, 0.03], [0.062, 0], [0.084, -0.045], [0.086, -0.048]].map(([x, y]) => new THREE.Vector2(x!, y!));
  const tilt = 0.42;
  b.add(new THREE.LatheGeometry([...bell].reverse(), 36), lamp, 0.9, 1.42, -3.05, 0, 0, tilt);
  b.cyl(0.0225, 0.0225, 0.012, lamp, 0.865, 1.499, -3.05, 'y', 24);
  bench.add(noRay(b.build(true)));
  // lit inside of the shade with the bulb
  const lit = new THREE.MeshStandardMaterial({ color: 0xffd9a0, emissive: 0xffb866, emissiveIntensity: 1.1, side: THREE.BackSide });
  const inside = new THREE.Mesh(new THREE.LatheGeometry(bell.map((p) => new THREE.Vector2(p.x * 0.97, p.y)).reverse(), 36), lit);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 20, 14), new THREE.MeshBasicMaterial({ color: 0xfff1d8 }));
  bulb.position.y = -0.01;
  inside.add(noRay(bulb));
  inside.position.set(0.9, 1.42, -3.05);
  inside.rotation.z = tilt;
  bench.add(noRay(inside));
  const light = new THREE.PointLight(0xffc27a, 10, 5, 1.8);
  light.position.set(0.95, 1.3, -3.0);
  bench.add(light);

  // ESD mat; its top is exactly the bench surface height
  const mat = new THREE.Mesh(projectUv(softBox(1.28, 0.0022, 0.7, { r: 0.0009 }), 1), new THREE.MeshStandardMaterial({ map: matTexture(), roughness: 0.85 }));
  const uv = mat.geometry.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 1.28 + 0.5, 0.5 - uv.getY(i) / 0.7);
  mat.position.set(2.775, TOP - 0.0011, -2.95);
  mat.receiveShadow = true;
  bench.add(noRay(mat));
  return bench;
}
