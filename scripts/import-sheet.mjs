#!/usr/bin/env node
/**
 * Importador CLI de InventarioMP CSV -> Firestore (/products y /productCosts).
 *
 * Uso:
 *   node scripts/import-sheet.mjs [csvPath] [--dry-run]
 *
 * Por defecto csvPath = /tmp/multipiezas_sheet.csv
 */

import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DEFAULT_CSV_PATH = '/tmp/multipiezas_sheet.csv';
const CONFIG_PATH = resolve(process.cwd(), 'firebase-applet-config.json');
const MAX_MONETARY_VALUE = 10_000_000;

function cleanSpaces(str) {
  return (str || '').replace(/\s+/g, ' ').trim();
}

function sanitizeImageUrl(raw) {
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

function parsePriceNumber(raw) {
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

/**
 * Parser CSV RFC-4180 (soporta comillas, comas en celdas y CRLF/LF).
 */
function parseCsvRows(csvText) {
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

function parseCatalogCsv(csvText) {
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
    if (genuino !== undefined) prices.genuino = genuino;
    if (japones !== undefined) prices.japones = japones;
    if (alternativo !== undefined) prices.alternativo = alternativo;

    const costs = {};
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

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'number') {
    return Number.isInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
  }
  if (typeof val === 'object') {
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        fields[k] = toFirestoreValue(v);
      }
    }
    return { mapValue: { fields } };
  }
  throw new Error(`Tipo de campo no soportado: ${typeof val}`);
}

function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = toFirestoreValue(v);
    }
  }
  return fields;
}

function printDryRunSummary(csvPath, summary) {
  const { valid, skipped } = summary;
  const byCategory = new Map();
  let withPrices = 0;
  let withoutPrices = 0;
  let withImages = 0;
  let withCosts = 0;

  for (const row of valid) {
    const { cat, subcat, prices, img } = row.product;
    if (!byCategory.has(cat)) byCategory.set(cat, new Map());
    const subMap = byCategory.get(cat);
    subMap.set(subcat, (subMap.get(subcat) ?? 0) + 1);

    if (Object.keys(prices).length > 0) withPrices++;
    else withoutPrices++;

    if (img) withImages++;
    if (row.hasCosts) withCosts++;
  }

  console.log(`\n=== MultiPiezas CSV Dry Run (${csvPath}) ===`);
  console.log(`Productos válidos:       ${valid.length}`);
  console.log(`Filas omitidas:          ${skipped.length}`);
  console.log(`Con precios:             ${withPrices}`);
  console.log(`Sin precios (consultar): ${withoutPrices}`);
  console.log(`Con imagen válida:       ${withImages}`);
  console.log(`Con costos privados:     ${withCosts}`);

  if (skipped.length > 0) {
    console.log('\n--- Filas omitidas ---');
    for (const item of skipped) {
      console.log(`  Fila ${item.rowNumber}: ${item.reason}`);
    }
  }

  console.log('\n--- Desglose por categoría y subcategoría ---');
  for (const [cat, subMap] of Array.from(byCategory.entries()).sort(([a], [b]) => a.localeCompare(b, 'es'))) {
    const catTotal = Array.from(subMap.values()).reduce((sum, n) => sum + n, 0);
    console.log(`  ${cat} (${catTotal}):`);
    for (const [sub, count] of Array.from(subMap.entries()).sort(([a], [b]) => a.localeCompare(b, 'es'))) {
      console.log(`    - ${sub}: ${count}`);
    }
  }

  console.log('\n--- Ejemplos normalizados (primeros 2 documentos) ---');
  const samples = valid.slice(0, 2).map((row) => ({
    docId: row.docId,
    product: row.product,
    ...(row.hasCosts ? { cost: { productId: row.docId, ...row.cost } } : {}),
  }));
  console.log(JSON.stringify(samples, null, 2));
}

async function listExistingIds(baseUrl, headers, collectionName) {
  const ids = new Set();
  let pageToken = '';

  do {
    const url = new URL(`${baseUrl}/${collectionName}`);
    url.searchParams.set('pageSize', '300');
    url.searchParams.set('mask.fieldPaths', 'name');
    if (pageToken) url.searchParams.set('pageToken', pageToken);

    const res = await fetch(url, { headers });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Error listando ${collectionName} (HTTP ${res.status}): ${body}`);
    }
    const json = await res.json();
    for (const doc of json.documents ?? []) {
      const parts = (doc.name || '').split('/');
      const id = parts[parts.length - 1];
      if (id) ids.add(id);
    }
    pageToken = json.nextPageToken || '';
  } while (pageToken);

  return ids;
}

async function commitToFirestore(config, summary) {
  let GoogleAuth;
  try {
    ({ GoogleAuth } = await import('google-auth-library'));
  } catch {
    console.error('\nNo se encontró el paquete "google-auth-library" en este entorno.');
    console.error('Opciones para importar los datos:');
    console.error('  1. Recomendado: Iniciá sesión en /admin y usá el botón "Importar CSV".');
    console.error('  2. CLI con ADC: instalá "google-auth-library" (npm i -D google-auth-library),');
    console.error('     configurá Application Default Credentials y volvé a ejecutar este script.');
    process.exitCode = 1;
    return;
  }

  let authClient;
  try {
    const auth = new GoogleAuth({
      scopes: ['https://www.googleapis.com/auth/datastore'],
    });
    authClient = await auth.getClient();
  } catch (err) {
    console.error('\nNo se pudieron obtener credenciales ADC de Google Cloud.');
    console.error(err instanceof Error ? err.message : String(err));
    console.error('Alternativa simple: importá el CSV directamente desde la pantalla /admin.');
    process.exitCode = 1;
    return;
  }

  const tokenRes = await authClient.getAccessToken();
  const accessToken = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token;
  if (!accessToken) {
    console.error('No se pudo obtener un token de acceso válido desde ADC.');
    process.exitCode = 1;
    return;
  }

  const projectId = config.projectId;
  const databaseId = config.firestoreDatabaseId || '(default)';
  const docPrefix = `projects/${projectId}/databases/${databaseId}/documents`;
  const baseUrl = `https://firestore.googleapis.com/v1/${docPrefix}`;
  const commitUrl = `${baseUrl}:commit`;
  const headers = {
    Authorization: `Bearer ${accessToken}`,
    'Content-Type': 'application/json',
    'X-Goog-User-Project': projectId,
  };

  console.log(`\nConectando a proyecto "${projectId}" (base: "${databaseId}")...`);

  const [existingProducts, existingCosts] = await Promise.all([
    listExistingIds(baseUrl, headers, 'products'),
    listExistingIds(baseUrl, headers, 'productCosts'),
  ]);

  const nowIso = new Date().toISOString();
  const chunkSize = 200;
  let imported = 0;

  for (let i = 0; i < summary.valid.length; i += chunkSize) {
    const chunk = summary.valid.slice(i, i + chunkSize);
    const writes = [];

    for (const row of chunk) {
      const prodDocName = `${docPrefix}/products/${row.docId}`;
      const prodExists = existingProducts.has(row.docId);
      const prodFields = toFirestoreFields(row.product);
      prodFields.updatedAt = { timestampValue: nowIso };
      if (!prodExists) {
        prodFields.createdAt = { timestampValue: nowIso };
      }

      const prodWrite = {
        update: {
          name: prodDocName,
          fields: prodFields,
        },
      };
      if (prodExists) {
        prodWrite.updateMask = {
          fieldPaths: [...Object.keys(row.product), 'updatedAt'],
        };
      }
      writes.push(prodWrite);

      if (row.hasCosts) {
        const costDocName = `${docPrefix}/productCosts/${row.docId}`;
        const costExists = existingCosts.has(row.docId);
        const costFields = toFirestoreFields({
          ...(costExists ? {} : { productId: row.docId }),
          costs: row.cost.costs,
          notes: row.cost.notes,
        });
        costFields.updatedAt = { timestampValue: nowIso };
        if (!costExists) {
          costFields.createdAt = { timestampValue: nowIso };
        }

        const costWrite = {
          update: {
            name: costDocName,
            fields: costFields,
          },
        };
        if (costExists) {
          costWrite.updateMask = {
            fieldPaths: ['costs', 'notes', 'updatedAt'],
          };
        }
        writes.push(costWrite);
      }
    }

    const res = await fetch(commitUrl, {
      method: 'POST',
      headers,
      body: JSON.stringify({ writes }),
    });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Error enviando lote ${Math.floor(i / chunkSize) + 1} (HTTP ${res.status}): ${body}`);
    }

    imported += chunk.length;
    console.log(`  Lote confirmado: ${imported}/${summary.valid.length} repuestos.`);
  }

  console.log(`\nImportación completada: ${imported} repuestos procesados.`);
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run');
  const positional = args.filter((a) => !a.startsWith('-'));
  const csvPath = positional[0] ? resolve(process.cwd(), positional[0]) : DEFAULT_CSV_PATH;

  if (!existsSync(csvPath)) {
    console.error(`No se encontró el archivo CSV: ${csvPath}`);
    console.error('Uso: node scripts/import-sheet.mjs [csvPath] [--dry-run]');
    process.exitCode = 1;
    return;
  }

  const csvText = readFileSync(csvPath, 'utf8');
  const summary = parseCatalogCsv(csvText);

  if (dryRun) {
    printDryRunSummary(csvPath, summary);
    return;
  }

  if (!existsSync(CONFIG_PATH)) {
    console.error(`No se encontró ${CONFIG_PATH}.`);
    console.error('Conectá primero el archivo firebase-applet-config.json (podés copiar firebase-applet-config.example.json),');
    console.error('o usá "--dry-run" para validar el CSV, o importá desde el panel /admin en el navegador.');
    process.exitCode = 1;
    return;
  }

  let config;
  try {
    config = JSON.parse(readFileSync(CONFIG_PATH, 'utf8'));
  } catch {
    console.error(`No se pudo parsear ${CONFIG_PATH} como JSON válido.`);
    process.exitCode = 1;
    return;
  }

  if (!config?.projectId) {
    console.error(`El archivo ${CONFIG_PATH} no contiene un "projectId" válido.`);
    process.exitCode = 1;
    return;
  }

  if (summary.valid.length === 0) {
    console.log('No hay productos válidos para importar.');
    return;
  }

  printDryRunSummary(csvPath, summary);
  await commitToFirestore(config, summary);
}

main().catch((err) => {
  console.error('Error inesperado:', err instanceof Error ? err.message : String(err));
  process.exitCode = 1;
});
