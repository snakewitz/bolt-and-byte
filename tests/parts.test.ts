import { describe, expect, it } from 'vitest';
import { PARTS, PART_CATALOG } from '../src/data/parts';

describe('part catalog', () => {
  it('has unique ids and the agreed MVP model counts', () => {
    expect(new Set(PART_CATALOG.map((p) => p.id)).size).toBe(PART_CATALOG.length);
    const count = (c: string) => PART_CATALOG.filter((p) => p.category === c).length;
    expect(count('case')).toBeGreaterThanOrEqual(4);
    expect(count('psu')).toBeGreaterThanOrEqual(4);
    expect(count('motherboard')).toBeGreaterThanOrEqual(6);
    expect(count('cpu')).toBeGreaterThanOrEqual(6);
    expect(count('cooler')).toBeGreaterThanOrEqual(4);
    expect(count('ram')).toBeGreaterThanOrEqual(6);
    expect(count('gpu')).toBeGreaterThanOrEqual(5);
    expect(count('storage')).toBeGreaterThanOrEqual(5);
    expect(count('fan')).toBeGreaterThanOrEqual(2);
    expect(PART_CATALOG.length).toBeGreaterThanOrEqual(100);
  });

  it('every part has sane required fields', () => {
    for (const p of PART_CATALOG) {
      expect(p.brand.length, p.id).toBeGreaterThan(0);
      expect(p.model.length, p.id).toBeGreaterThan(0);
      expect(p.price, p.id).toBeGreaterThanOrEqual(0);
      expect(p.weight, p.id).toBeGreaterThan(0);
      for (const s of p.size) {
        expect(s, p.id).toBeGreaterThan(0);
        expect(s, p.id).toBeLessThan(0.7);
      }
      expect(p.id.startsWith(p.category === 'motherboard' ? 'mb-' : p.category === 'storage' ? 'sto-' : `${p.category}-`), p.id).toBe(true);
    }
  });

  it('category specific values are plausible', () => {
    for (const p of PART_CATALOG) {
      if (p.category === 'psu') expect(p.watts).toBeGreaterThanOrEqual(300);
      if (p.category === 'gpu') {
        expect(p.lengthMm).toBeGreaterThan(140);
        expect(p.lengthMm).toBeLessThan(400);
        expect(p.vramGb).toBeGreaterThanOrEqual(2);
      }
      if (p.category === 'cpu') {
        expect(p.tdp).toBeGreaterThanOrEqual(35);
        expect(p.boostGhz).toBeGreaterThanOrEqual(p.baseGhz);
      }
      if (p.category === 'ram') expect(['DDR4', 'DDR5']).toContain(p.type);
      if (p.category === 'case') expect(p.fanMounts.length).toBeGreaterThan(0);
    }
    expect(PARTS['cpu-amd-ryzen-5-5600']).toBeDefined();
  });

  it('the catalog is internally consistent (every part can be used in some build)', () => {
    const all = PART_CATALOG;
    const of = <T>(c: string): T[] => all.filter((p) => p.category === c) as unknown as T[];
    const boards = of<{ socket: string; ramType: string }>('motherboard');
    for (const c of of<{ id: string; socket: string }>('cpu')) expect(boards.some((b) => b.socket === c.socket), c.id).toBe(true);
    for (const r of of<{ id: string; type: string }>('ram')) expect(boards.some((b) => b.ramType === r.type), r.id).toBe(true);
    const maxPcie8 = Math.max(...of<{ connectors: { pcie8: number } }>('psu').map((p) => p.connectors.pcie8));
    for (const g of of<{ id: string; power: string[] }>('gpu')) expect(g.power.filter((x) => x === '8pin').length, g.id).toBeLessThanOrEqual(maxPcie8);
    const gpuMax = Math.max(...of<{ maxGpuMm: number }>('case').map((c) => c.maxGpuMm));
    for (const g of of<{ id: string; lengthMm: number }>('gpu')) expect(g.lengthMm, g.id).toBeLessThanOrEqual(gpuMax);
  });
});
