import { describe, expect, it } from 'vitest';
import { cleanSpaces, formatBs, normalizeCode, normalizeText, parsePriceNumber } from '../format';

describe('parsePriceNumber', () => {
  it('parses decimal prices with dot or comma', () => {
    expect(parsePriceNumber('150.50')).toBe(150.5);
    expect(parsePriceNumber('150,50')).toBe(150.5);
    expect(parsePriceNumber('99,5')).toBe(99.5);
    expect(parsePriceNumber('0.500')).toBe(0.5);
    expect(parsePriceNumber('0,500')).toBe(0.5);
    expect(parsePriceNumber(150.556)).toBe(150.56);
    expect(parsePriceNumber(0)).toBe(0);
    expect(parsePriceNumber('0')).toBe(0);
    expect(parsePriceNumber(-0)).toBe(0);
  });

  it('parses thousands separators with dot or comma', () => {
    expect(parsePriceNumber('18.500')).toBe(18500);
    expect(parsePriceNumber('18,500')).toBe(18500);
    expect(parsePriceNumber('1.250.000')).toBe(1250000);
  });

  it('parses mixed thousands and decimal separators and currency labels', () => {
    expect(parsePriceNumber('1.250,75')).toBe(1250.75);
    expect(parsePriceNumber('1,250.75')).toBe(1250.75);
    expect(parsePriceNumber('Bs. 1.250,75')).toBe(1250.75);
    expect(parsePriceNumber('Bs. 80')).toBe(80);
    expect(parsePriceNumber('Bs. 50')).toBe(50);
    expect(parsePriceNumber('Bs. 1200')).toBe(1200);
    expect(parsePriceNumber('Bs. 150.50')).toBe(150.5);
    expect(parsePriceNumber('150,50 Bs.')).toBe(150.5);
    expect(parsePriceNumber('150.50 Bs.')).toBe(150.5);
    expect(parsePriceNumber('1.250,75 Bs.')).toBe(1250.75);
  });

  it('returns undefined for empty, invalid, negative, scientific, junk dots, or out-of-range inputs', () => {
    expect(parsePriceNumber('')).toBeUndefined();
    expect(parsePriceNumber('   ')).toBeUndefined();
    expect(parsePriceNumber(null)).toBeUndefined();
    expect(parsePriceNumber(undefined)).toBeUndefined();
    expect(parsePriceNumber('abc')).toBeUndefined();
    expect(parsePriceNumber('N.A.')).toBeUndefined();
    expect(parsePriceNumber('S.P.')).toBeUndefined();
    expect(parsePriceNumber('...')).toBeUndefined();
    expect(parsePriceNumber(',,')).toBeUndefined();
    expect(parsePriceNumber('1e3')).toBeUndefined();
    expect(parsePriceNumber('.80')).toBeUndefined();
    expect(parsePriceNumber('150.')).toBeUndefined();
    expect(parsePriceNumber('-150')).toBeUndefined();
    expect(parsePriceNumber(-1)).toBeUndefined();
    expect(parsePriceNumber(Number.NaN)).toBeUndefined();
    expect(parsePriceNumber(Number.POSITIVE_INFINITY)).toBeUndefined();
    expect(parsePriceNumber(10_000_001)).toBeUndefined();
    expect(parsePriceNumber('10000001')).toBeUndefined();
  });
});

describe('formatBs', () => {
  it('formats integers without decimal digits and suffixes Bs.', () => {
    expect(formatBs(18500)).toMatch(/^18[.,]500 Bs\.$/);
    expect(formatBs(0)).toBe('0 Bs.');
    expect(formatBs(-0)).toBe('0 Bs.');
    expect(formatBs(Number.NaN)).toBe('0 Bs.');
    expect(formatBs(150.001)).toBe('150 Bs.');
    expect(formatBs(150.996)).toBe('151 Bs.');
  });

  it('formats decimals with exactly two decimal digits and suffixes Bs.', () => {
    expect(formatBs(150.5)).toMatch(/^150[,.]50 Bs\.$/);
  });
});

describe('normalizeText', () => {
  it('lowercases, strips accents, and trims', () => {
    expect(normalizeText('  RETÉN de Cigüeñal  ')).toBe('reten de ciguenal');
    expect(normalizeText('Japonés')).toBe('japones');
    expect(normalizeText('')).toBe('');
  });
});

describe('cleanSpaces', () => {
  it('collapses repeated whitespace and trims ends', () => {
    expect(cleanSpaces('  RETEN   DE\tCAJA\nCHICO  ')).toBe('RETEN DE CAJA CHICO');
    expect(cleanSpaces('')).toBe('');
  });
});

describe('normalizeCode', () => {
  it('strips spaces, hyphens, underscores, dots, and slashes', () => {
    expect(normalizeCode('04465-0K240')).toBe('044650k240');
    expect(normalizeCode(' 90311 / 80.003_A ')).toBe('9031180003a');
    expect(normalizeCode('')).toBe('');
  });
});
