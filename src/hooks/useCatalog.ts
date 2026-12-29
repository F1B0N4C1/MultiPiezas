import { useCallback, useEffect, useState } from 'react';
import {
  CATALOG_CACHE_KEY,
  CATALOG_CACHE_TTL_MS,
  CATALOG_SCHEMA_VERSION,
} from '../config/constants';
import { isFirebaseConfigured } from '../lib/firebase';
import { fetchActiveProducts } from '../services/productsService';
import type { Product } from '../types/product';

interface CatalogCachePayload {
  schemaVersion: number;
  fetchedAt: number;
  products: Product[];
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
      parsed.products.length === 0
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
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [isStale, setIsStale] = useState<boolean>(false);

  const loadFromRemote = useCallback(async (hasFallback: boolean) => {
    if (!isFirebaseConfigured) {
      if (!hasFallback) {
        setError('El catálogo aún no está conectado. Escribinos por WhatsApp para cotizar al instante.');
      } else {
        setIsStale(true);
      }
      setLoading(false);
      return;
    }

    try {
      const fresh = await fetchActiveProducts();
      setProducts(fresh);
      setError(null);
      setIsStale(false);
      if (fresh.length > 0) {
        writeCatalogCache(fresh);
      } else {
        try {
          localStorage.removeItem(CATALOG_CACHE_KEY);
        } catch {
          // noop
        }
      }
    } catch {
      if (hasFallback) {
        setIsStale(true);
      } else {
        setError('No pudimos cargar el catálogo en este momento. Verificá tu conexión o escribinos por WhatsApp.');
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = readCatalogCache();
    if (cached.status !== 'none') {
      setProducts(cached.products);
      setLoading(false);
    }
    if (cached.status !== 'fresh') {
      void loadFromRemote(cached.status === 'stale');
    }
  }, [loadFromRemote]);

  const retry = useCallback(() => {
    setLoading(products.length === 0);
    setError(null);
    void loadFromRemote(products.length > 0);
  }, [loadFromRemote, products.length]);

  return { products, loading, error, isStale, retry };
}
