import type { PriceTierDefinition } from '../types/product';

export const WHATSAPP_NUMBER = '59173617867';
export const WHATSAPP_PHONE_E164 = `+${WHATSAPP_NUMBER}`;

// Mantener en sincronía con firestore.rules (isAdmin). La autorización real se exige en las reglas.
export const ADMIN_EMAIL = 'cuellar.cuellar.miguel@gmail.com';

export const PRICE_TIERS: readonly PriceTierDefinition[] = [
  { key: 'genuino', label: 'Genuino', dotClass: 'bg-primary', textClass: 'text-primary' },
  { key: 'japones', label: 'Japonés', dotClass: 'bg-amber', textClass: 'text-amber' },
  { key: 'alternativo', label: 'Alternativo', dotClass: 'bg-blue', textClass: 'text-blue-400' },
] as const;

export const CATALOG_CACHE_KEY = 'multipiezas-catalog-cache-v3';
export const CART_STORAGE_KEY = 'multipiezas-cart-v3';
export const CATALOG_CACHE_TTL_MS = 30 * 60 * 1000;
export const CATALOG_SCHEMA_VERSION = 3;

export const HERO_BG_URL = 'https://ik.imagekit.io/ajcp/hero-bg.webp?tr=w-1600,q-75,f-auto';
export const OG_IMAGE_URL = 'https://ik.imagekit.io/ajcp/hero-bg.webp?tr=w-1200,q-80,f-auto';

export const SAFE_WA_URL_LENGTH = 1900;
export const DESKTOP_BREAKPOINT_PX = 1024;
export const PAGE_SIZE_DESKTOP = 20;
export const PAGE_SIZE_MOBILE = 12;

export const CATEGORY_LABELS: Record<string, { label: string; emoji: string; badgeClass: string }> = {
  auto: {
    label: 'Autos',
    emoji: '🚗',
    badgeClass: 'border border-blue-400/40 bg-blue-600/90 text-white shadow-sm backdrop-blur-xs',
  },
  moto: {
    label: 'Motos',
    emoji: '🏍️',
    badgeClass: 'border border-amber-400/40 bg-amber-700/90 text-white shadow-sm backdrop-blur-xs',
  },
};

export function getCategoryMeta(cat: string): { label: string; emoji: string; badgeClass: string; shortLabel: string } {
  const normalized = (cat || '').trim().toLowerCase();
  const known = CATEGORY_LABELS[normalized];
  if (known) {
    const shortLabel = normalized === 'auto' ? 'Auto' : normalized === 'moto' ? 'Moto' : known.label;
    return { ...known, shortLabel };
  }
  const capitalized = normalized
    ? normalized.charAt(0).toUpperCase() + normalized.slice(1)
    : 'Repuesto';
  return {
    label: capitalized,
    shortLabel: capitalized,
    emoji: '🔧',
    badgeClass: 'border border-white/20 bg-zinc-800/90 text-zinc-100 shadow-sm',
  };
}
