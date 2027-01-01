import { describe, expect, it } from 'vitest';
import type { Product } from '../../types/product';
import { buildAutoPartsSchema } from '../schema';

function makeProduct(prices: Product['prices']): Product {
  return {
    id: 'p-1',
    name: 'Filtro de aire',
    codigo: 'FA-100',
    cat: 'auto',
    subcat: 'FILTROS',
    prices,
    img: '',
    desc: '',
    active: true,
  };
}

describe('buildAutoPartsSchema', () => {
  it('omits InStock availability when product has no valid positive price', () => {
    const schema = buildAutoPartsSchema([makeProduct({}), makeProduct({ alternativo: 0 })], 'https://multipiezas.web.app');
    const catalog = schema.hasOfferCatalog as { itemListElement: Record<string, unknown>[] };
    expect(catalog.itemListElement).toHaveLength(2);
    expect(catalog.itemListElement[0].availability).toBeUndefined();
    expect(catalog.itemListElement[0].price).toBeUndefined();
    expect(catalog.itemListElement[1].availability).toBeUndefined();
    expect(catalog.itemListElement[1].price).toBeUndefined();
  });

  it('includes price, BOB currency, and InStock when a positive price exists', () => {
    const schema = buildAutoPartsSchema([makeProduct({ genuino: 120, alternativo: 0 })], 'https://multipiezas.web.app');
    const catalog = schema.hasOfferCatalog as { itemListElement: Record<string, unknown>[] };
    expect(catalog.itemListElement[0].price).toBe('120');
    expect(catalog.itemListElement[0].priceCurrency).toBe('BOB');
    expect(catalog.itemListElement[0].availability).toBe('https://schema.org/InStock');
  });
});
