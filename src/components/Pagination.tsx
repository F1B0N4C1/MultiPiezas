import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ currentPage, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav className="mt-10 flex items-center justify-center gap-4" aria-label="Paginación del catálogo">
      <button
        type="button"
        disabled={currentPage <= 1}
        aria-label="Página anterior"
        onClick={() => onPageChange(currentPage - 1)}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-text transition hover:bg-white/10 disabled:cursor-default disabled:opacity-35"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>

      <span className="min-w-36 text-center text-sm tabular-nums text-text-muted" aria-live="polite">
        Página {currentPage} de {totalPages}
      </span>

      <button
        type="button"
        disabled={currentPage >= totalPages}
        aria-label="Página siguiente"
        onClick={() => onPageChange(currentPage + 1)}
        className="flex h-11 w-11 items-center justify-center rounded-full border border-white/10 bg-white/5 text-text transition hover:bg-white/10 disabled:cursor-default disabled:opacity-35"
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>
    </nav>
  );
}
