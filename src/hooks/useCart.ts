import { useCallback, useEffect, useMemo, useState } from 'react';
import { CART_STORAGE_KEY } from '../config/constants';
import type { PersistedCart, PriceTierKey, Product } from '../types/product';

const MIN_QUANTITY = 1;
export const MAX_QUANTITY = 999;

export type CartState = Required<PersistedCart>;

export function clampQuantity(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return MIN_QUANTITY;
  return Math.max(MIN_QUANTITY, Math.min(MAX_QUANTITY, Math.floor(value)));
}

export function parsePersistedCart(raw: string | null): CartState {
  try {
    if (!raw) return { selected: [], selectedTier: {}, quantities: {} };
    const parsed = JSON.parse(raw) as Partial<PersistedCart>;
    const selected = Array.isArray(parsed.selected)
      ? Array.from(new Set(parsed.selected.filter((id): id is string => typeof id === 'string')))
      : [];
    const selectedTier: Record<string, PriceTierKey> = {};
    if (parsed.selectedTier && typeof parsed.selectedTier === 'object') {
      for (const [k, v] of Object.entries(parsed.selectedTier)) {
        if (v === 'genuino' || v === 'japones' || v === 'alternativo') {
          selectedTier[k] = v;
        }
      }
    }
    const quantities: Record<string, number> = {};
    if (parsed.quantities && typeof parsed.quantities === 'object') {
      for (const [k, v] of Object.entries(parsed.quantities)) {
        quantities[k] = clampQuantity(v);
      }
    }
    return { selected, selectedTier, quantities };
  } catch {
    return { selected: [], selectedTier: {}, quantities: {} };
  }
}

export function pruneCartState(prev: CartState, products: Product[]): CartState {
  const byId = new Map(products.map((p) => [p.id, p]));
  const nextSelected = prev.selected.filter((id) => byId.has(id));
  const nextSelectedSet = new Set(nextSelected);
  const nextTiers: Record<string, PriceTierKey> = {};
  const nextQuantities: Record<string, number> = {};
  let changed = nextSelected.length !== prev.selected.length;

  for (const [id, tierKey] of Object.entries(prev.selectedTier)) {
    const prod = byId.get(id);
    if (prod && typeof prod.prices[tierKey] === 'number') {
      nextTiers[id] = tierKey;
    } else {
      changed = true;
    }
  }

  for (const [id, qty] of Object.entries(prev.quantities)) {
    if (nextSelectedSet.has(id)) {
      nextQuantities[id] = clampQuantity(qty);
    } else {
      changed = true;
    }
  }

  if (!changed) return prev;
  return { selected: nextSelected, selectedTier: nextTiers, quantities: nextQuantities };
}

export function toggleCartProduct(prev: CartState, id: string): CartState {
  if (prev.selected.includes(id)) {
    const selected = prev.selected.filter((item) => item !== id);
    const quantities = { ...prev.quantities };
    delete quantities[id];
    return { ...prev, selected, quantities };
  }
  return {
    ...prev,
    selected: [...prev.selected, id],
    quantities: { ...prev.quantities, [id]: prev.quantities[id] ?? 1 },
  };
}

export function ensureCartProduct(prev: CartState, id: string): CartState {
  if (prev.selected.includes(id)) return prev;
  return {
    ...prev,
    selected: [...prev.selected, id],
    quantities: { ...prev.quantities, [id]: prev.quantities[id] ?? 1 },
  };
}

export function computeTotalUnits(cart: CartState, products: Product[]): number {
  const productIds = new Set(products.map((p) => p.id));
  return cart.selected.reduce(
    (sum, id) => (productIds.has(id) ? sum + (cart.quantities[id] ?? 1) : sum),
    0
  );
}

function readPersistedCart(): CartState {
  try {
    return parsePersistedCart(localStorage.getItem(CART_STORAGE_KEY));
  } catch {
    return { selected: [], selectedTier: {}, quantities: {} };
  }
}

function writePersistedCart(cart: CartState): void {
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
export function useCart(products: Product[], catalogReady = products.length > 0) {
  const [cart, setCart] = useState<CartState>(() => readPersistedCart());

  useEffect(() => {
    writePersistedCart(cart);
  }, [cart]);

  // Limpia IDs, calidades y cantidades huérfanas cuando el catálogo ya cargó (incluso con 0 productos).
  useEffect(() => {
    if (!catalogReady) return;
    setCart((prev) => pruneCartState(prev, products));
  }, [products, catalogReady]);

  const toggleProduct = useCallback((id: string) => {
    setCart((prev) => toggleCartProduct(prev, id));
  }, []);

  const ensureSelected = useCallback((id: string) => {
    setCart((prev) => ensureCartProduct(prev, id));
  }, []);

  const selectTier = useCallback((id: string, tier: PriceTierKey) => {
    setCart((prev) => ({
      ...prev,
      selectedTier: { ...prev.selectedTier, [id]: tier },
    }));
  }, []);

  const setQuantity = useCallback((id: string, qty: number) => {
    const nextQty = clampQuantity(qty);
    setCart((prev) => ({
      ...prev,
      quantities: { ...prev.quantities, [id]: nextQty },
    }));
  }, []);

  const clearCart = useCallback(() => {
    setCart({ selected: [], selectedTier: {}, quantities: {} });
  }, []);

  const totalUnits = useMemo(() => computeTotalUnits(cart, products), [cart, products]);

  return {
    selectedIds: cart.selected,
    selectedTier: cart.selectedTier,
    quantities: cart.quantities,
    totalUnits,
    toggleProduct,
    ensureSelected,
    selectTier,
    setQuantity,
    clearCart,
  };
}
