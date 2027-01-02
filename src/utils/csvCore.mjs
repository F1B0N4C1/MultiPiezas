const MAX_MONETARY_VALUE = 10_000_000;

export function sliceCodePoints(str, max) {
  if (!str || max <= 0) return '';
  return Array.from(str).slice(0, max).join('');
}

export function cleanSpaces(str) {
  return (str || '').replace(/\s+/g, ' ').trim();
}

function normKey(str) {
  return cleanSpaces(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function hashKey(str) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function sanitizeImageUrl(raw) {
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

function roundMoney(num) {
  const rounded = Math.round(num * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function parsePriceNumber(raw) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0 || raw > MAX_MONETARY_VALUE) return undefined;
    return roundMoney(raw);
  }

  const trimmed = (raw ?? '').toString().trim();
  if (!trimmed || trimmed.includes('-')) return undefined;

  const s = trimmed
    .replace(/^(?:bs\.?|bob|\$|usd)\s*/i, '')
    .replace(/\s*(?:bs\.?|bob|\$|usd)$/i, '')
    .trim();

  if (!s || !/^\d(?:[\d.,]*\d)?$/.test(s) || /[.,]{2,}/.test(s)) {
    return undefined;
  }

  const lastDot = s.lastIndexOf('.');
  const lastComma = s.lastIndexOf(',');
  let normalized = s;

  if (lastDot !== -1 && lastComma !== -1) {
    if (lastComma > lastDot) {
      const intPart = s.slice(0, lastComma);
      const decPart = s.slice(lastComma + 1);
      if (!/^\d{1,3}(?:\.\d{3})+$/.test(intPart) || !/^\d+$/.test(decPart)) {
        return undefined;
      }
      normalized = `${intPart.replace(/\./g, '')}.${decPart}`;
    } else {
      const intPart = s.slice(0, lastDot);
      const decPart = s.slice(lastDot + 1);
      if (!/^\d{1,3}(?:,\d{3})+$/.test(intPart) || !/^\d+$/.test(decPart)) {
        return undefined;
      }
      normalized = `${intPart.replace(/,/g, '')}.${decPart}`;
    }
  } else if (lastComma !== -1) {
    const parts = s.split(',');
    if (parts.length === 2 && parts[1].length <= 2) {
      normalized = `${parts[0]}.${parts[1]}`;
    } else if (parts[0] !== '0' && /^\d{1,3}(?:,\d{3})+$/.test(s)) {
      normalized = s.replace(/,/g, '');
    } else if (parts.length === 2) {
      normalized = `${parts[0]}.${parts[1]}`;
    } else {
      return undefined;
    }
  } else if (lastDot !== -1) {
    const parts = s.split('.');
    if (parts[0] !== '0' && /^\d{1,3}(?:\.\d{3})+$/.test(s)) {
      normalized = s.replace(/\./g, '');
    } else if (parts.length === 2) {
      normalized = s;
    } else {
      return undefined;
    }
  }

  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0 || num > MAX_MONETARY_VALUE) return undefined;
  return roundMoney(num);
}

function parseActiveValue(raw) {
  const normalized = normKey(raw ?? '');
  if (!normalized) return undefined;
  if (['true', '1', 'si', 'yes', 'activo', 'activa'].includes(normalized)) return true;
  if (['false', '0', 'no', 'pausado', 'pausada', 'inactivo', 'inactiva'].includes(normalized)) {
    return false;
  }
  return undefined;
}

/**
 * Parser CSV RFC-4180 que soporta comillas, comas dentro de celdas (ej. ?tr=w-400,q-80)
 * y saltos de línea CRLF/LF. No abre modo comillas ante medidas en pulgadas (ej. 1/2").
 */
export function parseCsvRows(csvText) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"' && field.length === 0) {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

/**
 * Transforma un CSV exportado de Google Sheets (InventarioMP) en documentos
 * listos para /products y opcionalmente /productCosts.
 * - Precios de venta públicos omiten 0 (se tratan como "Consultar").
 * - Costos privados permiten >= 0.
 * - Solo marca hasExplicitActive=true cuando existe columna active/estado con valor reconocido.
 */
export function parseCatalogCsv(csvText) {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length < 2) {
    return { valid: [], skipped: [] };
  }

  const headers = rawRows[0].map((h) => normKey(h));
  const valid = [];
  const skipped = [];

  for (let i = 1; i < rawRows.length; i++) {
    const cells = rawRows[i];
    const rowNumber = i + 1;
    const obj = {};
    headers.forEach((h, idx) => {
      if (h) obj[h] = (cells[idx] ?? '').trim();
    });

    const name = cleanSpaces(obj.name || '');
    if (!name) {
      skipped.push({ rowNumber, reason: 'Sin nombre de producto' });
      continue;
    }

    const catRaw = cleanSpaces(obj.cat || 'auto').toLowerCase();
    const cat = catRaw || 'auto';
    const subcat = cleanSpaces(obj.subcat || 'Otros') || 'Otros';
    const codigo = cleanSpaces(obj.codigo || '');
    const desc = cleanSpaces(obj.desc || '');
    const img = sanitizeImageUrl(obj.img);

    const rawId = cleanSpaces(obj.id || '');
    const isStrictInt = /^\d+$/.test(rawId);
    const parsedLegacyId = isStrictInt ? Number(rawId) : Number.NaN;
    const hasLegacyId =
      isStrictInt &&
      Number.isSafeInteger(parsedLegacyId) &&
      parsedLegacyId > 0 &&
      parsedLegacyId <= MAX_MONETARY_VALUE;

    const docId = hasLegacyId
      ? `legacy-${parsedLegacyId}`
      : `item-${hashKey(codigo ? normKey(codigo) : `${cat}|${normKey(name)}`)}`;

    const prices = {};
    const genuino = parsePriceNumber(obj.genuino);
    const japones = parsePriceNumber(obj.japones);
    const alternativo = parsePriceNumber(obj.alternativo);
    if (genuino !== undefined && genuino > 0) prices.genuino = genuino;
    if (japones !== undefined && japones > 0) prices.japones = japones;
    if (alternativo !== undefined && alternativo > 0) prices.alternativo = alternativo;

    const costs = {};
    const costGenuino = parsePriceNumber(obj.cost_genuino);
    const costJapones = parsePriceNumber(obj.cost_japones);
    const costAlternativo = parsePriceNumber(obj.cost_alternativo);
    if (costGenuino !== undefined) costs.genuino = costGenuino;
    if (costJapones !== undefined) costs.japones = costJapones;
    if (costAlternativo !== undefined) costs.alternativo = costAlternativo;

    const notes = cleanSpaces(obj.cost_notes || obj.notas || '');
    const hasCosts = Object.keys(costs).length > 0 || notes.length > 0;

    const explicitActive = parseActiveValue(obj.active || obj.estado);
    const hasExplicitActive = explicitActive !== undefined;

    valid.push({
      rowNumber,
      docId,
      product: {
        ...(hasLegacyId ? { legacyId: parsedLegacyId } : {}),
        name: sliceCodePoints(name, 160),
        codigo: sliceCodePoints(codigo, 80),
        cat: sliceCodePoints(cat, 60),
        subcat: sliceCodePoints(subcat, 80),
        prices,
        img: sliceCodePoints(img, 2048),
        desc: sliceCodePoints(desc, 1000),
        active: explicitActive ?? true,
      },
      cost: {
        costs,
        notes: sliceCodePoints(notes, 1000),
      },
      hasCosts,
      hasExplicitActive,
    });
  }

  return { valid, skipped };
}
