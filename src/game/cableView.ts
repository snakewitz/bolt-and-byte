import * as THREE from 'three';
import { portsFor, type ConnType, type PortDef } from '../sim/machine/ports';
import type { MachineState } from '../sim/machine/types';
import type { Parts } from '../sim/machine/layout';

/** Connector look per type: distinct shape (size) and color. */
const LOOK: Record<ConnType, { w: number; h: number; d: number; color: number; r: number }> = {
  atx24: { w: 0.05, h: 0.012, d: 0.018, color: 0xe9e4cf, r: 0.006 },
  eps8: { w: 0.024, h: 0.012, d: 0.016, color: 0xf2c230, r: 0.0035 },
  pcie8: { w: 0.021, h: 0.012, d: 0.016, color: 0x3d7bff, r: 0.0035 },
  pcie6: { w: 0.016, h: 0.012, d: 0.016, color: 0x2ec4b6, r: 0.003 },
  hpwr: { w: 0.02, h: 0.009, d: 0.014, color: 0xb05cff, r: 0.0035 },
  'sata-pwr': { w: 0.02, h: 0.005, d: 0.01, color: 0x303030, r: 0.0022 },
  'sata-data': { w: 0.012, h: 0.005, d: 0.01, color: 0xd9363e, r: 0.002 },
  fp: { w: 0.02, h: 0.008, d: 0.012, color: 0xb6bcc6, r: 0.002 },
  fan: { w: 0.01, h: 0.004, d: 0.008, color: 0xf0f0f0, r: 0.0018 },
};

const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const proxyGeo = new THREE.SphereGeometry(0.012, 6, 4);
const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
const Z = new THREE.Vector3(0, 0, 1);

/** Sockets, plugs and visible cables (spline tubes with sag), all in case-local space. */
export class CableView {
  readonly group = new THREE.Group();
  proxies: THREE.Object3D[] = [];
  private geos: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];
  private held = new THREE.Group();
  private heldGeo: THREE.BufferGeometry | null = null;
  private ports = new Map<string, PortDef>();

  constructor() {
    this.group.add(this.held);
  }

  portPos(id: string): THREE.Vector3 | null {
    const p = this.ports.get(id);
    return p ? new THREE.Vector3(...p.pos) : null;
  }

  private connector(p: PortDef, plugged: boolean, parent: THREE.Object3D): void {
    const l = LOOK[p.type];
    const mat = new THREE.MeshStandardMaterial({ color: plugged ? l.color : p.side === 'dst' ? 0x1a1b1f : l.color, roughness: 0.55 });
    this.mats.push(mat);
    const m = new THREE.Mesh(boxGeo, mat);
    m.scale.set(l.w, l.h, l.d);
    const ax = new THREE.Vector3(...p.axis);
    m.position.set(...p.pos).addScaledVector(ax, plugged || p.side === 'src' ? l.d / 2 : 0.001);
    m.quaternion.setFromUnitVectors(Z, ax);
    m.castShadow = true;
    parent.add(m);
  }

  private tube(pts: THREE.Vector3[], type: ConnType, parent: THREE.Object3D): THREE.Mesh {
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 28, LOOK[type].r, 6, false);
    const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(LOOK[type].color).multiplyScalar(0.55), roughness: 0.7 });
    this.geos.push(geo);
    this.mats.push(mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  private path(a: PortDef, end: THREE.Vector3, endAxis: THREE.Vector3 | null): THREE.Vector3[] {
    const p0 = new THREE.Vector3(...a.pos);
    const a0 = new THREE.Vector3(...a.axis);
    const l = LOOK[a.type];
    const s = p0.clone().addScaledVector(a0, l.d);
    const e = endAxis ? end.clone().addScaledVector(endAxis, l.d) : end.clone();
    const mid = s.clone().add(e).multiplyScalar(0.5);
    mid.y -= 0.025 + 0.12 * s.distanceTo(e);
    if (endAxis) mid.addScaledVector(a0.clone().add(endAxis), 0.03);
    return [p0, s.clone().addScaledVector(a0, 0.015), mid, endAxis ? e.clone().addScaledVector(endAxis, 0.015) : e, end];
  }

  rebuild(m: MachineState, parts: Parts, heldSrc: string | null, showPorts: boolean): void {
    this.clear();
    const list = portsFor(m, parts);
    const used = new Set(Object.values(m.cables));
    const content = new THREE.Group();
    this.group.add(content);
    this.content = content;
    for (const p of list) {
      this.ports.set(p.id, p);
    }
    for (const p of list) {
      const dst = m.cables[p.id];
      if (p.side === 'src') {
        if (p.id === heldSrc) continue;
        if (dst) {
          const q = this.ports.get(dst);
          if (!q) continue;
          const end = new THREE.Vector3(...q.pos);
          const qa = new THREE.Vector3(...q.axis);
          this.tube(this.path(p, end, qa), p.type, content);
          this.connector(p, true, content);
          this.connector(q, true, content);
        } else {
          const p0 = new THREE.Vector3(...p.pos);
          const a0 = new THREE.Vector3(...p.axis);
          const l = LOOK[p.type];
          const tip = p0.clone().addScaledVector(a0, l.d + 0.05);
          tip.y -= 0.03;
          this.tube([p0, p0.clone().addScaledVector(a0, 0.03), tip], p.type, content);
          const stub = { ...p, pos: [tip.x, tip.y, tip.z] as const };
          this.connector(stub, false, content);
        }
      } else if (!used.has(p.id)) this.connector(p, false, content);
      if (!showPorts) continue;
      const proxy = new THREE.Mesh(proxyGeo, proxyMat);
      const pos = new THREE.Vector3(...p.pos);
      if (p.side === 'src' && !dst && p.id !== heldSrc) pos.addScaledVector(new THREE.Vector3(...p.axis), LOOK[p.type].d + 0.05).y -= 0.03;
      proxy.position.copy(pos);
      proxy.userData['portId'] = p.id;
      content.add(proxy);
      this.proxies.push(proxy);
    }
  }

  private content: THREE.Group | null = null;

  /** The cable the player is holding follows `end` (case-local). */
  setHeld(srcId: string | null, end: THREE.Vector3 | null): void {
    this.held.clear();
    this.heldGeo?.dispose();
    this.heldGeo = null;
    const p = srcId ? this.ports.get(srcId) : undefined;
    if (!p || !end) return;
    const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(this.path(p, end, null)), 24, LOOK[p.type].r, 6, false);
    this.heldGeo = geo;
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: new THREE.Color(LOOK[p.type].color).multiplyScalar(0.7), roughness: 0.7 }));
    this.held.add(mesh);
    const l = LOOK[p.type];
    const c = new THREE.Mesh(boxGeo, new THREE.MeshStandardMaterial({ color: l.color }));
    c.scale.set(l.w, l.h, l.d);
    c.position.copy(end);
    this.held.add(c);
  }

  private clear(): void {
    if (this.content) this.group.remove(this.content);
    this.content = null;
    for (const g of this.geos) g.dispose();
    for (const m of this.mats) m.dispose();
    this.geos = [];
    this.mats = [];
    this.proxies = [];
    this.ports.clear();
  }
}
