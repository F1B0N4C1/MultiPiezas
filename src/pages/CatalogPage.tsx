import { useCallback, useEffect, useRef, useState } from 'react';
import { CartModal } from '../components/CartModal';
import { CatalogSection } from '../components/CatalogSection';
import { Footer } from '../components/Footer';
import { Header } from '../components/Header';
import { Hero } from '../components/Hero';
import { HowItWorks } from '../components/HowItWorks';
import { WhatsappFloat } from '../components/WhatsappFloat';
import { useCart } from '../hooks/useCart';
import { useCatalog } from '../hooks/useCatalog';
import { injectAutoPartsSchema } from '../utils/schema';

export function CatalogPage() {
  const { products, loading, error, isStale, retry } = useCatalog();
  const {
    selectedIds,
    selectedTier,
    quantities,
    totalUnits,
    toggleProduct,
    ensureSelected,
    selectTier,
    setQuantity,
    clearCart,
  } = useCart(products);
  const [cartOpen, setCartOpen] = useState(false);
  const [addedToastCount, setAddedToastCount] = useState<number | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    injectAutoPartsSchema(products);
  }, [products]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showAddedToast = useCallback((nextUnits: number) => {
    setAddedToastCount(nextUnits);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setAddedToastCount(null);
      toastTimerRef.current = null;
    }, 2500);
  }, []);

  const handleToggleProduct = useCallback(
    (id: string) => {
      const wasSelected = selectedIds.includes(id);
      toggleProduct(id);
      if (!wasSelected) {
        showAddedToast(totalUnits + 1);
      }
    },
    [selectedIds, toggleProduct, totalUnits, showAddedToast]
  );

  const handleEnsureSelected = useCallback(
    (id: string) => {
      const wasSelected = selectedIds.includes(id);
      ensureSelected(id);
      if (!wasSelected) {
        showAddedToast(totalUnits + 1);
      }
    },
    [selectedIds, ensureSelected, totalUnits, showAddedToast]
  );

  return (
    <div className="min-h-screen bg-bg text-text">
      <a href="#main" className="skip-link">
        Saltar al contenido principal
      </a>

      <Header cartCount={totalUnits} onOpenCart={() => setCartOpen(true)} />

      <main id="main">
        <Hero />
        <CatalogSection
          products={products}
          loading={loading}
          error={error}
          isStale={isStale}
          onRetry={retry}
          selectedIds={selectedIds}
          selectedTier={selectedTier}
          onToggleProduct={handleToggleProduct}
          onEnsureSelected={handleEnsureSelected}
          onSelectTier={selectTier}
        />
        <HowItWorks />
      </main>

      <Footer />

      {addedToastCount !== null && !cartOpen && (
        <button
          type="button"
          role="status"
          aria-live="polite"
          onClick={() => {
            setAddedToastCount(null);
            setCartOpen(true);
          }}
          className="fixed left-1/2 top-[calc(84px+env(safe-area-inset-top))] z-50 flex min-h-[44px] -translate-x-1/2 items-center justify-center whitespace-nowrap rounded-full border border-white/15 bg-surface-elevated/95 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-sm transition hover:border-white/25 animate-fade-in"
        >
          Agregado · Ver pedido ({addedToastCount})
        </button>
      )}

      <WhatsappFloat cartCount={totalUnits} onClick={() => setCartOpen(true)} />

      <CartModal
        open={cartOpen}
        products={products}
        selectedIds={selectedIds}
        selectedTier={selectedTier}
        quantities={quantities}
        onSelectTier={selectTier}
        onSetQuantity={setQuantity}
        onToggleProduct={toggleProduct}
        onClearCart={clearCart}
        onClose={() => setCartOpen(false)}
      />
    </div>
  );
}
