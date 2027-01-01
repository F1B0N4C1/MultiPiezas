export type PriceTierKey = 'genuino' | 'japones' | 'alternativo';

export interface PriceTierDefinition {
  key: PriceTierKey;
  label: string;
  dotClass: string;
  textClass: string;
}

export type TierNumberMap = Partial<Record<PriceTierKey, number>>;

export interface ResolvedTier extends PriceTierDefinition {
  amount: number;
}

export interface Product {
  id: string;
  legacyId?: number;
  name: string;
  codigo: string;
  cat: string;
  subcat: string;
  prices: TierNumberMap;
  img: string;
  desc: string;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductInput {
  legacyId?: number;
  name: string;
  codigo: string;
  cat: string;
  subcat: string;
  prices: TierNumberMap;
  img: string;
  desc: string;
  active: boolean;
}

export interface ProductCost {
  productId: string;
  costs: TierNumberMap;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductCostInput {
  costs: TierNumberMap;
  notes: string;
}

export type SortOption = 'default' | 'name-asc' | 'name-desc' | 'price-asc' | 'price-desc';

export interface PersistedCart {
  selected: string[];
  selectedTier: Record<string, PriceTierKey>;
  quantities?: Record<string, number>;
}

export interface ParsedImportRow {
  rowNumber: number;
  docId: string;
  product: ProductInput;
  cost: ProductCostInput;
  hasCosts: boolean;
  hasExplicitActive?: boolean;
}

export interface CsvImportSummary {
  valid: ParsedImportRow[];
  skipped: { rowNumber: number; reason: string }[];
}
