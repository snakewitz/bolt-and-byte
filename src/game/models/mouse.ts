import * as THREE from 'three';
import { Builder, swatch } from './atlas';

/** A right-handed mouse: 62 x 38 x 114 mm, front (buttons, cable) toward -z. Origin = desk level. */
export function buildMouse(): THREE.Mesh {
  const b = new Builder();
  const shell = swatch(0x2a2d34, 0.42);
  const button = swatch(0x343841, 0.38);
  const grip = swatch(0x15161a, 0.9);
  const seam = swatch(0x050506, 0.9);
  const L = 0.114;
  const NU = 44;
  const NV = 40;
  const halfW = (u: number): number => {
    const waist = 0.0315 - 0.0035 * Math.sin(Math.PI * Math.min(1, u * 1.15)) ** 2;
    return waist * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 5)), 0.42);
  };
  const height = (u: number): number => (0.0175 + 0.0215 * Math.sin(Math.PI * Math.pow(u, 0.72) * 0.93) ** 1.1) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * u - 1), 9)), 0.5);
  /** u: 0 front .. 1 back, v: 0 left edge .. 1 right edge over the top. */
  const point = (u: number, v: number, lift = 0): THREE.Vector3 => {
    const a = Math.PI * (1 - v);
    const c = Math.cos(a);
    const s = Math.sin(a);
    const x = Math.sign(c) * Math.pow(Math.abs(c), 0.62) * (halfW(u) + lift);
    const y = 0.0012 + Math.pow(s, 0.72) * (height(u) + lift);
    return new THREE.Vector3(x, y, (u - 0.5) * L);
  };
  const patch = (u0: number, u1: number, v0: number, v1: number, lift: number, nu: number, nv: number): THREE.BufferGeometry => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const p = point(u0 + ((u1 - u0) * i) / nu, v0 + ((v1 - v0) * j) / nv, lift);
      pos.push(p.x, p.y, p.z);
      uv.push(0, 0);
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j;
      const c = a + nv + 1;
      idx.push(a, c, a + 1, a + 1, c, c + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  };
  b.add(patch(0.0005, 0.9995, 0, 1, 0, NU, NV), shell);
  // two click plates over a dark gap, rubber side grips, thumb buttons
  b.add(patch(0.012, 0.47, 0.13, 0.87, 0.0004, 20, 24), seam);
  b.add(patch(0.016, 0.46, 0.14, 0.462, 0.0011, 20, 14), button);
  b.add(patch(0.016, 0.46, 0.538, 0.86, 0.0011, 20, 14), button);
  b.add(patch(0.3, 0.86, 0.015, 0.075, 0.0006, 18, 5), grip);
  b.add(patch(0.3, 0.86, 0.925, 0.985, 0.0006, 18, 5), grip);
  b.add(patch(0.36, 0.52, 0.088, 0.118, 0.0014, 8, 4), button);
  b.add(patch(0.54, 0.7, 0.088, 0.118, 0.0014, 8, 4), button);
  // scroll wheel with ribs
  const wp = point(0.27, 0.5);
  b.add(new THREE.TorusGeometry(0.0085, 0.0032, 10, 28), swatch(0x101114, 0.85), 0, wp.y - 0.0068, wp.z, 0, Math.PI / 2);
  b.cyl(0.0082, 0.0082, 0.0052, swatch(0xb4b9c1, 0.3, 0.9), 0, wp.y - 0.0068, wp.z, 'x', 24);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    b.box(0.0052, 0.0008, 0.0012, swatch(0x2a2d34, 0.7), 0, wp.y - 0.0068 + Math.sin(a) * 0.0116, wp.z + Math.cos(a) * 0.0116, 0, -a + Math.PI / 2);
  }
  const lp = point(0.74, 0.5);
  b.label('mouse-logo', 48, 48, (g, w, h) => {
    g.fillStyle = '#2a2d34';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#8f97a6';
    g.beginPath();
    g.moveTo(28, 4);
    g.lineTo(11, 27);
    g.lineTo(23, 27);
    g.lineTo(18, 44);
    g.lineTo(37, 19);
    g.lineTo(25, 19);
    g.fill();
  }, 0.01, 0.01, 0, lp.y + 0.0007, lp.z, -Math.PI / 2 + 0.36);
  b.cyl(0.0021, 0.0032, 0.01, grip, 0, 0.0085, -L / 2 - 0.003, 'z', 12);
  b.box(0.05, 0.0014, 0.09, grip, 0, 0.0007, 0, 0.0005);
  return b.build();
}

/** Stitched cloth desk pad under keyboard and mouse. Origin = center, desk level. */
export function buildDeskPad(w: number, d: number): THREE.Mesh {
  const b = new Builder();
  b.box(w, 0.0016, d, swatch(0x202329, 0.95), 0, 0.0008, 0, 0.0006);
  const edge = swatch(0xd9822b, 0.85);
  for (const s of [-1, 1]) {
    b.box(w, 0.0022, 0.0022, edge, 0, 0.0011, (s * (d - 0.002)) / 2, 0.0006);
    b.box(0.0022, 0.0022, d, edge, (s * (w - 0.002)) / 2, 0.0011, 0, 0.0006);
  }
  const m = b.build();
  m.castShadow = false;
  return m;
}
