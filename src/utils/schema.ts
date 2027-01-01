import { OG_IMAGE_URL, WHATSAPP_PHONE_E164, getCategoryMeta } from '../config/constants';
import type { Product } from '../types/product';
import { cheapestPrice } from './pricing';

const SCHEMA_SCRIPT_ID = 'multipiezas-schema';

export function buildAutoPartsSchema(products: Product[], siteUrl: string): Record<string, unknown> {
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'AutoPartsStore',
    name: 'MultiPiezas',
    description:
      'Repuestos originales, japoneses y alternativos para autos y motos en Santa Cruz, Bolivia. Consultá disponibilidad y precio por WhatsApp.',
    image: OG_IMAGE_URL,
    url: siteUrl,
    telephone: WHATSAPP_PHONE_E164,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Santa Cruz',
      addressCountry: 'BO',
    },
    areaServed: {
      '@type': 'Country',
      name: 'Bolivia',
    },
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'Customer Service',
      telephone: WHATSAPP_PHONE_E164,
      availableLanguage: 'Spanish',
    },
  };

  if (products.length > 0) {
    schema.hasOfferCatalog = {
      '@type': 'OfferCatalog',
      name: 'Catálogo de repuestos MultiPiezas',
      itemListElement: products.slice(0, 12).map((product) => {
        const cheapest = cheapestPrice(product.prices);
        const catMeta = getCategoryMeta(product.cat);
        // v3 gestiona visibilidad con active: boolean (sin stock numérico).
        // Solo afirmamos InStock en Schema.org cuando existe un precio público válido (> 0).
        const offer: Record<string, unknown> = {
          '@type': 'Offer',
          itemOffered: {
            '@type': 'Product',
            name: product.name,
            description: product.desc || undefined,
            sku: product.codigo || undefined,
            image: product.img || OG_IMAGE_URL,
            category: `${catMeta.label} — ${product.subcat}`,
          },
        };
        if (cheapest && cheapest.amount > 0) {
          offer.price = String(cheapest.amount);
          offer.priceCurrency = 'BOB';
          offer.availability = 'https://schema.org/InStock';
        }
        return offer;
      }),
    };
  }

  return schema;
}

export function injectAutoPartsSchema(products: Product[]): void {
  const existing = document.getElementById(SCHEMA_SCRIPT_ID);
  const script = (existing as HTMLScriptElement | null) ?? document.createElement('script');
  script.id = SCHEMA_SCRIPT_ID;
  script.type = 'application/ld+json';
  script.textContent = JSON.stringify(buildAutoPartsSchema(products, window.location.origin));
  if (!existing) {
    document.head.appendChild(script);
  }
}
