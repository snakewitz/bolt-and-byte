import { BOARD_LAYOUTS } from '../../data/boardLayouts';
import type { GpuDef, StorageDef } from '../parts/types';
import { boardToCase, caseOf, mountedDef, moboOf, slotsFor, type Parts } from './layout';
import type { MachineState, Vec3t } from './types';

export type ConnType = 'atx24' | 'eps8' | 'pcie8' | 'pcie6' | 'hpwr' | 'sata-pwr' | 'sata-data' | 'fp' | 'fan';

export const CONN_LABEL: Record<ConnType, string> = {
  atx24: 'ATX 24-pin',
  eps8: 'EPS 8-pin (CPU)',
  pcie8: 'PCIe 8-pin',
  pcie6: 'PCIe 6-pin',
  hpwr: '12VHPWR',
  'sata-pwr': 'SATA power',
  'sata-data': 'SATA data',
  fp: 'Front panel',
  fan: 'Fan (3/4-pin)',
};

export interface PortDef {
  id: string;
  type: ConnType;
  /** 'src' ends carry a cable stub; 'dst' ends are sockets. */
  side: 'src' | 'dst';
  label: string;
  pos: Vec3t;
  axis: readonly [number, number, number];
}

/** Where the n-th PSU cable plug sits on the PSU's output face (offset from the face center, metres). The 24-pin is centered, the rest fill rows. */
export function psuStubOffset(i: number): [number, number] {
  if (i === 0) return [-0.05, 0];
  const j = i - 1;
  return [-0.02 + (j % 4) * 0.026, 0.03 - Math.floor(j / 4) * 0.022];
}

/** The cable plugs a PSU offers, in port order. */
export function psuStubTypes(psu: { connectors: { eps8: number; pcie8: number; pcie6: number; hpwr12: number; sata: number } }): ConnType[] {
  const t: ConnType[] = ['atx24'];
  for (let i = 0; i < psu.connectors.eps8; i++) t.push('eps8');
  for (let i = 0; i < psu.connectors.pcie8; i++) t.push('pcie8');
  for (let i = 0; i < psu.connectors.pcie6; i++) t.push('pcie6');
  for (let i = 0; i < psu.connectors.hpwr12; i++) t.push('hpwr');
  for (let i = 0; i < Math.min(psu.connectors.sata, 4); i++) t.push('sata-pwr');
  return t;
}

const add = (a: Vec3t, x: number, y: number, z: number): Vec3t => [a[0] + x, a[1] + y, a[2] + z];

/** All ports that exist right now (depends on mounted parts). */
export function portsFor(m: MachineState, parts: Parts): PortDef[] {
  const c = caseOf(m, parts);
  if (!c) return [];
  const out: PortDef[] = [];
  const slots = slotsFor(m, parts);
  const slot = (id: string) => slots.find((s) => s.id === id);
  const [, h, d] = c.size;
  const mb = moboOf(m, parts);
  const BL = mb ? BOARD_LAYOUTS[mb.formFactor] : null;
  const at = (u: number, v: number, off = 0.006): Vec3t => (mb ? boardToCase(c, mb.formFactor, { u, v }, off) : [0, 0, 0]);
  // case front-panel cable
  out.push({ id: 'case:fp', type: 'fp', side: 'src', label: 'Case front panel cable', pos: [0.02, -h / 2 + 0.07, d / 2 - 0.06], axis: [0, 0, 1] });
  // PSU cable stubs
  const psu = mountedDef(m, parts, 'psu');
  const ps = slot('psu');
  if (psu && psu.category === 'psu' && ps) {
    const list: { id: string; type: ConnType; label: string }[] = [{ id: 'psu:atx24', type: 'atx24', label: 'PSU 24-pin cable' }];
    for (let i = 0; i < psu.connectors.eps8; i++) list.push({ id: `psu:eps8-${i}`, type: 'eps8', label: 'PSU EPS 8-pin cable' });
    for (let i = 0; i < psu.connectors.pcie8; i++) list.push({ id: `psu:pcie8-${i}`, type: 'pcie8', label: 'PSU PCIe 8-pin cable' });
    for (let i = 0; i < psu.connectors.pcie6; i++) list.push({ id: `psu:pcie6-${i}`, type: 'pcie6', label: 'PSU PCIe 6-pin cable' });
    for (let i = 0; i < psu.connectors.hpwr12; i++) list.push({ id: `psu:hpwr-${i}`, type: 'hpwr', label: 'PSU 12VHPWR cable' });
    for (let i = 0; i < Math.min(psu.connectors.sata, 4); i++) list.push({ id: `psu:sata-${i}`, type: 'sata-pwr', label: 'PSU SATA power cable' });
    list.forEach((p, i) => out.push({ ...p, side: 'src', pos: add(ps.pos, psuStubOffset(i)[0], psuStubOffset(i)[1], psu.size[2] - ps.size[2] / 2 + 0.004), axis: [0, 0, 1] }));
  }
  if (mb && BL) {
    out.push({ id: 'mb:atx24', type: 'atx24', side: 'dst', label: 'Motherboard 24-pin socket', pos: at(BL.u - 6, 100), axis: [-1, 0, 0] });
    out.push({ id: 'mb:eps8', type: 'eps8', side: 'dst', label: 'Motherboard CPU power (EPS)', pos: at(BL.cpu.u + 15, 8), axis: [-1, 0, 0] });
    for (let i = 0; i < Math.min(mb.sataPorts, 4); i++) out.push({ id: `mb:sata-${i}`, type: 'sata-data', side: 'dst', label: `Motherboard SATA port ${i + 1}`, pos: at(BL.u - 20, BL.v - 55 + i * 9), axis: [-1, 0, 0] });
    out.push({ id: 'mb:fp', type: 'fp', side: 'dst', label: 'Motherboard front-panel header', pos: at(BL.u - 100, BL.v - 8), axis: [-1, 0, 0] });
    out.push({ id: 'mb:fan-cpu', type: 'fan', side: 'dst', label: 'CPU_FAN header', pos: at(BL.cpu.u + 55, BL.cpu.v - 30), axis: [-1, 0, 0] });
    out.push({ id: 'mb:fan-sys0', type: 'fan', side: 'dst', label: 'SYS_FAN 1 header', pos: at(BL.u - 120, 10), axis: [-1, 0, 0] });
    out.push({ id: 'mb:fan-sys1', type: 'fan', side: 'dst', label: 'SYS_FAN 2 header', pos: at(BL.u - 40, BL.v - 10), axis: [-1, 0, 0] });
  }
  const gs = slot('pcie-0');
  const gpu = mountedDef(m, parts, 'pcie-0') as GpuDef | null;
  if (gpu && gpu.category === 'gpu' && gs) {
    const [len, th, hh] = gpu.size;
    const center = add(gs.pos, -0.0235, -th / 2 + 0.004, len / 2 - 0.0515);
    gpu.power.forEach((p, i) => out.push({ id: `gpu:pwr-${i}`, type: p === '8pin' ? 'pcie8' : p === '6pin' ? 'pcie6' : 'hpwr', side: 'dst', label: `Graphics card power ${i + 1} (${p})`, pos: add(center, -(hh / 2 + 0.01), 0, len / 2 - 0.03 - i * 0.023), axis: [-1, 0, 0] }));
  }
  for (const s of slots) {
    const def = mountedDef(m, parts, s.id);
    if (!def) continue;
    if ((s.kind === 'bay35' || s.kind === 'bay25') && def.category === 'storage') {
      const sd = def as StorageDef;
      const dd = sd.size[2];
      const w = sd.size[0];
      out.push({ id: `drv:${s.id}:pwr`, type: 'sata-pwr', side: 'dst', label: `${sd.name} power`, pos: add(s.pos, -dd / 2 - 0.006, 0, -(w / 2 - 0.04)), axis: [-1, 0, 0] });
      out.push({ id: `drv:${s.id}:data`, type: 'sata-data', side: 'src', label: `${sd.name} SATA data cable`, pos: add(s.pos, -dd / 2 - 0.006, 0, -(w / 2 - 0.012)), axis: [-1, 0, 0] });
    }
    if (s.kind === 'fan' && def.category === 'fan') out.push({ id: `fan:${s.id}`, type: 'fan', side: 'src', label: 'Case fan cable', pos: add(s.pos, 0, -0.045, 0), axis: s.orient === 'fanTop' ? [0, 1, 0] : [-1, 0, 0] });
    if (s.kind === 'cooler') out.push({ id: 'cooler:fan', type: 'fan', side: 'src', label: 'CPU cooler fan cable', pos: add(s.pos, -0.03, 0, 0.03), axis: [-1, 0, 0] });
  }
  return out;
}

export function portById(m: MachineState, parts: Parts, id: string): PortDef | undefined {
  return portsFor(m, parts).find((p) => p.id === id);
}

export interface PlugResult {
  ok: boolean;
  reason?: string;
}

/** Can the cable stub `srcId` be plugged into socket `dstId`? */
export function canPlug(m: MachineState, parts: Parts, srcId: string, dstId: string): PlugResult {
  const ports = portsFor(m, parts);
  const src = ports.find((p) => p.id === srcId);
  const dst = ports.find((p) => p.id === dstId);
  if (!src || !dst || src.side !== 'src' || dst.side !== 'dst') return { ok: false, reason: 'That cable does not go there' };
  if (Object.values(m.cables).includes(dstId)) return { ok: false, reason: 'That socket is already in use' };
  if (src.type !== dst.type) return { ok: false, reason: `${CONN_LABEL[src.type]} plug does not fit a ${CONN_LABEL[dst.type]} socket (different shape and keying)` };
  return { ok: true };
}

/** Is there a cable of this socket's type that is not plugged in anywhere? */
export function hasFreeCable(m: MachineState, parts: Parts, dstId: string): boolean {
  const ports = portsFor(m, parts);
  const type = ports.find((p) => p.id === dstId)?.type;
  return ports.some((p) => p.side === 'src' && p.type === type && !m.cables[p.id]);
}

/** Join two cable ends clicked in any order (cable first or socket first). */
export function joinEnds(m: MachineState, parts: Parts, a: string, b: string): PlugResult & { src: string; dst: string } {
  const [src, dst] = portById(m, parts, a)?.side === 'src' ? [a, b] : [b, a];
  if (m.cables[src]) return { ok: false, reason: 'That cable is already plugged in', src, dst };
  return { ...canPlug(m, parts, src, dst), src, dst };
}

export function plug(m: MachineState, srcId: string, dstId: string): void {
  m.cables[srcId] = dstId;
  if (srcId === 'case:fp') delete m.damage['fp'];
}

export function unplug(m: MachineState, srcId: string): void {
  delete m.cables[srcId];
  if (m.tied) delete m.tied[srcId];
}

/** Drop cables whose ports no longer exist (part removed). */
export function pruneCables(m: MachineState, parts: Parts): void {
  const ids = new Set(portsFor(m, parts).map((p) => p.id));
  for (const [s, d] of Object.entries(m.cables)) if (!ids.has(s) || !ids.has(d)) delete m.cables[s];
}

/** Wire everything the right way (used by tests and the debug helper). */
export function autoCable(m: MachineState, parts: Parts): void {
  const ports = portsFor(m, parts);
  const used = new Set<string>(Object.values(m.cables));
  for (const src of ports.filter((p) => p.side === 'src' && !m.cables[p.id])) {
    if (src.type === 'sata-pwr' || src.type === 'pcie8' || src.type === 'pcie6' || src.type === 'hpwr' || src.type === 'eps8' || src.type === 'atx24' || src.type === 'fp' || src.type === 'fan' || src.type === 'sata-data') {
      const dst = ports.find((p) => p.side === 'dst' && p.type === src.type && !used.has(p.id));
      if (dst) {
        m.cables[src.id] = dst.id;
        used.add(dst.id);
      }
    }
  }
}
