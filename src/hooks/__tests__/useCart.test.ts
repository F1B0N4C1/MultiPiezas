import { describe, expect, it } from 'vitest';
import type { Product } from '../../types/product';
import {
  clampQuantity,
  computeTotalUnits,
  ensureCartProduct,
  MAX_QUANTITY,
  parsePersistedCart,
  pruneCartState,
  toggleCartProduct,
  type CartState,
} from '../useCart';

function makeProduct(id: string, prices: Product['prices'] = { genuino: 100 }): Product {
  return {
    id,
    name: `Repuesto ${id}`,
    codigo: id.toUpperCase(),
    cat: 'auto',
    subcat: 'MOTOR',
    prices,
    img: '',
    desc: '',
    active: true,
  };
}

describe('useCart helpers', () => {
  it('clampQuantity enforces integer bounds [1, 999] and defaults invalid values to 1', () => {
    expect(clampQuantity(undefined)).toBe(1);
    expect(clampQuantity('5')).toBe(1);
    expect(clampQuantity(Number.NaN)).toBe(1);
    expect(clampQuantity(Number.POSITIVE_INFINITY)).toBe(1);
    expect(clampQuantity(0)).toBe(1);
    expect(clampQuantity(-10)).toBe(1);
    expect(clampQuantity(2.9)).toBe(2);
    expect(clampQuantity(50)).toBe(50);
    expect(clampQuantity(MAX_QUANTITY + 500)).toBe(MAX_QUANTITY);
  });

  it('parsePersistedCart migrates legacy payloads without quantities and deduplicates selected IDs', () => {
    const legacy = JSON.stringify({
      selected: ['legacy-1', 'legacy-1', 'legacy-2', 123],
      selectedTier: { 'legacy-1': 'japones', 'legacy-2': 'invalid' },
    });
    expect(parsePersistedCart(legacy)).toEqual({
      selected: ['legacy-1', 'legacy-2'],
      selectedTier: { 'legacy-1': 'japones' },
      quantities: {},
    });

    const withQty = JSON.stringify({
      selected: ['legacy-1'],
      selectedTier: {},
      quantities: { 'legacy-1': 0, 'legacy-2': 5000 },
    });
    expect(parsePersistedCart(withQty).quantities).toEqual({
      'legacy-1': 1,
      'legacy-2': MAX_QUANTITY,
    });

    expect(parsePersistedCart('{bad json')).toEqual({
      selected: [],
      selectedTier: {},
      quantities: {},
    });
  });

  it('ensureCartProduct is idempotent and toggleCartProduct cleans quantities on removal', () => {
    const empty: CartState = { selected: [], selectedTier: {}, quantities: {} };
    const added = ensureCartProduct(empty, 'legacy-1');
    expect(added).toEqual({
      selected: ['legacy-1'],
      selectedTier: {},
      quantities: { 'legacy-1': 1 },
    });
    // Calling ensure again returns same reference (does not deselect)
    expect(ensureCartProduct(added, 'legacy-1')).toBe(added);

    const toggledOff = toggleCartProduct(added, 'legacy-1');
    expect(toggledOff).toEqual({
      selected: [],
      selectedTier: {},
      quantities: {},
    });
  });

  it('pruneCartState removes orphan IDs, unavailable tiers, and stale quantities (including empty catalog)', () => {
    const prev: CartState = {
      selected: ['legacy-1', 'deleted-9'],
      selectedTier: {
        'legacy-1': 'alternativo', // unavailable on product
        'deleted-9': 'genuino',
      },
      quantities: {
        'legacy-1': 3,
        'deleted-9': 2,
        'unselected-5': 4,
      },
    };
    const products = [makeProduct('legacy-1', { genuino: 120 })];
    expect(pruneCartState(prev, products)).toEqual({
      selected: ['legacy-1'],
      selectedTier: {},
      quantities: { 'legacy-1': 3 },
    });

    // Empty catalog clears all persisted ghost entries
    expect(pruneCartState(prev, [])).toEqual({
      selected: [],
      selectedTier: {},
      quantities: {},
    });

    // Unchanged state preserves reference
    const clean: CartState = {
      selected: ['legacy-1'],
      selectedTier: { 'legacy-1': 'genuino' },
      quantities: { 'legacy-1': 2 },
    };
    expect(pruneCartState(clean, products)).toBe(clean);
  });

  it('computeTotalUnits counts only products currently present in the catalog', () => {
    const cart: CartState = {
      selected: ['legacy-1', 'ghost-2'],
      selectedTier: {},
      quantities: { 'legacy-1': 3, 'ghost-2': 5 },
    };
    expect(computeTotalUnits(cart, [makeProduct('legacy-1')])).toBe(3);
    expect(computeTotalUnits(cart, [])).toBe(0);
  });
});
