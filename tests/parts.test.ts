import { describe, expect, it } from 'vitest';
import { PARTS, PART_CATALOG } from '../src/data/parts';

describe('part catalog', () => {
  it('has unique ids and the agreed MVP model counts', () => {
    expect(new Set(PART_CATALOG.map((p) => p.id)).size).toBe(PART_CATALOG.length);
    const count = (c: string) => PART_CATALOG.filter((p) => p.category === c).length;
    expect(count('case')).toBe(4);
    expect(count('psu')).toBe(4);
    expect(count('motherboard')).toBe(6);
    expect(count('cpu')).toBe(6);
    expect(count('cooler')).toBe(4);
    expect(count('ram')).toBe(6);
    expect(count('gpu')).toBe(5);
    expect(count('storage')).toBe(5);
    expect(count('fan')).toBe(2);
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
        expect(p.lengthMm).toBeGreaterThan(150);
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
});
