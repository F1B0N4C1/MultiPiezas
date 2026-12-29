import { useCallback, useEffect, useState } from 'react';
import { CART_STORAGE_KEY } from '../config/constants';
import type { PersistedCart, PriceTierKey, Product } from '../types/product';

function readPersistedCart(): PersistedCart {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return { selected: [], selectedTier: {} };
    const parsed = JSON.parse(raw) as Partial<PersistedCart>;
    const selected = Array.isArray(parsed.selected)
      ? parsed.selected.filter((id): id is string => typeof id === 'string')
      : [];
    const selectedTier: Record<string, PriceTierKey> = {};
    if (parsed.selectedTier && typeof parsed.selectedTier === 'object') {
      for (const [k, v] of Object.entries(parsed.selectedTier)) {
        if (v === 'genuino' || v === 'japones' || v === 'alternativo') {
          selectedTier[k] = v;
        }
      }
    }
    return { selected, selectedTier };
  } catch {
    return { selected: [], selectedTier: {} };
  }
}

function writePersistedCart(cart: PersistedCart): void {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Ignora errores de cuota en modo privado.
  }
}

/**
 * Estado del carrito completamente separado del caché del catálogo:
 * tocar el carrito o elegir una calidad NUNCA reinicia el TTL de los productos.
 */
export function useCart(products: Product[]) {
  const [cart, setCart] = useState<PersistedCart>(() => readPersistedCart());

  useEffect(() => {
    writePersistedCart(cart);
  }, [cart]);

  // Limpia IDs y calidades huérfanas cuando el catálogo se actualiza.
  useEffect(() => {
    if (products.length === 0) return;
    const byId = new Map(products.map((p) => [p.id, p]));

    setCart((prev) => {
      const nextSelected = prev.selected.filter((id) => byId.has(id));
      const nextTiers: Record<string, PriceTierKey> = {};
      let changed = nextSelected.length !== prev.selected.length;

      for (const [id, tierKey] of Object.entries(prev.selectedTier)) {
        const prod = byId.get(id);
        if (prod && typeof prod.prices[tierKey] === 'number') {
          nextTiers[id] = tierKey;
        } else {
          changed = true;
        }
      }

      if (!changed) return prev;
      return { selected: nextSelected, selectedTier: nextTiers };
    });
  }, [products]);

  const toggleProduct = useCallback((id: string) => {
    setCart((prev) => {
      const exists = prev.selected.includes(id);
      const selected = exists ? prev.selected.filter((item) => item !== id) : [...prev.selected, id];
      return { ...prev, selected };
    });
  }, []);

  const selectTier = useCallback((id: string, tier: PriceTierKey) => {
    setCart((prev) => ({
      ...prev,
      selectedTier: { ...prev.selectedTier, [id]: tier },
    }));
  }, []);

  const clearCart = useCallback(() => {
    setCart((prev) => ({ ...prev, selected: [] }));
  }, []);

  return {
    selectedIds: cart.selected,
    selectedTier: cart.selectedTier,
    toggleProduct,
    selectTier,
    clearCart,
  };
}
