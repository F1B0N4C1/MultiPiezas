const MAX_MONETARY_VALUE = 10_000_000;

export function cleanSpaces(str) {
  return (str || '').replace(/\s+/g, ' ').trim();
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

export function parsePriceNumber(raw) {
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0 || raw > MAX_MONETARY_VALUE) return undefined;
    return Math.round(raw * 100) / 100;
  }

  const trimmed = (raw ?? '').toString().trim();
  if (!trimmed) return undefined;

  const cleaned = trimmed.replace(/[^\d.,-]/g, '');
  if (!cleaned || cleaned.includes('-')) return undefined;

  const lastDot = cleaned.lastIndexOf('.');
  const lastComma = cleaned.lastIndexOf(',');
  let normalized = cleaned;

  if (lastDot !== -1 && lastComma !== -1) {
    if (lastComma > lastDot) {
      normalized = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastComma !== -1) {
    const parts = cleaned.split(',');
    const decimalPart = parts[parts.length - 1];
    if (parts.length === 2 && decimalPart.length <= 2) {
      normalized = cleaned.replace(',', '.');
    } else {
      normalized = cleaned.replace(/,/g, '');
    }
  } else if (lastDot !== -1) {
    const parts = cleaned.split('.');
    const decimalPart = parts[parts.length - 1];
    if (parts.length > 2 || decimalPart.length === 3) {
      normalized = cleaned.replace(/\./g, '');
    }
  }

  const num = Number(normalized);
  if (!Number.isFinite(num) || num < 0 || num > MAX_MONETARY_VALUE) return undefined;
  return Math.round(num * 100) / 100;
}

export function parseActiveValue(raw) {
  const normalized = cleanSpaces(raw ?? '').toLowerCase();
  if (!normalized) return undefined;
  if (['true', '1', 'si', 'sí', 'yes', 'activo', 'activa'].includes(normalized)) return true;
  if (['false', '0', 'no', 'pausado', 'pausada', 'inactivo', 'inactiva'].includes(normalized)) {
    return false;
  }
  return undefined;
}

/**
 * Parser CSV RFC-4180 que soporta comillas, comas dentro de celdas (ej. ?tr=w-400,q-80)
 * y saltos de línea CRLF/LF.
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

    if (ch === '"') {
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

  const headers = rawRows[0].map((h) => cleanSpaces(h).toLowerCase());
  const valid = [];
  const skipped = [];
  const seenIds = new Set();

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

    const parsedLegacyId = parseInt(obj.id || '', 10);
    const hasLegacyId = Number.isInteger(parsedLegacyId) && parsedLegacyId > 0;

    let docId = hasLegacyId ? `legacy-${parsedLegacyId}` : `row-${rowNumber}`;
    if (seenIds.has(docId)) {
      docId = `${docId}-dup-${rowNumber}`;
    }
    seenIds.add(docId);

    const catRaw = cleanSpaces(obj.cat || 'auto').toLowerCase();
    const cat = catRaw || 'auto';
    const subcat = cleanSpaces(obj.subcat || 'Otros') || 'Otros';
    const codigo = cleanSpaces(obj.codigo || '');
    const desc = cleanSpaces(obj.desc || '');
    const img = sanitizeImageUrl(obj.img);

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

    const explicitActive = parseActiveValue(obj.active ?? obj.estado);
    const hasExplicitActive = explicitActive !== undefined;

    valid.push({
      rowNumber,
      docId,
      product: {
        ...(hasLegacyId ? { legacyId: parsedLegacyId } : {}),
        name: name.slice(0, 160),
        codigo: codigo.slice(0, 80),
        cat: cat.slice(0, 60),
        subcat: subcat.slice(0, 80),
        prices,
        img: img.slice(0, 2048),
        desc: desc.slice(0, 1000),
        active: explicitActive ?? true,
      },
      cost: {
        costs,
        notes: notes.slice(0, 1000),
      },
      hasCosts,
      hasExplicitActive,
    });
  }

  return { valid, skipped };
}
