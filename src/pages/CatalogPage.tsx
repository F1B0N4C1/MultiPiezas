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
  const { products, loading, retrying, error, isStale, catalogReady, retry } = useCatalog();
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
  } = useCart(products, catalogReady);
  const [cartOpen, setCartOpen] = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    injectAutoPartsSchema(products);
  }, [products]);

  const clearToastTimer = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearToastTimer();
  }, [clearToastTimer]);

  useEffect(() => {
    if (cartOpen || totalUnits === 0) {
      clearToastTimer();
      setToastVisible(false);
    }
  }, [cartOpen, totalUnits, clearToastTimer]);

  const showAddedToast = useCallback(() => {
    setToastVisible(true);
    clearToastTimer();
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
      toastTimerRef.current = null;
    }, 2500);
  }, [clearToastTimer]);

  const handleOpenCart = useCallback(() => {
    clearToastTimer();
    setToastVisible(false);
    setCartOpen(true);
  }, [clearToastTimer]);

  const handleCloseCart = useCallback(() => {
    setCartOpen(false);
  }, []);

  const handleToggleProduct = useCallback(
    (id: string) => {
      const wasSelected = selectedIds.includes(id);
      toggleProduct(id);
      if (!wasSelected) {
        showAddedToast();
      }
    },
    [selectedIds, toggleProduct, showAddedToast]
  );

  const handleEnsureSelected = useCallback(
    (id: string) => {
      const wasSelected = selectedIds.includes(id);
      ensureSelected(id);
      if (!wasSelected) {
        showAddedToast();
      }
    },
    [selectedIds, ensureSelected, showAddedToast]
  );

  return (
    <div className="min-h-screen bg-bg text-text">
      <a href="#main" className="skip-link">
        Saltar al contenido principal
      </a>

      <Header cartCount={totalUnits} onOpenCart={handleOpenCart} />

      <main id="main">
        <Hero />
        <CatalogSection
          products={products}
          loading={loading}
          retrying={retrying}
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

      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed left-1/2 top-[calc(84px+env(safe-area-inset-top))] z-30 -translate-x-1/2"
      >
        {toastVisible && !cartOpen && totalUnits > 0 && (
          <button
            type="button"
            onClick={handleOpenCart}
            className="pointer-events-auto flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-full border border-white/15 bg-surface-elevated/95 px-4 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-sm transition hover:border-white/25 animate-fade-in"
          >
            Agregado · Ver pedido ({totalUnits})
          </button>
        )}
      </div>

      <WhatsappFloat cartCount={totalUnits} onClick={handleOpenCart} />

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
        onClose={handleCloseCart}
      />
    </div>
  );
}
