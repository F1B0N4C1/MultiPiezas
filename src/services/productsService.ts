import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { CATALOG_CACHE_KEY } from '../config/constants';
import { db } from '../lib/firebase';
import {
  FirestoreUserError,
  handleFirestoreError,
  mapFirestoreErrorToUserMessage,
  OperationType,
} from '../lib/firestoreErrors';
import type {
  ParsedImportRow,
  Product,
  ProductCost,
  ProductCostInput,
  ProductInput,
  TierNumberMap,
} from '../types/product';
import { sliceCodePoints } from '../utils/csvCore.mjs';
import { cleanSpaces } from '../utils/format';
import { sanitizeImageUrl } from '../utils/imagekit';
import { cleanTierMap } from '../utils/pricing';

const PRODUCTS_COL = 'products';
const COSTS_COL = 'productCosts';

export function invalidateCatalogCache(): void {
  try {
    localStorage.removeItem(CATALOG_CACHE_KEY);
  } catch {
    // Ignora errores de acceso a localStorage en modo privado.
  }
}

function ensureDb() {
  if (!db) {
    throw new FirestoreUserError('La conexión con la base de datos no está configurada todavía.');
  }
  return db;
}

function normalizeProductPayload(input: ProductInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    name: sliceCodePoints(cleanSpaces(input.name), 160),
    codigo: sliceCodePoints(cleanSpaces(input.codigo), 80),
    cat: sliceCodePoints(cleanSpaces(input.cat).toLowerCase() || 'auto', 60),
    subcat: sliceCodePoints(cleanSpaces(input.subcat) || 'Otros', 80),
    prices: cleanTierMap(input.prices, false),
    img: sliceCodePoints(sanitizeImageUrl(input.img), 2048),
    desc: sliceCodePoints(cleanSpaces(input.desc), 1000),
    active: Boolean(input.active),
  };
  if (
    typeof input.legacyId === 'number' &&
    Number.isSafeInteger(input.legacyId) &&
    input.legacyId >= 0 &&
    input.legacyId <= 10_000_000
  ) {
    payload.legacyId = input.legacyId;
  }
  return payload;
}

function normalizeCostPayload(
  productId: string,
  input: ProductCostInput
): { productId: string; costs: TierNumberMap; notes: string } {
  return {
    productId,
    costs: cleanTierMap(input.costs, true),
    notes: sliceCodePoints(cleanSpaces(input.notes), 1000),
  };
}

function mapDocToProduct(id: string, data: Record<string, unknown>): Product {
  return {
    id,
    legacyId: typeof data.legacyId === 'number' ? data.legacyId : undefined,
    name: typeof data.name === 'string' ? data.name : 'Sin nombre',
    codigo: typeof data.codigo === 'string' ? data.codigo : '',
    cat: typeof data.cat === 'string' ? data.cat : 'auto',
    subcat: typeof data.subcat === 'string' ? data.subcat : 'Otros',
    prices: cleanTierMap(data.prices as Product['prices'], false),
    img: sanitizeImageUrl(typeof data.img === 'string' ? data.img : ''),
    desc: typeof data.desc === 'string' ? data.desc : '',
    active: data.active === true,
  };
}

/**
 * Lee productos públicos activos. Incluye where('active', '==', true)
 * para alinearse estrictamente con firestore.rules.
 */
export async function fetchActiveProducts(): Promise<Product[]> {
  const firestore = ensureDb();
  try {
    const q = query(collection(firestore, PRODUCTS_COL), where('active', '==', true));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapDocToProduct(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, PRODUCTS_COL);
  }
}

/**
 * Lee TODOS los productos (activos e inactivos). Solo llamar tras verificar isAdmin.
 */
export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const firestore = ensureDb();
  try {
    const snap = await getDocs(collection(firestore, PRODUCTS_COL));
    return snap.docs.map((d) => mapDocToProduct(d.id, d.data() as Record<string, unknown>));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, PRODUCTS_COL);
  }
}

/**
 * Lee costos privados por calidad. Solo llamar tras verificar isAdmin.
 */
export async function fetchAllProductCostsAdmin(): Promise<Map<string, ProductCost>> {
  const firestore = ensureDb();
  try {
    const snap = await getDocs(collection(firestore, COSTS_COL));
    const map = new Map<string, ProductCost>();
    for (const d of snap.docs) {
      const data = d.data() as Record<string, unknown>;
      map.set(d.id, {
        costs: cleanTierMap(data.costs as ProductCost['costs']),
        notes: typeof data.notes === 'string' ? data.notes : '',
      });
    }
    return map;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, COSTS_COL);
  }
}

/**
 * Crea o actualiza atómicamente un producto y su documento privado de costos.
 */
export async function saveProductWithCost(
  existingId: string | null,
  productInput: ProductInput,
  costInput: ProductCostInput,
  existingCostExists = false
): Promise<string> {
  const firestore = ensureDb();
  const productRef = existingId
    ? doc(firestore, PRODUCTS_COL, existingId)
    : doc(collection(firestore, PRODUCTS_COL));
  const productId = productRef.id;
  const costRef = doc(firestore, COSTS_COL, productId);

  try {
    const batch = writeBatch(firestore);
    const prodPayload = normalizeProductPayload(productInput);
    const costPayload = normalizeCostPayload(productId, costInput);

    if (existingId) {
      batch.update(productRef, { ...prodPayload, updatedAt: serverTimestamp() });
      if (existingCostExists) {
        batch.update(costRef, {
          costs: costPayload.costs,
          notes: costPayload.notes,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(costRef, {
          ...costPayload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      batch.set(productRef, {
        ...prodPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(costRef, {
        ...costPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    invalidateCatalogCache();
    return productId;
  } catch (err) {
    handleFirestoreError(
      err,
      existingId ? OperationType.UPDATE : OperationType.CREATE,
      `${PRODUCTS_COL}/${productId}`
    );
  }
}

export async function toggleProductActive(id: string, active: boolean): Promise<void> {
  const firestore = ensureDb();
  const path = `${PRODUCTS_COL}/${id}`;
  try {
    await updateDoc(doc(firestore, PRODUCTS_COL, id), {
      active,
      updatedAt: serverTimestamp(),
    });
    invalidateCatalogCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function deleteProductWithCost(id: string): Promise<void> {
  const firestore = ensureDb();
  const path = `${PRODUCTS_COL}/${id}`;
  try {
    const batch = writeBatch(firestore);
    batch.delete(doc(firestore, PRODUCTS_COL, id));
    batch.delete(doc(firestore, COSTS_COL, id));
    await batch.commit();
    invalidateCatalogCache();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

/**
 * Importación en lotes (<= 15 items por writeBatch para respetar el límite de
 * 20 llamadas existsAfter() de Firestore). Deduplica por docId y fusiona costos/notas
 * existentes para no sobrescribir datos privados cuando el CSV trae columnas parciales.
 */
export async function batchImportProducts(
  rows: ParsedImportRow[],
  onChunkCommitted?: (importedSoFar: number) => void
): Promise<number> {
  const firestore = ensureDb();
  const chunkSize = 15;
  let imported = 0;

  // Deduplica por docId conservando la última aparición para evitar colisiones de createdAt entre lotes.
  const dedupedById = new Map<string, ParsedImportRow>();
  for (const row of rows) {
    dedupedById.set(row.docId, row);
  }
  const uniqueRows = [...dedupedById.values()];

  try {
    const [existingProductsSnap, existingCostsSnap] = await Promise.all([
      getDocs(collection(firestore, PRODUCTS_COL)),
      getDocs(collection(firestore, COSTS_COL)),
    ]);
    const existingProductsActive = new Map<string, boolean>();
    for (const d of existingProductsSnap.docs) {
      existingProductsActive.set(d.id, d.data()?.active === true);
    }
    const existingCosts = new Map<string, ProductCost>();
    for (const d of existingCostsSnap.docs) {
      const data = d.data() as Record<string, unknown>;
      existingCosts.set(d.id, {
        costs: cleanTierMap(data.costs as ProductCost['costs']),
        notes: typeof data.notes === 'string' ? data.notes : '',
      });
    }

    for (let i = 0; i < uniqueRows.length; i += chunkSize) {
      const chunk = uniqueRows.slice(i, i + chunkSize);
      const batch = writeBatch(firestore);

      for (const row of chunk) {
        const prodRef = doc(firestore, PRODUCTS_COL, row.docId);
        const prodPayload = normalizeProductPayload(row.product);

        if (existingProductsActive.has(row.docId)) {
          const preservedActive = row.hasExplicitActive
            ? Boolean(row.product.active)
            : (existingProductsActive.get(row.docId) ?? true);
          batch.update(prodRef, {
            ...prodPayload,
            active: preservedActive,
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.set(prodRef, {
            ...prodPayload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        if (row.hasCosts) {
          const costRef = doc(firestore, COSTS_COL, row.docId);
          const costPayload = normalizeCostPayload(row.docId, row.cost);
          const prevCost = existingCosts.get(row.docId);
          if (prevCost) {
            batch.update(costRef, {
              costs: { ...prevCost.costs, ...costPayload.costs },
              notes: costPayload.notes || prevCost.notes,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(costRef, {
              ...costPayload,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        }
      }

      await batch.commit();
      imported += chunk.length;
      onChunkCommitted?.(imported);
    }
    invalidateCatalogCache();
    return imported;
  } catch (err) {
    if (imported > 0) {
      invalidateCatalogCache();
      console.error('Firestore Error:', {
        code: 'partial-write',
        operationType: OperationType.WRITE,
        path: PRODUCTS_COL,
        imported,
        total: uniqueRows.length,
      });
      throw new FirestoreUserError(
        `Se guardaron ${imported} de ${uniqueRows.length} repuestos antes del error: ${mapFirestoreErrorToUserMessage(err, OperationType.WRITE)}`
      );
    }
    handleFirestoreError(err, OperationType.WRITE, PRODUCTS_COL);
  }
}
