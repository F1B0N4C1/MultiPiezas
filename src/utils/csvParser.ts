import type { CsvImportSummary, ParsedImportRow, TierNumberMap } from '../types/product';
import { cleanSpaces, parsePriceNumber } from './format';
import { sanitizeImageUrl } from './imagekit';

/**
 * Parser CSV RFC-4180 que soporta comillas, comas dentro de celdas (ej. ?tr=w-400,q-80)
 * y saltos de línea CRLF/LF.
 */
export function parseCsvRows(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const text = csvText.replace(/^\uFEFF/, ''); // strip BOM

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
 */
export function parseCatalogCsv(csvText: string): CsvImportSummary {
  const rawRows = parseCsvRows(csvText);
  if (rawRows.length < 2) {
    return { valid: [], skipped: [] };
  }

  const headers = rawRows[0].map((h) => cleanSpaces(h).toLowerCase());
  const valid: ParsedImportRow[] = [];
  const skipped: { rowNumber: number; reason: string }[] = [];
  const seenIds = new Set<string>();

  for (let i = 1; i < rawRows.length; i++) {
    const cells = rawRows[i];
    const rowNumber = i + 1;
    const obj: Record<string, string> = {};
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

    const prices: TierNumberMap = {};
    const genuino = parsePriceNumber(obj.genuino);
    const japones = parsePriceNumber(obj.japones);
    const alternativo = parsePriceNumber(obj.alternativo);
    if (genuino !== undefined) prices.genuino = genuino;
    if (japones !== undefined) prices.japones = japones;
    if (alternativo !== undefined) prices.alternativo = alternativo;

    const costs: TierNumberMap = {};
    const costGenuino = parsePriceNumber(obj.cost_genuino);
    const costJapones = parsePriceNumber(obj.cost_japones);
    const costAlternativo = parsePriceNumber(obj.cost_alternativo);
    if (costGenuino !== undefined) costs.genuino = costGenuino;
    if (costJapones !== undefined) costs.japones = costJapones;
    if (costAlternativo !== undefined) costs.alternativo = costAlternativo;

    const notes = cleanSpaces(obj.cost_notes || obj.notas || '');
    const hasCosts = Object.keys(costs).length > 0 || notes.length > 0;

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
        active: true,
      },
      cost: {
        costs,
        notes: notes.slice(0, 1000),
      },
      hasCosts,
    });
  }

  return { valid, skipped };
}
