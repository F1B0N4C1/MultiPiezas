import type { CsvImportSummary } from '../types/product';

export function sliceCodePoints(str: string | null | undefined, max: number): string;
export function cleanSpaces(str: string | null | undefined): string;
export function sanitizeImageUrl(raw: string | null | undefined): string;
export function parsePriceNumber(raw: number | string | null | undefined): number | undefined;
export function parseCsvRows(csvText: string): string[][];
export function parseCatalogCsv(csvText: string): CsvImportSummary;
