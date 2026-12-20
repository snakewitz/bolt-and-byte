import { describe, expect, it } from 'vitest';
import { PART_CATALOG } from '../src/data/parts';
import { NO_FILTERS, applyFilters, buildRows, productStats, reviewsOf, specsOf } from '../src/sim/market/storefront';

describe('storefront', () => {
  it('has a spec sheet for every part', () => {
    for (const d of PART_CATALOG) {
      const s = specsOf(d);
      expect(s.length, d.id).toBeGreaterThanOrEqual(3);
      for (const [k, v] of s) {
        expect(k).not.toBe('');
        expect(v, `${d.id} ${k}`).not.toMatch(/undefined|NaN/);
      }
    }
  });
  it('has stable ratings and reviews', () => {
    const d = PART_CATALOG[0]!;
    expect(productStats(d)).toEqual(productStats(d));
    expect(productStats(d).rating).toBeGreaterThanOrEqual(3.7);
    expect(productStats(d).rating).toBeLessThanOrEqual(4.9);
    const r = reviewsOf(d);
    expect(r).toHaveLength(4);
    expect(r[0]!.stars).toBeGreaterThanOrEqual(r[3]!.stars);
  });
  it('builds a row per part with a new-condition best offer', () => {
    const rows = buildRows(3, 1);
    expect(rows).toHaveLength(PART_CATALOG.length);
    for (const r of rows) {
      expect(r.best.price).toBeGreaterThan(0);
      expect(r.best.listingId).toContain(r.id);
    }
    expect(buildRows(3, 0.5)[0]!.best.price).toBeLessThan(rows[0]!.best.price);
  });
  it('filters and sorts', () => {
    const rows = buildRows(2, 1);
    const gpus = applyFilters(rows, { ...NO_FILTERS, category: 'gpu' }, 'price-asc');
    expect(gpus.length).toBeGreaterThan(5);
    expect(gpus.every((r) => r.category === 'gpu')).toBe(true);
    expect(gpus[0]!.best.price).toBeLessThanOrEqual(gpus[gpus.length - 1]!.best.price);
    expect(applyFilters(rows, { ...NO_FILTERS, query: 'ryzen' }, 'featured').every((r) => /ryzen/i.test(r.name))).toBe(true);
    const brand = rows[0]!.brand;
    expect(applyFilters(rows, { ...NO_FILTERS, brands: [brand] }, 'rating').every((r) => r.brand === brand)).toBe(true);
    expect(applyFilters(rows, { ...NO_FILTERS, usedOnly: true }, 'price-desc').every((r) => r.usedFrom !== null)).toBe(true);
    expect(applyFilters(rows, { ...NO_FILTERS, max: 20 }, 'featured').every((r) => r.best.price <= 20)).toBe(true);
  });
});
