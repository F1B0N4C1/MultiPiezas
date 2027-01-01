import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems?: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
}

export function Pagination({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}: PaginationProps) {
  if (totalPages <= 1) return null;

  const hasRange = typeof totalItems === 'number' && typeof pageSize === 'number' && totalItems > 0;
  const startItem = hasRange ? (currentPage - 1) * pageSize + 1 : 0;
  const endItem = hasRange ? Math.min(currentPage * pageSize, totalItems) : 0;

  return (
    <nav className="mt-10 flex flex-col items-center justify-center gap-2" aria-label="Paginación del catálogo">
      <div className="flex items-center justify-center gap-4">
        <button
          type="button"
          disabled={currentPage <= 1}
          aria-label="Página anterior"
          onClick={() => onPageChange(currentPage - 1)}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-surface text-text transition hover:border-white/25 hover:bg-surface-elevated disabled:cursor-default disabled:border-white/10 disabled:bg-white/[0.03] disabled:text-text-dim disabled:opacity-60"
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
          className="flex h-11 w-11 items-center justify-center rounded-full border border-white/15 bg-surface text-text transition hover:border-white/25 hover:bg-surface-elevated disabled:cursor-default disabled:border-white/10 disabled:bg-white/[0.03] disabled:text-text-dim disabled:opacity-60"
        >
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      {hasRange && (
        <p className="text-xs tabular-nums text-text-dim">
          Mostrando {startItem}–{endItem} de {totalItems} repuestos
        </p>
      )}
    </nav>
  );
}
