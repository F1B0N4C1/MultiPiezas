import { useEffect, useState } from 'react';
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
  const { selectedIds, selectedTier, toggleProduct, selectTier, clearCart } = useCart(products);
  const [cartOpen, setCartOpen] = useState(false);

  useEffect(() => {
    injectAutoPartsSchema(products);
  }, [products]);

  return (
    <div className="min-h-screen bg-bg text-text">
      <a href="#main" className="skip-link">
        Saltar al contenido principal
      </a>

      <Header cartCount={selectedIds.length} onOpenCart={() => setCartOpen(true)} />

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
          onToggleProduct={toggleProduct}
          onSelectTier={selectTier}
        />
        <HowItWorks />
      </main>

      <Footer />

      <WhatsappFloat cartCount={selectedIds.length} onClick={() => setCartOpen(true)} />

      <CartModal
        open={cartOpen}
        products={products}
        selectedIds={selectedIds}
        selectedTier={selectedTier}
        onToggleProduct={toggleProduct}
        onClearCart={clearCart}
        onClose={() => setCartOpen(false)}
      />
    </div>
  );
}
