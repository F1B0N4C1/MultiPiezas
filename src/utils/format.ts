export { cleanSpaces, parsePriceNumber } from './csvCore.mjs';

/**
 * Normaliza texto para búsquedas y comparaciones: minúsculas y sin acentos.
 */
export function normalizeText(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Normaliza códigos OEM eliminando separadores comunes (espacios, guiones, puntos, barras).
 * Ej: "04465-0K240" -> "044650k240"
 */
export function normalizeCode(str: string): string {
  return normalizeText(str).replace(/[\s\-_./]/g, '');
}

/**
 * Formatea un monto numérico como precio en bolivianos.
 * Ej: 18500 -> "18.500 Bs.", 150.5 -> "150,50 Bs."
 */
export function formatBs(amount: number): string {
  if (!Number.isFinite(amount)) {
    return '0 Bs.';
  }
  const rounded = Math.round(amount * 100) / 100;
  const normalized = Object.is(rounded, -0) ? 0 : rounded;
  const hasDecimals = Math.abs(normalized % 1) > 0;
  return `${normalized.toLocaleString('es-BO', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })} Bs.`;
}
