import { PRICE_TIERS } from '../config/constants';
import type { PriceTierKey, Product, ResolvedTier, TierNumberMap } from '../types/product';

export function getTierEntries(prices: TierNumberMap | undefined): ResolvedTier[] {
  if (!prices) return [];
  const entries: ResolvedTier[] = [];
  for (const tier of PRICE_TIERS) {
    const value = prices[tier.key];
    if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
      entries.push({ ...tier, amount: value });
    }
  }
  return entries;
}

export function cheapestPrice(prices: TierNumberMap | undefined): ResolvedTier | null {
  const entries = getTierEntries(prices);
  if (entries.length === 0) return null;
  return entries.reduce((min, cur) => (cur.amount < min.amount ? cur : min), entries[0]);
}

export function getActiveTier(
  product: Pick<Product, 'id' | 'prices'>,
  selectedTier: Record<string, PriceTierKey>
): ResolvedTier | null {
  const chosenKey = selectedTier[product.id];
  if (chosenKey) {
    const chosenVal = product.prices?.[chosenKey];
    const def = PRICE_TIERS.find((t) => t.key === chosenKey);
    if (def && typeof chosenVal === 'number' && Number.isFinite(chosenVal) && chosenVal > 0) {
      return { ...def, amount: chosenVal };
    }
  }
  return cheapestPrice(product.prices);
}

export function cleanTierMap(
  map: TierNumberMap | undefined,
  allowZero = true
): TierNumberMap {
  const result: TierNumberMap = {};
  if (!map) return result;
  for (const tier of PRICE_TIERS) {
    const val = map[tier.key];
    if (typeof val !== 'number' || !Number.isFinite(val)) continue;
    const rounded = Math.round(val * 100) / 100;
    const normalized = Object.is(rounded, -0) ? 0 : rounded;
    const meetsLowerBound = allowZero ? normalized >= 0 : normalized > 0;
    if (meetsLowerBound && normalized <= 10_000_000) {
      result[tier.key] = normalized;
    }
  }
  return result;
}

interface MarginResult {
  profit: number;
  percent: number;
}

/**
 * Calcula ganancia neta y margen porcentual sobre el precio de venta.
 * Devuelve null si falta el precio de venta o el costo (o si venta <= 0 o costo < 0).
 */
export function calculateMargin(
  salePrice: number | undefined,
  costPrice: number | undefined
): MarginResult | null {
  if (
    typeof salePrice !== 'number' ||
    typeof costPrice !== 'number' ||
    !Number.isFinite(salePrice) ||
    !Number.isFinite(costPrice) ||
    salePrice <= 0 ||
    costPrice < 0
  ) {
    return null;
  }
  const rawProfit = Math.round((salePrice - costPrice) * 100) / 100;
  const rawPercent = Math.round(((salePrice - costPrice) / salePrice) * 1000) / 10;
  return {
    profit: Object.is(rawProfit, -0) ? 0 : rawProfit,
    percent: Object.is(rawPercent, -0) ? 0 : rawPercent,
  };
}
