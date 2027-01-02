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
import { parseCatalogCsv } from '../src/utils/csvCore.mjs';

const DEFAULT_CSV_PATH = '/tmp/multipiezas_sheet.csv';
const CONFIG_PATH = resolve(process.cwd(), 'firebase-applet-config.json');

function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === 'boolean') return { booleanValue: val };
  if (typeof val === 'string') return { stringValue: val };
  if (typeof val === 'number') {
    return Number.isSafeInteger(val) ? { integerValue: String(val) } : { doubleValue: val };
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

  // Deduplica por docId conservando la última aparición (paridad con productsService.ts).
  const dedupedById = new Map();
  for (const row of summary.valid) {
    dedupedById.set(row.docId, row);
  }
  const uniqueRows = [...dedupedById.values()];

  const nowIso = new Date().toISOString();
  const chunkSize = 200;
  let imported = 0;

  for (let i = 0; i < uniqueRows.length; i += chunkSize) {
    const chunk = uniqueRows.slice(i, i + chunkSize);
    const writes = [];

    for (const row of chunk) {
      const prodDocName = `${docPrefix}/products/${row.docId}`;
      const prodExists = existingProducts.has(row.docId);
      const prodPayload = { ...row.product };
      if (prodExists && !row.hasExplicitActive) {
        delete prodPayload.active;
      }
      const prodFields = toFirestoreFields(prodPayload);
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
          fieldPaths: [...Object.keys(prodPayload), 'updatedAt'],
        };
      }
      writes.push(prodWrite);

      if (row.hasCosts) {
        const costDocName = `${docPrefix}/productCosts/${row.docId}`;
        const costExists = existingCosts.has(row.docId);

        if (costExists) {
          const partialCost = {};
          const fieldPaths = ['updatedAt'];
          const costKeys = Object.keys(row.cost.costs);
          if (costKeys.length > 0) {
            partialCost.costs = row.cost.costs;
            for (const tierKey of costKeys) {
              fieldPaths.push(`costs.${tierKey}`);
            }
          }
          if (row.cost.notes.length > 0) {
            partialCost.notes = row.cost.notes;
            fieldPaths.push('notes');
          }
          const costFields = toFirestoreFields(partialCost);
          costFields.updatedAt = { timestampValue: nowIso };
          writes.push({
            update: {
              name: costDocName,
              fields: costFields,
            },
            updateMask: { fieldPaths },
          });
        } else {
          const costFields = toFirestoreFields({
            productId: row.docId,
            costs: row.cost.costs,
            notes: row.cost.notes,
          });
          costFields.createdAt = { timestampValue: nowIso };
          costFields.updatedAt = { timestampValue: nowIso };
          writes.push({
            update: {
              name: costDocName,
              fields: costFields,
            },
          });
        }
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
    console.log(`  Lote confirmado: ${imported}/${uniqueRows.length} repuestos.`);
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
