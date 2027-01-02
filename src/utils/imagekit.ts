export { sanitizeImageUrl } from './csvCore.mjs';
import { sanitizeImageUrl } from './csvCore.mjs';

interface ImageTransformOptions {
  width: number;
  quality?: number;
}

/**
 * Aplica o reemplaza parámetros de transformación de ImageKit (?tr=w-...,q-...,f-auto)
 * preservando transformaciones encadenadas (:) y limpiando segmentos /tr:.../ de la ruta.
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
      const steps: string[] = [];

      const segments = url.pathname.split('/');
      const cleanSegments: string[] = [];
      for (const seg of segments) {
        if (seg.startsWith('tr:')) {
          const pathTr = seg.slice(3);
          for (const step of pathTr.split(':')) {
            if (step.trim()) steps.push(step.trim());
          }
        } else {
          cleanSegments.push(seg);
        }
      }
      url.pathname = cleanSegments.join('/') || '/';

      const existing = url.searchParams.get('tr');
      if (existing) {
        for (const step of existing.split(':')) {
          if (step.trim()) steps.push(step.trim());
        }
      }

      const firstKept =
        steps.length > 0
          ? steps[0]
              .split(',')
              .map((p) => p.trim())
              .filter((p) => p && !p.startsWith('w-') && !p.startsWith('q-') && !p.startsWith('f-'))
          : [];
      const remainingSteps = steps.slice(1);
      const resizeStep = [...firstKept, `w-${width}`, `q-${quality}`, 'f-auto'].join(',');
      const finalTr = [resizeStep, ...remainingSteps].join(':');
      url.searchParams.set('tr', finalTr);
      return url.toString();
    }
    return clean;
  } catch {
    return clean;
  }
}
