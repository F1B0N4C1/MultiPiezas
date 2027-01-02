import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronDown, MessageCircle, RefreshCw, Search, X } from 'lucide-react';
import {
  DESKTOP_BREAKPOINT_PX,
  getCategoryMeta,
  PAGE_SIZE_DESKTOP,
  PAGE_SIZE_MOBILE,
  WHATSAPP_NUMBER,
} from '../config/constants';
import type { PriceTierKey, Product, SortOption } from '../types/product';
import { normalizeCode, normalizeText } from '../utils/format';
import { cheapestPrice } from '../utils/pricing';
import { CategoryFilter } from './CategoryFilter';
import { Pagination } from './Pagination';
import { ProductCard } from './ProductCard';

interface CatalogSectionProps {
  products: Product[];
  loading: boolean;
  retrying?: boolean;
  error: string | null;
  isStale: boolean;
  onRetry: () => void;
  selectedIds: string[];
  selectedTier: Record<string, PriceTierKey>;
  onToggleProduct: (id: string) => void;
  onEnsureSelected: (id: string) => void;
  onSelectTier: (id: string, tier: PriceTierKey) => void;
}

function sortableAmount(p: Product, missingValue: number): number {
  const cheapest = cheapestPrice(p.prices);
  return cheapest ? cheapest.amount : missingValue;
}

function getResponsivePageSize(): number {
  return typeof window !== 'undefined' && window.innerWidth >= DESKTOP_BREAKPOINT_PX
    ? PAGE_SIZE_DESKTOP
    : PAGE_SIZE_MOBILE;
}

function SkeletonGrid() {
  return (
    <div
      className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-5 lg:grid-cols-4"
      aria-label="Cargando productos"
    >
      {Array.from({ length: 8 }).map((_, idx) => (
        <div
          key={idx}
          className="overflow-hidden rounded-2xl border border-white/[0.06] bg-surface"
        >
          <div className="aspect-square w-full animate-pulse bg-white/[0.07]" />
          <div className="space-y-2 p-2.5 pb-1.5 sm:p-4 sm:pb-2.5">
            <div className="h-4 w-3/4 animate-pulse rounded bg-white/[0.08]" />
            <div className="h-3 w-full animate-pulse rounded bg-white/[0.06]" />
          </div>
          <div className="px-2.5 pb-2.5 pt-1 sm:px-4 sm:pb-4">
            <div className="h-11 w-full animate-pulse rounded-xl bg-white/[0.07]" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CatalogSection({
  products,
  loading,
  retrying = false,
  error,
  isStale,
  onRetry,
  selectedIds,
  selectedTier,
  onToggleProduct,
  onEnsureSelected,
  onSelectTier,
}: CatalogSectionProps) {
  const [selectedCat, setSelectedCat] = useState('todos');
  const [selectedSubcat, setSelectedSubcat] = useState('todos');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(getResponsivePageSize);

  const sectionRef = useRef<HTMLElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const pageSizeRef = useRef(pageSize);
  const debouncedQueryRef = useRef(debouncedQuery);

  pageSizeRef.current = pageSize;
  debouncedQueryRef.current = debouncedQuery;

  useEffect(() => {
    const onResize = () => {
      const next = getResponsivePageSize();
      if (pageSizeRef.current === next) return;
      pageSizeRef.current = next;
      setPageSize(next);
      setCurrentPage(1);
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const trimmed = searchInput.trim();
    if (trimmed === debouncedQueryRef.current) return;
    const timer = window.setTimeout(() => {
      debouncedQueryRef.current = trimmed;
      setDebouncedQuery(trimmed);
      setCurrentPage(1);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const filteredAndSorted = useMemo(() => {
    const q = normalizeText(debouncedQuery);
    const qCode = normalizeCode(debouncedQuery);

    const filtered = products.filter((p) => {
      const matchCat = selectedCat === 'todos' || p.cat.trim().toLowerCase() === selectedCat;
      const matchSubcat = selectedSubcat === 'todos' || p.subcat === selectedSubcat;
      const catMeta = getCategoryMeta(p.cat);
      const matchQuery =
        !q ||
        normalizeText(p.name).includes(q) ||
        normalizeText(p.desc).includes(q) ||
        normalizeText(p.subcat).includes(q) ||
        normalizeText(p.cat).includes(q) ||
        normalizeText(catMeta.label).includes(q) ||
        normalizeText(p.codigo).includes(q) ||
        (qCode.length > 0 && normalizeCode(p.codigo).includes(qCode));
      return matchCat && matchSubcat && matchQuery;
    });

    if (sortBy === 'default') {
      return [...filtered].sort(
        (a, b) => Number(Boolean(b.img?.trim())) - Number(Boolean(a.img?.trim()))
      );
    }

    const copy = [...filtered];
    if (sortBy === 'name-asc') copy.sort((a, b) => a.name.localeCompare(b.name, 'es'));
    if (sortBy === 'name-desc') copy.sort((a, b) => b.name.localeCompare(a.name, 'es'));
    if (sortBy === 'price-asc') {
      copy.sort((a, b) => sortableAmount(a, Infinity) - sortableAmount(b, Infinity));
    }
    if (sortBy === 'price-desc') {
      copy.sort((a, b) => sortableAmount(b, -Infinity) - sortableAmount(a, -Infinity));
    }
    return copy;
  }, [products, selectedCat, selectedSubcat, debouncedQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const pageItems = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredAndSorted.slice(start, start + pageSize);
  }, [filteredAndSorted, safePage, pageSize]);

  const handleCategorySelect = (cat: string, subcat: string) => {
    setSelectedCat(cat);
    setSelectedSubcat(subcat);
    setCurrentPage(1);
  };

  const handleSortChange = (next: SortOption) => {
    setSortBy(next);
    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    debouncedQueryRef.current = '';
    setSearchInput('');
    setDebouncedQuery('');
    setCurrentPage(1);
    searchInputRef.current?.focus();
  };

  const handleClearFilters = () => {
    debouncedQueryRef.current = '';
    setSearchInput('');
    setDebouncedQuery('');
    setSelectedCat('todos');
    setSelectedSubcat('todos');
    setCurrentPage(1);
    searchInputRef.current?.focus();
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    sectionRef.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  };

  const hasActiveFilters =
    Boolean(debouncedQuery) || selectedCat !== 'todos' || selectedSubcat !== 'todos';

  const resultLabel =
    filteredAndSorted.length === 1
      ? '1 repuesto'
      : `${filteredAndSorted.length} repuestos`;

  const selectedCatLabel = selectedCat !== 'todos' ? getCategoryMeta(selectedCat).label : '';

  return (
    <section
      id="catalogo"
      ref={sectionRef}
      className="mx-auto max-w-7xl px-4 pb-10 pt-8 sm:px-6 sm:pb-16 sm:pt-12"
    >
      <div className="mb-8 flex flex-col items-center gap-4 text-center">
        <h2 className="text-3xl font-bold text-text sm:text-4xl">Nuestro catálogo</h2>

        <div className="grid w-full max-w-2xl grid-cols-2 items-center gap-2.5 sm:flex sm:w-auto sm:max-w-none sm:flex-nowrap sm:justify-center sm:gap-3">
          <div className="relative order-1 col-span-2 sm:order-3 sm:col-span-1 sm:w-72">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-dim"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Buscar pieza o código…"
              aria-label="Buscar repuesto"
              className="min-h-[44px] w-full rounded-full border border-white/15 bg-surface py-2 pl-10 pr-10 text-base font-medium text-text placeholder:font-normal placeholder:text-text-dim transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/50 sm:min-h-0 sm:text-sm"
            />
            {searchInput && (
              <button
                type="button"
                onClick={handleClearSearch}
                aria-label="Limpiar búsqueda"
                className="absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition hover:bg-white/10 hover:text-text"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="order-2 flex sm:order-1 sm:block">
            <CategoryFilter
              products={products}
              selectedCat={selectedCat}
              selectedSubcat={selectedSubcat}
              onSelect={handleCategorySelect}
            />
          </div>

          <div className="relative order-3 w-full sm:order-2 sm:w-auto">
            <select
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value as SortOption)}
              aria-label="Ordenar productos"
              className="min-h-[44px] w-full cursor-pointer appearance-none rounded-full border border-white/15 bg-surface py-2 pl-2.5 pr-7 text-base font-medium text-text transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/50 min-[360px]:pl-3.5 min-[360px]:pr-9 sm:min-h-0 sm:w-auto sm:pl-4 sm:pr-10 sm:text-sm"
            >
              <option value="default">Relevancia</option>
              <option value="name-asc">Nombre (A-Z)</option>
              <option value="name-desc">Nombre (Z-A)</option>
              <option value="price-asc">Menor precio</option>
              <option value="price-desc">Mayor precio</option>
            </select>
            <ChevronDown
              className="pointer-events-none absolute right-2 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted min-[360px]:right-3"
              aria-hidden="true"
            />
          </div>
        </div>

        {hasActiveFilters && !loading && !error && (
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
            <span className="font-semibold tabular-nums text-text-muted" aria-live="polite">
              {resultLabel}
            </span>

            {selectedCat !== 'todos' && (
              <button
                type="button"
                aria-label={`Quitar filtro de categoría ${selectedCatLabel}`}
                onClick={() => handleCategorySelect('todos', 'todos')}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-white/15 bg-surface px-3 py-1 font-medium text-text transition hover:border-white/25 hover:bg-surface-elevated"
              >
                <span>{selectedCatLabel}</span>
                <X className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
              </button>
            )}

            {selectedSubcat !== 'todos' && (
              <button
                type="button"
                aria-label={`Quitar filtro de subcategoría ${selectedSubcat}`}
                onClick={() => handleCategorySelect(selectedCat, 'todos')}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-white/15 bg-surface px-3 py-1 font-medium text-text transition hover:border-white/25 hover:bg-surface-elevated"
              >
                <span>{selectedSubcat}</span>
                <X className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
              </button>
            )}

            {debouncedQuery && (
              <button
                type="button"
                aria-label={`Quitar búsqueda ${debouncedQuery}`}
                onClick={handleClearSearch}
                className="inline-flex min-h-[32px] items-center gap-1 rounded-full border border-white/15 bg-surface px-3 py-1 font-medium text-text transition hover:border-white/25 hover:bg-surface-elevated"
              >
                <span>“{debouncedQuery}”</span>
                <X className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
              </button>
            )}

            <button
              type="button"
              onClick={handleClearFilters}
              className="px-2 py-1 font-semibold text-text-dim underline-offset-2 transition hover:text-text hover:underline"
            >
              Limpiar todo
            </button>
          </div>
        )}
      </div>

      {isStale && (
        <div
          role="status"
          className="mb-6 flex flex-wrap items-center justify-center gap-3 rounded-xl border border-amber/40 bg-amber/10 px-4 py-3 text-center text-sm text-amber-200"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              No pudimos actualizar el catálogo en este momento. Estás viendo datos guardados.
            </span>
          </span>
          <button
            type="button"
            disabled={retrying}
            onClick={onRetry}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-amber/40 bg-amber/15 px-3.5 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber/25 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
            {retrying ? 'Reintentando…' : 'Reintentar'}
          </button>
        </div>
      )}

      {loading ? (
        <SkeletonGrid />
      ) : error ? (
        <div
          role="alert"
          className="mx-auto my-6 max-w-xl rounded-2xl border border-destructive/40 bg-destructive/10 p-6 text-center sm:p-8"
        >
          <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-red-400" aria-hidden="true" />
          <h3 className="text-lg font-bold text-text">Catálogo temporalmente no disponible</h3>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">{error}</p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              disabled={retrying}
              onClick={onRetry}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-text transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} aria-hidden="true" />
              {retrying ? 'Reintentando…' : 'Reintentar'}
            </button>
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-primary-hover"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Consultar por WhatsApp
            </a>
          </div>
        </div>
      ) : filteredAndSorted.length === 0 ? (
        <div className="mx-auto my-6 max-w-md rounded-2xl border border-dashed border-white/15 bg-surface/50 px-6 py-12 text-center animate-fade-in">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-white/5 text-text-muted">
            <Search className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="mb-1.5 text-base font-semibold text-text">
            {hasActiveFilters
              ? 'No encontramos repuestos con esos filtros'
              : 'Todavía no hay repuestos publicados'}
          </p>
          <p className="mb-6 text-sm text-text-muted">
            {hasActiveFilters
              ? 'Probá otra búsqueda o consultanos directo por la pieza que necesitás.'
              : 'Estamos actualizando el catálogo. Escribinos y te cotizamos al instante.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/15 bg-surface px-5 py-2.5 text-sm font-semibold text-text transition hover:border-white/25 hover:bg-white/5"
              >
                Limpiar filtros
              </button>
            )}
            <a
              href={`https://wa.me/${WHATSAPP_NUMBER}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-white/20 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/15"
            >
              <MessageCircle className="h-4 w-4 text-primary" aria-hidden="true" />
              Consultar por WhatsApp
            </a>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {pageItems.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isSelected={selectedSet.has(product.id)}
                selectedTier={selectedTier}
                onToggle={onToggleProduct}
                onEnsureSelected={onEnsureSelected}
                onSelectTier={onSelectTier}
              />
            ))}
          </div>

          <Pagination
            currentPage={safePage}
            totalPages={totalPages}
            totalItems={filteredAndSorted.length}
            pageSize={pageSize}
            onPageChange={handlePageChange}
          />
        </>
      )}
    </section>
  );
}
