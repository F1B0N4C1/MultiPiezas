import { ShoppingCart } from 'lucide-react';

interface HeaderProps {
  cartCount: number;
  onOpenCart: () => void;
}

export function Header({ cartCount, onOpenCart }: HeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-black/75 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-4 sm:px-6">
        <a
          href="#top"
          className="flex shrink-0 items-center transition-opacity hover:opacity-85"
          aria-label="MultiPiezas - Inicio"
        >
          <img
            src="/logo-multipiezas.svg"
            alt="MultiPiezas - Repuestos de autos y motos"
            className="block h-6 w-auto max-w-[58vw] sm:h-7 md:h-8"
          />
        </a>

        <button
          type="button"
          onClick={onOpenCart}
          aria-label={cartCount > 0 ? `Abrir carrito (${cartCount} seleccionados)` : 'Abrir carrito'}
          className="relative inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3.5 py-2 text-sm font-semibold text-text transition hover:bg-white/10 sm:px-4"
        >
          <ShoppingCart className="h-5 w-5" aria-hidden="true" />
          <span className="hidden sm:inline">Carrito</span>
          {cartCount > 0 && (
            <span
              className="absolute -right-1.5 -top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-primary px-1.5 text-xs font-bold tabular-nums text-zinc-950"
              aria-live="polite"
            >
              {cartCount}
            </span>
          )}
        </button>
      </div>
    </header>
  );
}
