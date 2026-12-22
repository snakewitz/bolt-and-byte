import * as THREE from 'three';
import { cellUv, type Cell } from './atlas';

/** Bone indices, in the order of the skeleton (see rig.ts). Left limbs = right limbs + 3. */
export const B = {
  hips: 0, spine: 1, chest: 2, neck: 3, head: 4, jaw: 5, lids: 6, eyes: 7,
  arm: 8, fore: 9, hand: 10, thigh: 14, shin: 15, foot: 16,
} as const;

/** Bone a, bone b, weight of b. */
export type Bind = readonly [number, number, number];
export type PointFn = (u: number, v: number, out: THREE.Vector3) => void;

interface Look {
  color: number | ((u: number, v: number, p: THREE.Vector3, c: THREE.Color) => void);
  bind: number | ((p: THREE.Vector3, u: number, v: number) => Bind);
  cell?: Cell;
  /** Position inside the atlas cell (0..1). Default: u, v. */
  uv?: (u: number, v: number, p: THREE.Vector3) => readonly [number, number];
  /** Turn the surface inside out / show both sides. */
  flip?: boolean;
  both?: boolean;
}
export interface PatchOpts extends Look {
  /** Segments. u runs to the right (seen from outside), v runs up. */
  nu: number;
  nv: number;
  at: PointFn;
  /** u = 0 and u = 1 are the same line. */
  closed?: boolean;
}

export const v3 = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
export const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const gauss = (x: number, s: number): number => Math.exp(-(x * x) / (2 * s * s));
/** Signed power: turns a circle into a rounded square (superellipse). */
export const spow = (t: number, e: number): number => Math.sign(t) * Math.abs(t) ** e;

/** Smooth curve through (x, y) keys without overshoot (monotone cubic). */
export function curve(keys: readonly (readonly [number, number])[]): (x: number) => number {
  const n = keys.length;
  const d: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) d.push((keys[i + 1]![1] - keys[i]![1]) / (keys[i + 1]![0] - keys[i]![0]));
  for (let i = 0; i < n; i++) {
    const a = d[i - 1];
    const b = d[i];
    m.push(a === undefined ? b! : b === undefined ? a : a * b <= 0 ? 0 : (2 * a * b) / (a + b));
  }
  return (x) => {
    if (x <= keys[0]![0]) return keys[0]![1];
    if (x >= keys[n - 1]![0]) return keys[n - 1]![1];
    let i = 0;
    while (x > keys[i + 1]![0]) i++;
    const [x0, y0] = keys[i]!;
    const [x1, y1] = keys[i + 1]!;
    const h = x1 - x0;
    const t = (x - x0) / h;
    const s = 1 - t;
    return (1 + 2 * t) * s * s * y0 + t * s * s * h * m[i]! + t * t * (3 - 2 * t) * y1 - t * t * s * h * m[i + 1]!;
  };
}

/** One horizontal ring of a loft: height, half width, front and back depth, centre. */
export interface Ring { y: number; w: number; f: number; b: number; x?: number; z?: number }

/** Smooth surface through rings (the path may turn back, e.g. for hems). u: 0 = back, 0.5 = front. */
export function loft(rings: readonly Ring[], n = 2.3): PointFn {
  const c = (k: (r: Ring) => number): ((t: number) => number) => curve(rings.map((r, i) => [i / (rings.length - 1), k(r)] as const));
  const [y, w, f, b, x, z] = [c((r) => r.y), c((r) => r.w), c((r) => r.f), c((r) => r.b), c((r) => r.x ?? 0), c((r) => r.z ?? 0)];
  return (u, v, out) => {
    const a = (u - 0.5) * Math.PI * 2;
    const cs = Math.cos(a);
    out.set(x(v) + w(v) * spow(Math.sin(a), 2 / n), y(v), z(v) + (cs > 0 ? f(v) : b(v)) * spow(cs, 2 / n));
  };
}

const C = new THREE.Color();
const E1 = v3(0, 0, 0);
const E2 = v3(0, 0, 0);

/** Collects smooth surface patches into one skinned geometry, so a whole person costs one draw call. */
export class Sculpt {
  private pos: number[] = [];
  private nor: number[] = [];
  private uvs: number[] = [];
  private col: number[] = [];
  private si: number[] = [];
  private sw: number[] = [];
  private idx: number[] = [];
  /** Mirror x of everything added while set (left limbs are mirrored right limbs). */
  mirror = false;

  /** Run once for each body side. */
  sides(fn: () => void): void {
    fn();
    this.mirror = true;
    fn();
    this.mirror = false;
  }

  add(o: PatchOpts): void {
    const pts: THREE.Vector3[] = [];
    for (let j = 0; j <= o.nv; j++) {
      for (let i = 0; i <= o.nu; i++) {
        const p = v3(0, 0, 0);
        o.at(o.closed && i === o.nu ? 0 : i / o.nu, j / o.nv, p);
        pts.push(p);
      }
    }
    const nrm = normals(pts, o.nu, o.nv, !!o.closed);
    this.emit(o, pts, nrm, !!o.flip);
    if (o.both) this.emit(o, pts, nrm, !o.flip);
  }

  private emit(o: PatchOpts, pts: THREE.Vector3[], nrm: THREE.Vector3[], flip: boolean): void {
    const { nu, nv } = o;
    const W = nu + 1;
    const base = this.pos.length / 3;
    const mx = this.mirror ? -1 : 1;
    const s = flip ? -1 : 1;
    const limb = (b: number): number => (this.mirror && b >= B.arm ? b + 3 : b);
    pts.forEach((p, k) => {
      const u = (k % W) / nu;
      const v = Math.floor(k / W) / nv;
      const n = nrm[k]!;
      this.pos.push(p.x * mx, p.y, p.z);
      this.nor.push(n.x * s * mx, n.y * s, n.z * s);
      if (typeof o.color === 'number') C.set(o.color);
      else o.color(u, v, p, C);
      this.col.push(C.r, C.g, C.b);
      const [cu, cv] = o.uv ? o.uv(u, v, p) : [u, v];
      this.uvs.push(...cellUv(o.cell ?? 'cloth', cu, cv));
      const b: Bind = typeof o.bind === 'number' ? [o.bind, o.bind, 0] : o.bind(p, u, v);
      this.si.push(limb(b[0]), limb(b[1]), 0, 0);
      this.sw.push(1 - b[2], b[2], 0, 0);
    });
    const rev = flip !== this.mirror;
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        const a = base + j * W + i;
        if (rev) this.idx.push(a, a + W + 1, a + 1, a, a + W, a + W + 1);
        else this.idx.push(a, a + 1, a + W + 1, a, a + W + 1, a + W);
      }
    }
  }

  /** Round tube along a list of points. */
  tube(path: THREE.Vector3[], r: number | ((t: number) => number), o: Look & { seg?: number; round?: number; loop?: boolean }): void {
    const crv = new THREE.CatmullRomCurve3(path, !!o.loop);
    const nv = o.seg ?? 12;
    const fr = crv.computeFrenetFrames(nv, !!o.loop);
    const mid = Array.from({ length: nv + 1 }, (_, i) => crv.getPointAt(i / nv));
    this.add({
      ...o, nu: o.round ?? 8, nv, closed: true,
      at: (u, v, out) => {
        const j = Math.round(v * nv);
        const a = u * Math.PI * 2;
        const rr = typeof r === 'number' ? r : r(v);
        out.copy(mid[j]!).addScaledVector(fr.normals[j]!, Math.cos(a) * rr).addScaledVector(fr.binormals[j]!, Math.sin(a) * rr);
      },
    });
  }

  /** Ellipsoid (buttons, buns, tips...). */
  ball(c: THREE.Vector3, rx: number, ry: number, rz: number, o: Look & { seg?: number }): void {
    const n = o.seg ?? 10;
    this.add({
      ...o, nu: n, nv: Math.max(4, n >> 1), closed: true,
      at: (u, v, out) => {
        const a = (u - 0.5) * Math.PI * 2;
        const e = (v - 0.5) * Math.PI;
        out.set(c.x + rx * Math.cos(e) * Math.sin(a), c.y + ry * Math.sin(e), c.z + rz * Math.cos(e) * Math.cos(a));
      },
    });
  }

  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    const f = (name: string, a: number[], n: number): void => void g.setAttribute(name, new THREE.Float32BufferAttribute(a, n));
    f('position', this.pos, 3);
    f('normal', this.nor, 3);
    f('uv', this.uvs, 2);
    f('color', this.col, 3);
    f('skinWeight', this.sw, 4);
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.si, 4));
    g.setIndex(this.idx);
    return g;
  }
}

function normals(pts: THREE.Vector3[], nu: number, nv: number, closed: boolean): THREE.Vector3[] {
  const W = nu + 1;
  const nrm = pts.map(() => v3(0, 0, 0));
  const tri = (a: number, b: number, c: number): void => {
    E1.subVectors(pts[b]!, pts[a]!);
    E2.subVectors(pts[c]!, pts[a]!);
    E1.cross(E2);
    for (const i of [a, b, c]) nrm[i]!.add(E1);
  };
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * W + i;
      tri(a, a + 1, a + W + 1);
      tri(a, a + W + 1, a + W);
    }
  }
  const same = (a: number, b: number): boolean => pts[a]!.distanceToSquared(pts[b]!) < 1e-10;
  for (let j = 0; j <= nv; j++) {
    const r = j * W;
    if (closed) {
      nrm[r]!.add(nrm[r + nu]!);
      nrm[r + nu]!.copy(nrm[r]!);
    }
    // a row that collapses into one point (pole) shares one normal
    if ((j === 0 || j === nv) && same(r, r + (nu >> 1)) && same(r, r + (nu >> 2))) {
      const sum = v3(0, 0, 0);
      for (let i = 0; i <= nu; i++) sum.add(nrm[r + i]!);
      for (let i = 0; i <= nu; i++) nrm[r + i]!.copy(sum);
    }
  }
  for (const n of nrm) if (n.lengthSq() < 1e-24) n.set(0, 1, 0); else n.normalize();
  return nrm;
}
