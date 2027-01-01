import { ChevronUp, Lock } from 'lucide-react';
import { Link } from 'react-router-dom';

export function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-white/10 bg-[#050505]">
      <div className="mx-auto flex max-w-7xl flex-col-reverse items-center justify-between gap-4 px-4 pb-[max(2rem,calc(1.5rem+env(safe-area-inset-bottom)))] pt-6 sm:flex-row sm:justify-start sm:gap-5 sm:py-8 sm:pl-6 sm:pr-24">
        <div className="flex shrink-0 items-center gap-2.5">
          <a
            href="#top"
            aria-label="Volver arriba"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/5 text-text-dim transition hover:-translate-y-0.5 hover:bg-white/10 hover:text-text"
          >
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          </a>

          <Link
            to="/admin"
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-full border border-white/10 px-4 py-2 text-xs font-medium text-text-dim transition hover:border-white/25 hover:text-text"
          >
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            Admin
          </Link>
        </div>

        <small className="text-center text-sm text-text-dim sm:text-left">
          © {year} MultiPiezas · Santa Cruz, Bolivia. Todos los derechos reservados.
        </small>
      </div>
    </footer>
  );
}
