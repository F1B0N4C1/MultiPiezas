import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, Menu, X } from 'lucide-react';
import { getCategoryMeta } from '../config/constants';
import type { Product } from '../types/product';

interface CategoryFilterProps {
  products: Product[];
  selectedCat: string;
  selectedSubcat: string;
  onSelect: (cat: string, subcat: string) => void;
}

export function CategoryFilter({
  products,
  selectedCat,
  selectedSubcat,
  onSelect,
}: CategoryFilterProps) {
  const [open, setOpen] = useState(false);
  const [mobileStep, setMobileStep] = useState<'categories' | 'subcategories'>('categories');
  const [previewCat, setPreviewCat] = useState<string>(selectedCat);
  const toggleRef = useRef<HTMLButtonElement | null>(null);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of products) {
      const key = p.cat.toLowerCase();
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [products]);

  const subcategories = useMemo(() => {
    if (previewCat === 'todos') return [];
    const counts = new Map<string, number>();
    for (const p of products) {
      if (p.cat.toLowerCase() === previewCat) {
        counts.set(p.subcat, (counts.get(p.subcat) ?? 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [products, previewCat]);

  const closePanel = (returnFocus = false) => {
    setOpen(false);
    setMobileStep('categories');
    if (returnFocus) {
      toggleRef.current?.focus();
    }
  };

  useEffect(() => {
    if (!open) return;
    setPreviewCat(selectedCat);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closePanel(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, selectedCat]);

  const toggleLabel = useMemo(() => {
    if (selectedCat === 'todos') return 'Categorías';
    const meta = getCategoryMeta(selectedCat);
    return selectedSubcat === 'todos' ? meta.label : `${meta.label}: ${selectedSubcat}`;
  }, [selectedCat, selectedSubcat]);

  const handleChooseCat = (cat: string) => {
    setPreviewCat(cat);
    onSelect(cat, 'todos');

    if (cat === 'todos') {
      closePanel(true);
      return;
    }

    const subcatSet = new Set(
      products.filter((p) => p.cat.toLowerCase() === cat).map((p) => p.subcat)
    );
    if (subcatSet.size > 1) {
      setMobileStep('subcategories');
    } else {
      closePanel(true);
    }
  };

  const handleChooseSubcat = (subcat: string) => {
    onSelect(previewCat, subcat);
    closePanel(true);
  };

  const previewMeta = previewCat !== 'todos' ? getCategoryMeta(previewCat) : null;

  return (
    <div className="relative w-full sm:w-auto">
      <button
        ref={toggleRef}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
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
            id="categoriesPanel"
            role="dialog"
            aria-label="Filtrar por categoría"
            className="fixed inset-0 z-50 flex h-[100dvh] w-full flex-col bg-surface animate-slide-up md:absolute md:inset-auto md:left-0 md:top-[calc(100%+0.5rem)] md:h-auto md:w-[640px] md:max-w-[90vw] md:overflow-hidden md:rounded-2xl md:border md:border-white/10 md:shadow-2xl md:animate-scale-in"
          >
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-4 py-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] md:pt-3.5">
              {mobileStep === 'subcategories' && previewMeta ? (
                <button
                  type="button"
                  onClick={() => setMobileStep('categories')}
                  className="inline-flex items-center gap-1 text-sm font-semibold text-text-muted hover:text-text md:hidden"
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
                className="flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-text transition hover:bg-white/10"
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
                  className={`mb-1 block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                    selectedCat === 'todos'
                      ? 'bg-primary/15 text-green-300'
                      : 'text-text-muted hover:bg-white/5 hover:text-text'
                  }`}
                >
                  Todos ({products.length})
                </button>
                {categories.map(([cat, count]) => {
                  const meta = getCategoryMeta(cat);
                  const isActive = previewCat === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => handleChooseCat(cat)}
                      className={`mb-1 block w-full rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition ${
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
                {previewCat === 'todos' || subcategories.length <= 1 ? (
                  <p className="px-3 py-4 text-left text-sm text-text-dim">
                    {previewCat === 'todos'
                      ? 'Elegí una categoría para filtrar por subcategoría.'
                      : 'No hay subcategorías adicionales para esta categoría.'}
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
                    <button
                      type="button"
                      aria-pressed={selectedCat === previewCat && selectedSubcat === 'todos'}
                      onClick={() => handleChooseSubcat('todos')}
                      className={`flex min-h-[44px] w-full items-center rounded-lg px-3 py-2 text-left text-sm transition ${
                        selectedCat === previewCat && selectedSubcat === 'todos'
                          ? 'bg-primary/15 font-semibold text-green-300'
                          : 'text-text-muted hover:bg-white/5 hover:text-text'
                      }`}
                    >
                      Todas las subcategorías
                    </button>
                    {subcategories.map(([subcat, count]) => {
                      const isActive =
                        selectedCat === previewCat && selectedSubcat === subcat;
                      return (
                        <button
                          key={subcat}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => handleChooseSubcat(subcat)}
                          className={`flex min-h-[44px] w-full items-center rounded-lg px-3 py-2 text-left text-sm transition ${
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
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
