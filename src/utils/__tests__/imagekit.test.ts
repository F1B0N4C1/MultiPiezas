import { describe, expect, it } from 'vitest';
import { getOptimizedImageUrl, sanitizeImageUrl } from '../imagekit';

describe('sanitizeImageUrl', () => {
  it('rejects junk placeholders and non-http(s) URLs', () => {
    expect(sanitizeImageUrl('.')).toBe('');
    expect(sanitizeImageUrl('-')).toBe('');
    expect(sanitizeImageUrl('')).toBe('');
    expect(sanitizeImageUrl(null)).toBe('');
    expect(sanitizeImageUrl(undefined)).toBe('');
    expect(sanitizeImageUrl('javascript:alert(1)')).toBe('');
    expect(sanitizeImageUrl('ftp://example.com/photo.jpg')).toBe('');
    expect(sanitizeImageUrl('data:image/png;base64,abc')).toBe('');
    expect(sanitizeImageUrl('not-a-url')).toBe('');
  });

  it('accepts valid http and https URLs', () => {
    expect(sanitizeImageUrl('https://ik.imagekit.io/ajcp/90311-80003.avif')).toBe(
      'https://ik.imagekit.io/ajcp/90311-80003.avif'
    );
    expect(sanitizeImageUrl('http://example.com/img.png')).toBe('http://example.com/img.png');
  });
});

describe('getOptimizedImageUrl', () => {
  it('replaces existing ImageKit ?tr=w-400,q-80 cleanly without duplicating params', () => {
    const result = getOptimizedImageUrl('https://ik.imagekit.io/ajcp/90311-80003.avif?tr=w-400,q-80', {
      width: 240,
      quality: 75,
    });
    const parsed = new URL(result);
    expect(parsed.searchParams.getAll('tr')).toHaveLength(1);
    expect(parsed.searchParams.get('tr')).toBe('w-240,q-75,f-auto');
  });

  it('preserves unrelated ImageKit transform directives and chained steps', () => {
    const result = getOptimizedImageUrl(
      'https://ik.imagekit.io/ajcp/sample.jpg?tr=fo-auto,w-400,q-80,f-webp',
      { width: 100, quality: 70 }
    );
    const parsed = new URL(result);
    expect(parsed.searchParams.get('tr')).toBe('fo-auto,w-100,q-70,f-auto');

    const chained = getOptimizedImageUrl(
      'https://ik.imagekit.io/ajcp/sample.jpg?tr=w-400,q-80:rt-90',
      { width: 240, quality: 75 }
    );
    expect(new URL(chained).searchParams.get('tr')).toBe('w-240,q-75,f-auto:rt-90');
  });

  it('strips path-based ImageKit /tr:.../ segments when applying query transforms', () => {
    const result = getOptimizedImageUrl(
      'https://ik.imagekit.io/ajcp/tr:w-200,q-50/a.jpg',
      { width: 600, quality: 80 }
    );
    const parsed = new URL(result);
    expect(parsed.pathname).toBe('/ajcp/a.jpg');
    expect(parsed.searchParams.get('tr')).toBe('w-600,q-80,f-auto');
  });

  it('adds transform query param when ImageKit URL has none', () => {
    const result = getOptimizedImageUrl('https://ik.imagekit.io/ajcp/item.png', {
      width: 300,
    });
    const parsed = new URL(result);
    expect(parsed.searchParams.get('tr')).toBe('w-300,q-80,f-auto');
  });

  it('leaves non-ImageKit URLs intact', () => {
    const external = 'https://cdn.example.com/parts/item.jpg?size=large';
    expect(getOptimizedImageUrl(external, { width: 240, quality: 75 })).toBe(external);
  });

  it('returns empty string for invalid or placeholder URLs', () => {
    expect(getOptimizedImageUrl('.', { width: 100 })).toBe('');
    expect(getOptimizedImageUrl('javascript:void(0)', { width: 100 })).toBe('');
  });
});
