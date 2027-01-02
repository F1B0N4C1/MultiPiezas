import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, Menu, X } from 'lucide-react';
import { getCategoryMeta } from '../config/constants';
import type { Product } from '../types/product';
import { getFocusableElements, lockBodyScroll } from '../utils/dom';

interface CategoryFilterProps {
  products: Product[];
  selectedCat: string;
  selectedSubcat: string;
  onSelect: (cat: string, subcat: string) => void;
}

const MOBILE_MEDIA = '(max-width: 767px)';

export function CategoryFilter({
  products,
  selectedCat,
  selectedSubcat,
  onSelect,
}: CategoryFilterProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_MEDIA).matches
  );
  const [mobileStep, setMobileStep] = useState<'categories' | 'subcategories'>('categories');
  const [browsingCat, setBrowsingCat] = useState<string>(selectedCat);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const isMobileRef = useRef(isMobile);

  isMobileRef.current = isMobile;

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MEDIA);
    setIsMobile(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const key = p.cat.trim().toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [products]);

  const subcategories = useMemo(() => {
    if (browsingCat === 'todos') return [];
    const counts = new Map<string, number>();
    for (const p of products) {
      if (p.cat.trim().toLowerCase() === browsingCat) {
        counts.set(p.subcat, (counts.get(p.subcat) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [products, browsingCat]);

  const previewCount = useMemo(() => {
    if (browsingCat === 'todos') return products.length;
    return products.filter((p) => p.cat.trim().toLowerCase() === browsingCat).length;
  }, [products, browsingCat]);

  const closePanel = useCallback((returnFocus = false) => {
    setOpen(false);
    setMobileStep('categories');
    if (returnFocus) {
      toggleRef.current?.focus();
    }
  }, []);

  useEffect(() => {
    if (!open || !isMobile) return;
    return lockBodyScroll();
  }, [open, isMobile]);

  useEffect(() => {
    if (!open || !isMobile) return;
    const timer = window.setTimeout(() => {
      if (!panelRef.current) return;
      const focusable = getFocusableElements(panelRef.current);
      (focusable[0] ?? panelRef.current).focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, isMobile, mobileStep]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closePanel(true);
        return;
      }
      if (e.key === 'Tab' && isMobileRef.current && panelRef.current) {
        const focusable = getFocusableElements(panelRef.current);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !panelRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !panelRef.current.contains(document.activeElement)
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, closePanel]);

  const toggleLabel = useMemo(() => {
    if (selectedCat === 'todos') return 'Categorías';
    const meta = getCategoryMeta(selectedCat);
    return selectedSubcat === 'todos' ? meta.label : `${meta.label}: ${selectedSubcat}`;
  }, [selectedCat, selectedSubcat]);

  const handleToggle = () => {
    if (open) {
      closePanel(false);
    } else {
      setBrowsingCat(selectedCat);
      setMobileStep('categories');
      setOpen(true);
    }
  };

  const handleChooseCat = (cat: string) => {
    if (cat === 'todos') {
      setBrowsingCat('todos');
      onSelect('todos', 'todos');
      closePanel(true);
      return;
    }

    const subcatSet = new Set(
      products.filter((p) => p.cat.trim().toLowerCase() === cat).map((p) => p.subcat)
    );
    setBrowsingCat(cat);
    if (isMobile && subcatSet.size > 1) {
      setMobileStep('subcategories');
    } else {
      onSelect(cat, 'todos');
      if (subcatSet.size <= 1) {
        closePanel(true);
      }
    }
  };

  const handleChooseSubcat = (subcat: string) => {
    onSelect(browsingCat, subcat);
    closePanel(true);
  };

  const previewMeta = browsingCat !== 'todos' ? getCategoryMeta(browsingCat) : null;

  return (
    <div className="relative w-full sm:w-auto">
      <button
        ref={toggleRef}
        type="button"
        onClick={handleToggle}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="categoriesPanel"
        className={`inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-2 text-sm font-medium transition sm:min-h-0 sm:w-auto sm:gap-2 sm:px-4 ${
          open || selectedCat !== 'todos'
            ? 'border-primary bg-primary/10 text-green-300'
            : 'border-white/15 bg-surface text-text hover:border-white/25'
        }`}
      >
        <Menu className="hidden h-4 w-4 shrink-0 min-[360px]:block" aria-hidden="true" />
        <span className="truncate sm:max-w-[200px]">{toggleLabel}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/60 md:bg-transparent"
            onClick={() => closePanel(false)}
            aria-hidden="true"
          />

          <div
            ref={panelRef}
            tabIndex={-1}
            id="categoriesPanel"
            role="dialog"
            aria-modal={isMobile ? true : undefined}
            aria-label="Filtrar por categoría"
            className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col bg-surface outline-none animate-slide-up md:absolute md:inset-auto md:left-0 md:top-[calc(100%+0.5rem)] md:h-auto md:w-[640px] md:max-w-[90vw] md:overflow-hidden md:rounded-2xl md:border md:border-white/10 md:shadow-2xl md:animate-scale-in"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 py-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] md:pt-3.5">
              {mobileStep === 'subcategories' && previewMeta ? (
                <button
                  type="button"
                  onClick={() => setMobileStep('categories')}
                  className="inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-text-muted hover:text-text md:hidden"
                >
                  <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                  <span>{previewMeta.label}</span>
                </button>
              ) : null}

              <h3 className="flex-1 text-left text-base font-bold text-text">
                {mobileStep === 'subcategories' && previewMeta ? (
                  <span className="md:hidden">Subcategorías</span>
                ) : null}
                <span className={mobileStep === 'subcategories' ? 'hidden md:inline' : ''}>
                  Categorías
                </span>
              </h3>

              <button
                type="button"
                onClick={() => closePanel(true)}
                aria-label="Cerrar panel de categorías"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-white/5 text-text transition hover:bg-white/10 md:h-9 md:w-9"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="min-h-0 flex-1 md:grid md:max-h-[60vh] md:grid-cols-[160px_1fr]">
              <div
                className={`h-full overflow-y-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:max-h-[60vh] md:border-r md:border-white/10 md:p-2 ${
                  mobileStep === 'subcategories' ? 'hidden md:block' : 'block'
                }`}
              >
                <button
                  type="button"
                  aria-pressed={selectedCat === 'todos'}
                  onClick={() => handleChooseCat('todos')}
                  className={`mb-1 block min-h-[44px] w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold tabular-nums transition ${
                    selectedCat === 'todos'
                      ? 'bg-primary/15 text-green-300'
                      : 'text-text-muted hover:bg-white/5 hover:text-text'
                  }`}
                >
                  Todos ({products.length})
                </button>
                {categories.map(([cat, count]) => {
                  const meta = getCategoryMeta(cat);
                  const isActive = browsingCat === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleChooseCat(cat)}
                      className={`mb-1 block min-h-[44px] w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold tabular-nums transition ${
                        isActive
                          ? 'bg-primary/15 text-green-300'
                          : 'text-text-muted hover:bg-white/5 hover:text-text'
                      }`}
                    >
                      <span className="mr-1.5" aria-hidden="true">
                        {meta.emoji}
                      </span>
                      {meta.label} ({count})
                    </button>
                  );
                })}
              </div>

              <div
                className={`h-full overflow-y-auto p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:max-h-[60vh] md:p-3 ${
                  mobileStep === 'categories' ? 'hidden md:block' : 'block'
                }`}
              >
                {browsingCat === 'todos' || subcategories.length <= 1 ? (
                  <p className="px-3 py-4 text-left text-sm text-text-dim">
                    {browsingCat === 'todos'
                      ? 'Elegí una categoría para filtrar por subcategoría.'
                      : 'No hay subcategorías adicionales para esta categoría.'}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {previewMeta && (
                      <button
                        type="button"
                        onClick={() => handleChooseSubcat('todos')}
                        className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-white/10 px-4 py-2.5 text-sm font-bold tabular-nums text-white transition hover:bg-white/15 md:hidden"
                      >
                        Ver todos en {previewMeta.label} ({previewCount})
                      </button>
                    )}

                    <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                      <button
                        type="button"
                        aria-pressed={selectedCat === browsingCat && selectedSubcat === 'todos'}
                        onClick={() => handleChooseSubcat('todos')}
                        className={`hidden min-h-[44px] w-full items-center rounded-lg px-3 py-2 text-left text-sm transition md:flex ${
                          selectedCat === browsingCat && selectedSubcat === 'todos'
                            ? 'bg-primary/15 font-semibold text-green-300'
                            : 'text-text-muted hover:bg-white/5 hover:text-text'
                        }`}
                      >
                        Todas las subcategorías
                      </button>
                      {subcategories.map(([subcat, count]) => {
                        const isActive =
                          selectedCat === browsingCat && selectedSubcat === subcat;
                        return (
                          <button
                            key={subcat}
                            type="button"
                            aria-pressed={isActive}
                            onClick={() => handleChooseSubcat(subcat)}
                            className={`flex min-h-[44px] w-full items-center rounded-lg px-3 py-2 text-left text-sm tabular-nums transition ${
                              isActive
                                ? 'bg-primary/15 font-semibold text-green-300'
                                : 'text-text-muted hover:bg-white/5 hover:text-text'
                            }`}
                          >
                            {subcat} ({count})
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
