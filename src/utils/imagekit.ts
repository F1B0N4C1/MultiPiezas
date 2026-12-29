export interface ImageTransformOptions {
  width: number;
  quality?: number;
}

/**
 * Limpia y valida URLs de imagen: rechaza valores basura como "." o esquemas no HTTP(S).
 */
export function sanitizeImageUrl(raw: string | undefined | null): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed || trimmed === '.' || trimmed === '-') return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

/**
 * Aplica o reemplaza parámetros de transformación de ImageKit (?tr=w-...,q-...,f-auto)
 * sin duplicar la query string si la URL ya los tenía.
 */
export function getOptimizedImageUrl(
  raw: string | undefined | null,
  { width, quality = 80 }: ImageTransformOptions
): string {
  const clean = sanitizeImageUrl(raw);
  if (!clean) return '';

  try {
    const url = new URL(clean);
    if (url.hostname === 'ik.imagekit.io' || url.hostname.endsWith('.imagekit.io')) {
      const existing = url.searchParams.get('tr');
      const parts = existing
        ? existing
            .split(',')
            .map((p) => p.trim())
            .filter((p) => p && !p.startsWith('w-') && !p.startsWith('q-') && !p.startsWith('f-'))
        : [];
      parts.push(`w-${width}`, `q-${quality}`, 'f-auto');
      url.searchParams.set('tr', parts.join(','));
      return url.toString();
    }
    return clean;
  } catch {
    return clean;
  }
}
