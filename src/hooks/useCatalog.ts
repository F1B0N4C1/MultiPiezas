import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CATALOG_CACHE_KEY,
  CATALOG_CACHE_TTL_MS,
  CATALOG_SCHEMA_VERSION,
} from '../config/constants';
import { isFirebaseConfigured } from '../lib/firebase';
import { fetchActiveProducts, invalidateCatalogCache } from '../services/productsService';
import type { Product } from '../types/product';

interface CatalogCachePayload {
  schemaVersion: number;
  fetchedAt: number;
  products: Product[];
}

function isValidCachedProduct(item: unknown): item is Product {
  if (typeof item !== 'object' || item === null) return false;
  const candidate = item as Record<string, unknown>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.name === 'string' &&
    typeof candidate.cat === 'string' &&
    typeof candidate.subcat === 'string'
  );
}

function readCatalogCache(): { status: 'fresh' | 'stale' | 'none'; products: Product[] } {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return { status: 'none', products: [] };
    const parsed = JSON.parse(raw) as Partial<CatalogCachePayload>;
    if (
      parsed.schemaVersion !== CATALOG_SCHEMA_VERSION ||
      !Array.isArray(parsed.products) ||
      typeof parsed.fetchedAt !== 'number' ||
      parsed.products.length === 0 ||
      !parsed.products.every(isValidCachedProduct)
    ) {
      return { status: 'none', products: [] };
    }
    const isFresh = Date.now() - parsed.fetchedAt < CATALOG_CACHE_TTL_MS;
    return { status: isFresh ? 'fresh' : 'stale', products: parsed.products };
  } catch {
    return { status: 'none', products: [] };
  }
}

function writeCatalogCache(products: Product[]): void {
  try {
    const payload: CatalogCachePayload = {
      schemaVersion: CATALOG_SCHEMA_VERSION,
      fetchedAt: Date.now(),
      products,
    };
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // Ignora errores de cuota.
  }
}

export function useCatalog() {
  const [initialCache] = useState(() => readCatalogCache());
  const [products, setProducts] = useState<Product[]>(initialCache.products);
  const [loading, setLoading] = useState<boolean>(initialCache.status === 'none');
  const [retrying, setRetrying] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isStale, setIsStale] = useState<boolean>(false);

  const requestIdRef = useRef(0);
  const mountedRef = useRef(true);
  const retryingRef = useRef(false);

  const loadFromRemote = useCallback(async (hasFallback: boolean) => {
    const reqId = ++requestIdRef.current;

    if (!isFirebaseConfigured) {
      if (reqId !== requestIdRef.current || !mountedRef.current) return;
      if (!hasFallback) {
        setError('El catálogo aún no está conectado. Escribinos por WhatsApp para cotizar al instante.');
      } else {
        setIsStale(true);
      }
      setLoading(false);
      retryingRef.current = false;
      setRetrying(false);
      return;
    }

    try {
      const fresh = await fetchActiveProducts();
      if (reqId !== requestIdRef.current || !mountedRef.current) return;
      setProducts(fresh);
      setError(null);
      setIsStale(false);
      if (fresh.length > 0) {
        writeCatalogCache(fresh);
      } else {
        invalidateCatalogCache();
      }
    } catch {
      if (reqId !== requestIdRef.current || !mountedRef.current) return;
      if (hasFallback) {
        setIsStale(true);
      } else {
        setError('No pudimos cargar el catálogo en este momento. Verificá tu conexión o escribinos por WhatsApp.');
      }
    } finally {
      if (reqId === requestIdRef.current && mountedRef.current) {
        setLoading(false);
        retryingRef.current = false;
        setRetrying(false);
      }
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    if (initialCache.status !== 'fresh') {
      void loadFromRemote(initialCache.status === 'stale');
    }
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, [initialCache.status, loadFromRemote]);

  const retry = useCallback(() => {
    if (retryingRef.current) return;
    retryingRef.current = true;
    setRetrying(true);
    setLoading(products.length === 0);
    setError(null);
    void loadFromRemote(products.length > 0);
  }, [loadFromRemote, products.length]);

  return {
    products,
    loading,
    retrying,
    error,
    isStale,
    catalogReady: !loading && !error,
    retry,
  };
}
