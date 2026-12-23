import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { caseOf, slotById, trayHoles, type Parts, type TrayHole } from '../sim/machine/layout';
import { portsFor, type ConnType, type PortDef } from '../sim/machine/ports';
import { isTied, snagged } from '../sim/machine/tidy';
import type { MachineState } from '../sim/machine/types';
import { Dimmer, magnet, onTop, type Target } from './cableFocus';

/**
 * Connector look per type. Local frame of a connector: z = insertion axis, x = width, y = height.
 * Every cable type has its own sleeve color, a keyed housing, a pin face and a name tag, so you can tell them apart.
 */
interface Look {
  w: number;
  h: number;
  d: number;
  color: number;
  r: number;
  /** pin grid (columns along width, rows along height) */
  pins: [number, number];
  tag: string;
}
const LOOK: Record<ConnType, Look> = {
  atx24: { w: 0.012, h: 0.05, d: 0.018, color: 0xdcdfe6, r: 0.0042, pins: [2, 12], tag: 'ATX 24-pin' },
  eps8: { w: 0.024, h: 0.012, d: 0.016, color: 0xf2c230, r: 0.003, pins: [4, 2], tag: 'CPU 8-pin' },
  pcie8: { w: 0.021, h: 0.012, d: 0.016, color: 0x3d7bff, r: 0.003, pins: [4, 2], tag: 'PCIe 8-pin' },
  pcie6: { w: 0.016, h: 0.012, d: 0.016, color: 0x2ec4b6, r: 0.003, pins: [3, 2], tag: 'PCIe 6-pin' },
  hpwr: { w: 0.02, h: 0.009, d: 0.014, color: 0xb05cff, r: 0.0036, pins: [6, 2], tag: '12VHPWR' },
  'sata-pwr': { w: 0.02, h: 0.006, d: 0.012, color: 0xff8a2b, r: 0.0024, pins: [5, 1], tag: 'SATA power' },
  'sata-data': { w: 0.013, h: 0.006, d: 0.012, color: 0xe84a5f, r: 0.002, pins: [4, 1], tag: 'SATA data' },
  fp: { w: 0.02, h: 0.008, d: 0.012, color: 0x9aa4b8, r: 0.002, pins: [5, 2], tag: 'Front panel' },
  fan: { w: 0.01, h: 0.005, d: 0.008, color: 0xeeeeee, r: 0.0018, pins: [4, 1], tag: 'Fan' },
};
const SILK: Record<ConnType, string> = {
  atx24: 'ATX 24', eps8: 'CPU 8', pcie8: 'PCIE 8', pcie6: 'PCIE 6', hpwr: '12VHPWR', 'sata-pwr': 'SATA PWR', 'sata-data': 'SATA', fp: 'F_PANEL', fan: 'FAN',
};
/** Insertion direction of every plug that goes into a motherboard / card socket. */
const SOCKET_AXIS = new THREE.Vector3(-1, 0, 0);

const Z = new THREE.Vector3(0, 0, 1);
const proxyGeo = new THREE.SphereGeometry(0.012, 6, 4);
const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;

// ---------- shared textures / materials (never disposed) ----------
const cache = new Map<string, THREE.Material>();
function memo<T extends THREE.Material>(key: string, make: () => T): T {
  let m = cache.get(key) as T | undefined;
  if (!m) {
    m = make();
    cache.set(key, m);
  }
  return m;
}
function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const faceMat = (t: ConnType): THREE.Material =>
  memo(`face:${t}`, () => {
    const [cols, rows] = LOOK[t].pins;
    const cell = 24;
    const tex = canvasTex(cols * cell + 8, rows * cell + 8, (g) => {
      g.fillStyle = '#07080a';
      g.fillRect(0, 0, 999, 999);
      g.fillStyle = '#d9a93a';
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) g.fillRect(4 + c * cell + 6, 4 + r * cell + 6, cell - 12, cell - 12);
    });
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 });
  });
const silkMat = (t: ConnType): THREE.Material =>
  memo(`silk:${t}`, () => {
    const tex = canvasTex(256, 48, (g) => {
      g.fillStyle = '#e8e8dc';
      g.font = 'bold 34px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(SILK[t], 128, 26);
    });
    return new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  });
const tagMat = (t: ConnType): THREE.SpriteMaterial =>
  memo(`tag:${t}`, () => {
    const tex = canvasTex(256, 64, (g) => {
      g.fillStyle = 'rgba(12,13,16,0.9)';
      g.fillRect(0, 0, 256, 64);
      g.fillStyle = hex(LOOK[t].color);
      g.fillRect(0, 0, 14, 64);
      g.fillStyle = '#fff';
      g.font = 'bold 30px system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(LOOK[t].tag, 135, 34);
    });
    return new THREE.SpriteMaterial({ map: tex, depthTest: true, transparent: true });
  });
const plain = (key: string, color: number, rough = 0.55, metal = 0.1): THREE.MeshStandardMaterial => memo(key, () => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }));
/** Black braided sleeving (like real PSU cables) with a faint tint per cable type; the connector latch + name tag carry the color code. */
const braid = (): THREE.CanvasTexture =>
  memo('braidTex', () => new THREE.MeshBasicMaterial({ map: canvasTex(32, 32, (g) => {
    g.fillStyle = '#6a6c72';
    g.fillRect(0, 0, 32, 32);
    g.lineWidth = 3;
    for (const [c, dir] of [['#9a9ca4', 1], ['#4a4c52', -1]] as const) {
      g.strokeStyle = c;
      for (let i = -32; i < 64; i += 8) {
        g.beginPath();
        g.moveTo(i, dir === 1 ? 0 : 32);
        g.lineTo(i + 32, dir === 1 ? 32 : 0);
        g.stroke();
      }
    }
  }) })).map as THREE.CanvasTexture;
const sleeve = (t: ConnType): THREE.Material =>
  memo(`sleeve:${t}`, () => {
    const tex = braid();
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    const tint = new THREE.Color(0x2b2d32).lerp(new THREE.Color(LOOK[t].color), 0.22);
    return new THREE.MeshStandardMaterial({ map: tex, color: tint.multiplyScalar(1.7), roughness: 0.85, metalness: 0 });
  });
const latchMat = (t: ConnType): THREE.Material => plain(`latch:${t}`, LOOK[t].color, 0.4, 0.1);
const glowMat = (): THREE.MeshBasicMaterial => memo('glow', () => new THREE.MeshBasicMaterial({ color: 0x2dff7a, transparent: true, opacity: 0.5, depthWrite: false }));

/** Geometry accumulated per material so the whole cable set costs a handful of draw calls. */
class Batch {
  private parts = new Map<string, { mat: THREE.Material; geos: THREE.BufferGeometry[] }>();
  add(key: string, mat: THREE.Material, g: THREE.BufferGeometry): void {
    const e = this.parts.get(key) ?? { mat, geos: [] };
    e.geos.push(g);
    this.parts.set(key, e);
  }
  /** `order` > 0: draw over everything else, in the order the materials were added. */
  build(parent: THREE.Object3D, own: THREE.BufferGeometry[], order = 0): void {
    let n = order;
    for (const { mat, geos } of this.parts.values()) {
      const merged = mergeGeometries(geos.map((g) => (g.index ? g : g.toNonIndexed())), false) ?? geos[0]!;
      for (const g of geos) if (g !== merged) g.dispose();
      own.push(merged);
      const mesh = new THREE.Mesh(merged, order ? onTop(mat) : mat);
      mesh.castShadow = !order;
      if (order) mesh.renderOrder = n++;
      parent.add(mesh);
    }
  }
}

const orient = (ax: THREE.Vector3): THREE.Quaternion => new THREE.Quaternion().setFromUnitVectors(Z, ax.clone().normalize());
const at = (g: THREE.BufferGeometry, q: THREE.Quaternion, pos: THREE.Vector3, local: [number, number, number]): THREE.BufferGeometry => g.translate(...local).applyQuaternion(q).translate(pos.x, pos.y, pos.z);

/** Sockets, plugs and visible cables (routed lanes), all in case-local space. */
export class CableView {
  readonly group = new THREE.Group();
  proxies: THREE.Object3D[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private held = new THREE.Group();
  private heldGeos: THREE.BufferGeometry[] = [];
  private ports = new Map<string, PortDef>();
  private content: THREE.Group | null = null;
  private heldType: ConnType | null = null;
  private dimmer = new Dimmer();
  /** Free cable ends that fit the one in the hand. */
  private targets: Target[] = [];
  private focus: THREE.Group | null = null;
  private holes: TrayHole[] = [];
  private combTags: THREE.Sprite[] = [];
  private snap = new THREE.Vector3();
  private snapped = false;

  constructor() {
    this.group.add(this.held, this.dimmer.mesh);
  }

  /** The matching end the player aims at (roughly is enough), or null. */
  aim(ray: THREE.Ray): Target | null {
    return magnet(this.targets, this.group.matrixWorld, ray);
  }

  /** `open`: the inside of the PC can be reached. `laid`: it lies flat, then the column's name tags would cover each other. */
  tick(dt: number, open: boolean, laid: boolean): void {
    for (const t of this.combTags) t.visible = !laid;
    this.dimmer.active = open && this.heldType !== null;
    this.dimmer.tick(dt);
    if (this.focus) this.focus.visible = open;
    if (this.heldType) (onTop(glowMat()) as THREE.MeshBasicMaterial).opacity = 0.5 + 0.25 * Math.sin(performance.now() / 260);
  }

  /** A plug (or an empty socket) as geometry: housing, colored latch, pin face. `back` = where the cable leaves. */
  private connector(b: Batch, p: { type: ConnType; pos: THREE.Vector3; axis: THREE.Vector3 }, kind: 'plug' | 'socket' | 'stub' | 'held'): void {
    const l = LOOK[p.type];
    const q = orient(p.axis);
    const dep = kind === 'socket' ? l.d * 0.6 : l.d;
    const c: [number, number, number] = [0, 0, dep / 2];
    b.add(kind === 'socket' ? 'socket' : 'housing', plain(kind === 'socket' ? 'socket' : 'housing', kind === 'socket' ? 0x0c0d10 : 0x17181c, 0.6), at(new THREE.BoxGeometry(l.w, l.h, dep), q, p.pos, c));
    if (kind !== 'socket') b.add(`latch:${p.type}`, latchMat(p.type), at(new THREE.BoxGeometry(l.w * 0.45, 0.0025, dep * 0.5), q, p.pos, [0, l.h / 2 + 0.00125, dep * 0.35]));
    else b.add('socket-rim', plain('rim', 0x2a2c33, 0.5, 0.3), at(new THREE.BoxGeometry(l.w + 0.003, l.h + 0.003, 0.0015), q, p.pos, [0, 0, dep]));
    if (kind === 'held') b.add(`face:${p.type}`, faceMat(p.type), at(new THREE.PlaneGeometry(l.w * 0.82, l.h * 0.76).rotateY(Math.PI), q, p.pos, [0, 0, -0.0008]));
    else if (kind !== 'plug') b.add(`face:${p.type}`, faceMat(p.type), at(new THREE.PlaneGeometry(l.w * 0.82, l.h * 0.76), q, p.pos, [0, 0, dep + 0.0008]));
  }

  private lane = 0;
  private lo = new THREE.Vector3(-9, -9, -9);
  private hi = new THREE.Vector3(9, 9, 9);
  private tagN = 0;

  /** Tidy route from a cable stub to a socket: out of the stub, along a lane in front of the board, up/down, then straight into the socket. */
  /** Keeps a cable inside the closed case: side panel, front and top are the limits. */
  private inside(pts: THREE.Vector3[]): THREE.Vector3[] {
    for (const p of pts) p.clamp(this.lo, this.hi);
    return dedupe(pts);
  }

  private route(a: PortDef, e1: THREE.Vector3, ea: THREE.Vector3, tied: boolean, xMin: number): THREE.Vector3[] {
    const la = LOOK[a.type];
    const p0 = new THREE.Vector3(...a.pos);
    const a0 = new THREE.Vector3(...a.axis);
    const s = p0.clone().addScaledVector(a0, la.d);
    const out = s.clone().addScaledVector(a0, 0.04);
    const k = (this.lane++ % 8) * 0.0048;
    const ap = e1.clone().addScaledVector(ea, 0.025);
    const bulge = tied ? 0 : 0.018;
    const zL = Math.max(out.z, e1.z) + 0.022 + k;
    const xL = Math.max(xMin, Math.min(s.x, ap.x) - 0.012 - k - bulge);
    const pts = [p0, s, out, new THREE.Vector3(xL, out.y, zL), new THREE.Vector3(xL, e1.y, zL), new THREE.Vector3(xL, e1.y, e1.z), ap, e1];
    return this.inside(pts);
  }

  /** Tied cables disappear through the tray, run along its back and come out next to their socket. Null when no opening helps. */
  private routeBehind(a: PortDef, e1: THREE.Vector3, ea: THREE.Vector3): THREE.Vector3[] | null {
    const near = (z: number, y: number): TrayHole | undefined => this.holes.reduce<TrayHole | undefined>((m, h) => (!m || Math.hypot(h.z - z, h.y - y) < Math.hypot(m.z - z, m.y - y) ? h : m), undefined);
    const p0 = new THREE.Vector3(...a.pos);
    const a0 = new THREE.Vector3(...a.axis);
    const s = p0.clone().addScaledVector(a0, LOOK[a.type].d);
    const from = near(s.z, s.y);
    const to = near(e1.z, e1.y);
    if (!from || !to || from === to) return null;
    const k = ((this.lane++ % 6) - 2.5) * 0.0032;
    const tray = this.hi.x; // hi.x is the tray plane
    const [front, behind] = [tray - 0.016, tray + 0.0052];
    const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
    const [fy, fz, ty, tz] = [from.y + (from.h > from.w ? k : 0), from.z + (from.h > from.w ? 0 : k), to.y + (to.h > to.w ? k : 0), to.z + (to.h > to.w ? 0 : k)];
    const lane = fz + k;
    const up = Math.sign(ty - fy) * 0.014;
    const along = Math.sign(tz - lane) * 0.014;
    return dedupe([p0, s, s.clone().addScaledVector(a0, 0.012), v(front, fy, fz), v(behind, fy + up, lane), v(behind, ty - up, lane), v(behind, ty, lane + along), v(behind, ty, tz - along * 0.6), v(front, ty, tz), e1.clone().addScaledVector(ea, 0.02), e1]);
  }

  private tube(b: Batch, pts: THREE.Vector3[], type: ConnType): THREE.CatmullRomCurve3 {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const geo = new THREE.TubeGeometry(curve, Math.max(24, pts.length * 8), LOOK[type].r, 8, false);
    const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
    const reps = curve.getLength() / 0.012;
    const circ = 2;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * reps, uv.getY(i) * circ);
    b.add(`tube:${type}`, sleeve(type), geo);
    return curve;
  }

  rebuild(m: MachineState, parts: Parts, heldSrc: string | null, showPorts: boolean): void {
    this.clear();
    const list = portsFor(m, parts);
    const used = new Set(Object.values(m.cables));
    const content = new THREE.Group();
    this.group.add(content);
    this.content = content;
    for (const p of list) this.ports.set(p.id, p);
    const c = caseOf(m, parts);
    this.holes = c ? trayHoles(c) : [];
    const xMin = c ? -c.size[0] / 2 + 0.035 : -0.1;
    if (c) {
      const [hw, hh, hd] = [c.size[0] / 2, c.size[1] / 2, c.size[2] / 2];
      this.lo.set(-hw + 0.018, -hh + 0.018, -hd + 0.01);
      this.hi.set(hw - 0.012, hh - 0.012, hd - 0.026);
    }
    const snag = snagged(m) ? m.snag : null;
    const fan = snag ? slotById(m, parts, 'fan-rear-0') : undefined;
    const b = new Batch();
    const glow = new Batch();
    const vec = (a: readonly number[]): THREE.Vector3 => new THREE.Vector3(a[0], a[1], a[2]);
    const glowAt = (type: ConnType, axis: THREE.Vector3, pos: THREE.Vector3): void => {
      const l = LOOK[type];
      glow.add('glow', glowMat(), at(new THREE.BoxGeometry(l.w + 0.009, l.h + 0.009, l.d * 0.6 + 0.004), orient(axis), pos, [0, 0, l.d * 0.3]));
      this.connector(focus, { type, pos, axis }, 'stub');
    };
    // free power supply cables stand in a neat column on the open side, plugs facing the player
    const comb = new Map<string, THREE.Vector3>();
    if (c) {
      const psu = list.filter((p) => p.id.startsWith('psu:')).reverse();
      let y = -c.size[1] / 2 + 0.028;
      for (const p of psu) {
        const half = Math.max(0.0165, LOOK[p.type].h + 0.006) / 2;
        y += half;
        comb.set(p.id, new THREE.Vector3(-c.size[0] / 2 + 0.024 + LOOK[p.type].d, y, p.pos[2] + 0.034));
        y += half;
      }
    }
    const focus = new Batch();
    const heldDst = heldSrc !== null && this.ports.get(heldSrc)?.side === 'dst';
    const heldType = heldSrc ? (this.ports.get(heldSrc)?.type ?? null) : null;
    this.heldType = heldType;
    this.lane = 0;
    this.tagN = 0;
    for (const p of list) {
      const dst = m.cables[p.id];
      const pos = vec(p.pos);
      const axis = vec(p.axis);
      let proxyPos = pos.clone();
      if (p.id === heldSrc) continue;
      if (p.side === 'src') {
        if (dst) {
          const q = this.ports.get(dst);
          if (!q) continue;
          const l = LOOK[p.type];
          const qa = vec(q.axis);
          const qpos = vec(q.pos);
          const e1 = qpos.clone().addScaledVector(qa, l.d);
          const tied = isTied(m, p.id);
          const pts = (tied ? this.routeBehind(p, e1, qa) : null) ?? this.route(p, e1, qa, tied, xMin);
          if (p.id === snag && fan) pts.splice(3, pts.length - 5, new THREE.Vector3(fan.pos[0] - 0.02, fan.pos[1] - 0.085, fan.pos[2] + 0.05), new THREE.Vector3(fan.pos[0] - 0.012, fan.pos[1] - 0.026, fan.pos[2] + fan.size[2] / 2 + 0.003));
          const curve = this.tube(b, pts, p.type);
          this.connector(b, { type: p.type, pos, axis }, 'plug');
          this.connector(b, { type: p.type, pos: qpos, axis: qa }, 'plug');
          if (tied) this.tieBand(b, curve);
        } else {
          const l = LOOK[p.type];
          const tip = pos.clone().addScaledVector(axis, l.d + 0.05);
          tip.y -= 0.03;
          const mid = pos.clone().addScaledVector(axis, 0.03);
          if (p.type === 'fp') {
            // hangs down between the front fans and the drive cage, towards the open side
            tip.set(pos.x - 0.05, pos.y - 0.012, pos.z + 0.012);
            mid.set(pos.x - 0.02, pos.y + 0.006, pos.z + l.d + 0.006);
          }
          const spot = comb.get(p.id);
          const face = spot ? SOCKET_AXIS : axis;
          if (spot) {
            tip.copy(spot);
            this.tube(b, dedupe([pos, pos.clone().addScaledVector(axis, l.d + 0.004), tip.clone().add(new THREE.Vector3(0.03, 0, -0.004)), tip.clone()]), p.type);
          } else {
            tip.clamp(this.lo, this.hi).addScaledVector(axis, tip.dot(axis) > this.hi.dot(axis) - l.d && axis.z > 0 ? -l.d : 0);
            this.tube(b, this.inside([pos, mid, tip.clone()]), p.type);
          }
          this.connector(b, { type: p.type, pos, axis }, 'plug');
          this.connector(b, { type: p.type, pos: tip, axis: face }, 'stub');
          const match = heldDst && heldType === p.type;
          if (match) {
            glowAt(p.type, face, tip);
            this.targets.push({ id: p.id, pos: tip.clone(), axis: face });
          }
          // name tag: beside the plug in the column, above it elsewhere; only the useful ones while a cable is in the hand
          if (!heldType || match) {
            const mat = tagMat(p.type);
            const tag = new THREE.Sprite(match ? (onTop(mat) as THREE.SpriteMaterial) : mat);
            if (match) tag.renderOrder = 40;
            tag.scale.set(0.05, 0.0125, 1);
            tag.position.copy(tip).addScaledVector(face, l.d * 0.5).add(spot ? new THREE.Vector3(0, 0, -(l.w / 2 + 0.03)) : new THREE.Vector3(0, 0.022 + (this.tagN++ % 3) * 0.014, 0));
            content.add(tag);
            if (spot) this.combTags.push(tag);
          }
          proxyPos = tip.clone().addScaledVector(face, l.d * 0.5);
        }
      } else if (!used.has(p.id)) {
        this.connector(b, { type: p.type, pos, axis }, 'socket');
        if (!heldDst && heldType === p.type) {
          glowAt(p.type, axis, pos);
          this.targets.push({ id: p.id, pos: pos.clone(), axis });
        }
        if (p.id.startsWith('mb:')) {
          const l = LOOK[p.type];
          const lw = 0.032;
          const sp = pos.clone().add(new THREE.Vector3(0.0052 - 0.0, 0, -(l.w / 2 + lw / 2 + 0.004)));
          const g = new THREE.PlaneGeometry(lw, 0.0065).rotateY(-Math.PI / 2).translate(sp.x, sp.y, sp.z);
          b.add(`silk:${p.type}`, silkMat(p.type), g);
        }
      }
      if (!showPorts) continue;
      const proxy = new THREE.Mesh(proxyGeo, proxyMat);
      proxy.position.copy(proxyPos);
      proxy.userData['portId'] = p.id;
      content.add(proxy);
      this.proxies.push(proxy);
    }
    b.build(content, this.geos);
    if (this.targets.length) {
      const g = new THREE.Group();
      glow.build(g, this.geos, 11);
      focus.build(g, this.geos, 12);
      content.add(g);
      this.focus = g;
    }
  }

  /** A black cable tie around the middle of a tied cable. */
  private tieBand(b: Batch, curve: THREE.CatmullRomCurve3): void {
    for (const t of [0.35, 0.65]) {
      const p = curve.getPoint(t);
      const tan = curve.getTangent(t);
      const g = new THREE.TorusGeometry(0.0075, 0.0013, 5, 12);
      g.applyQuaternion(orient(tan)).translate(p.x, p.y, p.z);
      b.add('tie', plain('tie', 0x0d0e10, 0.8, 0), g);
    }
  }

  /** The cable the player is holding follows `end` (case-local). */
  setHeld(srcId: string | null, cursor: THREE.Vector3 | null, target: Target | null = null): void {
    for (const ch of [...this.held.children]) this.held.remove(ch);
    for (const g of this.heldGeos) g.dispose();
    this.heldGeos = [];
    const p = srcId ? this.ports.get(srcId) : undefined;
    if (!p || !cursor) {
      this.snapped = false;
      return;
    }
    const axis = target?.axis ?? SOCKET_AXIS;
    // hop onto the matching end and wait right in front of it, so a click visibly pushes it in
    if (target) cursor.copy(target.pos).addScaledVector(target.axis, LOOK[p.type].d + 0.012);
    if (this.snapped) this.snap.lerp(cursor, target ? 0.35 : 0.6);
    else this.snap.copy(cursor);
    this.snapped = true;
    const end = this.snap.clone();
    const l = LOOK[p.type];
    const p0 = new THREE.Vector3(...p.pos);
    const a0 = new THREE.Vector3(...p.axis);
    const s = p0.clone().addScaledVector(a0, l.d);
    const out = s.clone().addScaledVector(a0, 0.05);
    const back = end.clone().addScaledVector(axis, l.d);
    const mid = out.clone().add(back).multiplyScalar(0.5);
    mid.y -= 0.02 + 0.1 * out.distanceTo(back);
    const b = new Batch();
    this.tube(b, dedupe([p0, s, out, mid, back.clone().addScaledVector(axis, 0.03), back]), p.type);
    this.connector(b, { type: p.type, pos: end, axis: axis }, 'held');
    this.connector(b, { type: p.type, pos: p0, axis: a0 }, 'plug');
    b.build(this.held, this.heldGeos, 20);
    const tag = new THREE.Sprite(onTop(tagMat(p.type)) as THREE.SpriteMaterial);
    tag.renderOrder = 41;
    tag.scale.set(0.07, 0.0175, 1);
    tag.position.copy(end).add(new THREE.Vector3(0, 0.03, 0));
    this.held.add(tag);
  }

  /** Type of the cable in the hand (for HUD hints). */
  get heldKind(): ConnType | null {
    return this.heldType;
  }

  private clear(): void {
    if (this.content) this.group.remove(this.content);
    this.content = null;
    for (const g of this.geos) g.dispose();
    this.geos = [];
    this.proxies = [];
    this.targets = [];
    this.combTags = [];
    this.focus = null;
    this.ports.clear();
  }
}

/** Remove (nearly) duplicate neighbours so the spline never sees zero-length segments. */
function dedupe(pts: THREE.Vector3[]): THREE.Vector3[] {
  const out: THREE.Vector3[] = [];
  for (const p of pts) if (!out.length || out[out.length - 1]!.distanceTo(p) > 0.0015) out.push(p);
  return out.length >= 2 ? out : pts.slice(0, 2);
}
