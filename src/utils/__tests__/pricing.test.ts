import { describe, expect, it } from 'vitest';
import { calculateMargin, cheapestPrice, cleanTierMap, getActiveTier } from '../pricing';

describe('cheapestPrice', () => {
  it('returns the lowest available price tier', () => {
    const result = cheapestPrice({ genuino: 120, japones: 80, alternativo: 45 });
    expect(result).toMatchObject({ key: 'alternativo', label: 'Alternativo', amount: 45 });
  });

  it('returns null when no valid prices exist', () => {
    expect(cheapestPrice({})).toBeNull();
    expect(cheapestPrice(undefined)).toBeNull();
  });

  it('omits zero sale prices so they render and quote as Consultar', () => {
    const result = cheapestPrice({ genuino: 0, japones: 50 });
    expect(result).toMatchObject({ key: 'japones', amount: 50 });
    expect(cheapestPrice({ genuino: 0, alternativo: 0 })).toBeNull();
  });
});

describe('getActiveTier', () => {
  const product = {
    id: 'legacy-1',
    prices: { genuino: 80, japones: 50, alternativo: 35 },
  };

  it('returns the explicitly selected tier when available on the product', () => {
    const tier = getActiveTier(product, { 'legacy-1': 'japones' });
    expect(tier).toMatchObject({ key: 'japones', label: 'Japonés', amount: 50 });
  });

  it('falls back to cheapestPrice if selected tier is missing, unavailable, or zero', () => {
    expect(getActiveTier(product, {})).toMatchObject({ key: 'alternativo', amount: 35 });
    expect(
      getActiveTier({ id: 'legacy-2', prices: { genuino: 100 } }, { 'legacy-2': 'alternativo' })
    ).toMatchObject({ key: 'genuino', amount: 100 });
    expect(
      getActiveTier(
        { id: 'legacy-3', prices: { genuino: 180, alternativo: 0 } },
        { 'legacy-3': 'alternativo' }
      )
    ).toMatchObject({ key: 'genuino', amount: 180 });
  });
});

describe('calculateMargin', () => {
  it('calculates net profit and margin percentage relative to sale price', () => {
    expect(calculateMargin(100, 60)).toEqual({ profit: 40, percent: 40 });
    expect(calculateMargin(80, 50)).toEqual({ profit: 30, percent: 37.5 });
    expect(calculateMargin(50, 60)).toEqual({ profit: -10, percent: -20 });
    expect(calculateMargin(100, 0)).toEqual({ profit: 100, percent: 100 });
    expect(calculateMargin(50, 50.001)).toEqual({ profit: 0, percent: 0 });
  });

  it('returns null when sale price or cost is missing, invalid, negative, or sale price <= 0', () => {
    expect(calculateMargin(undefined, 50)).toBeNull();
    expect(calculateMargin(100, undefined)).toBeNull();
    expect(calculateMargin(0, 0)).toBeNull();
    expect(calculateMargin(-10, 5)).toBeNull();
    expect(calculateMargin(100, -50)).toBeNull();
    expect(calculateMargin(Number.NaN, 10)).toBeNull();
  });
});

describe('cleanTierMap', () => {
  it('keeps only valid allowed tier keys rounded to 2 decimals within bounds', () => {
    const dirty = {
      genuino: 80.556,
      japones: -5,
      alternativo: 10_000_001,
      extra: 99,
    } as Record<string, number>;

    expect(cleanTierMap(dirty)).toEqual({ genuino: 80.56 });
    expect(cleanTierMap(undefined)).toEqual({});
  });

  it('supports omitting zero (including values rounding down to 0) for public sale prices', () => {
    expect(cleanTierMap({ genuino: 0, japones: 120 }, false)).toEqual({ japones: 120 });
    expect(cleanTierMap({ genuino: 0.004 }, false)).toEqual({});
    expect(cleanTierMap({ genuino: 0, japones: 120 }, true)).toEqual({ genuino: 0, japones: 120 });
  });
});
