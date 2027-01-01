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
  const hasDecimals = Math.abs(amount % 1) > 0.0001;
  return `${amount.toLocaleString('es-BO', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  })} Bs.`;
}

/**
 * Parsea un precio desde texto o número soportando decimales ("150.50", "150,50")
 * y separadores de miles ("18.500", "18,500", "1.250,75", "1,250.75").
 * Devuelve undefined si está vacío, negativo o inválido.
 */
export function parsePriceNumber(raw: string | number | undefined | null): number | undefined {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0 || raw > 10_000_000) return undefined;
    return Math.round(raw * 100) / 100;
  }

  const trimmed = (raw ?? '').toString().trim();
  if (!trimmed) return undefined;

  // Quita símbolos de moneda, letras y espacios, conservando dígitos, puntos y comas.
  const cleaned = trimmed.replace(/[^\d.,-]/g, '');
  if (!cleaned || cleaned.includes('-')) return undefined;

  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  let normalized = cleaned;

  if (lastDot !== -1 && lastComma !== -1) {
    // Ambos presentes: el último es el separador decimal.
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    const parts = cleaned.split(',');
    const decimalPart = parts[parts.length - 1];
    // Si hay exactamente 1 coma y 1-2 dígitos después, es decimal (ej: "150,50").
    // Si hay 3 dígitos (ej: "18,500"), se interpreta como miles.
    if (parts.length === 2 && decimalPart.length <= 2) {
      normalized = cleaned.replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastDot !== -1) {
    const parts = cleaned.split('.');
    const decimalPart = parts[parts.length - 1];
    // Si hay múltiples puntos o exactamente 3 dígitos después del único punto, es miles.
    if (parts.length > 2 || decimalPart.length === 3) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0 || num > 10_000_000) return undefined;
  return Math.round(num * 100) / 100;
}

/**
 * Colapsa espacios repetidos y recorta los extremos.
 */
export function cleanSpaces(str: string): string {
  return (str || '').replace(/\s+/g, ' ').trim();
}
