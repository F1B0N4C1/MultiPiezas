import { useEffect, useId, useMemo, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Image as ImageIcon,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { getCategoryMeta } from '../../config/constants';
import { toUserErrorMessage } from '../../lib/firestoreErrors';
import { batchImportProducts } from '../../services/productsService';
import type { CsvImportSummary, TierNumberMap } from '../../types/product';
import { parseCatalogCsv } from '../../utils/csvParser';
import { getFocusableElements, lockBodyScroll } from '../../utils/dom';
import { formatBs } from '../../utils/format';

interface CsvImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: () => Promise<void>;
}

function formatTierCompact(map: TierNumberMap): string {
  const parts: string[] = [];
  if (typeof map.genuino === 'number') parts.push(`G: ${formatBs(map.genuino)}`);
  if (typeof map.japones === 'number') parts.push(`J: ${formatBs(map.japones)}`);
  if (typeof map.alternativo === 'number') parts.push(`A: ${formatBs(map.alternativo)}`);
  return parts.length > 0 ? parts.join(' · ') : '—';
}

export function CsvImportModal({ open, onClose, onImported }: CsvImportModalProps) {
  const titleId = useId();
  const fileInputId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const onCloseRef = useRef(onClose);
  const importingRef = useRef(false);

  const [fileName, setFileName] = useState<string>('');
  const [summary, setSummary] = useState<CsvImportSummary | null>(null);
  const [readError, setReadError] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [showSkipped, setShowSkipped] = useState(false);

  onCloseRef.current = onClose;
  importingRef.current = importing;

  useEffect(() => {
    if (!open) return;
    setFileName('');
    setSummary(null);
    setReadError(null);
    setImportError(null);
    setImporting(false);
    setImportedCount(null);
    setDragActive(false);
    setShowSkipped(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const unlockScroll = lockBodyScroll();
    const prevActive = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = window.setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!importingRef.current) {
          event.preventDefault();
          onCloseRef.current();
        }
        return;
      }

      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = getFocusableElements(dialogRef.current);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey) {
          if (document.activeElement === first || !dialogRef.current.contains(document.activeElement)) {
            event.preventDefault();
            last.focus();
          }
        } else if (document.activeElement === last || !dialogRef.current.contains(document.activeElement)) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown);
      unlockScroll();
      prevActive?.focus();
    };
  }, [open]);

  const withCostsCount = useMemo(
    () => (summary ? summary.valid.filter((row) => row.hasCosts).length : 0),
    [summary]
  );

  const previewRows = useMemo(() => (summary ? summary.valid.slice(0, 8) : []), [summary]);

  if (!open) return null;

  const processFile = async (file: File) => {
    setReadError(null);
    setImportError(null);
    setImportedCount(null);
    setShowSkipped(false);

    if (!file.name.toLowerCase().endsWith('.csv') && file.type && !file.type.includes('csv') && !file.type.includes('text')) {
      setReadError('Elegí un archivo con extensión .csv exportado de tu planilla.');
      setSummary(null);
      setFileName('');
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseCatalogCsv(text);
      setFileName(file.name);
      setSummary(parsed);
      if (parsed.valid.length === 0 && parsed.skipped.length === 0) {
        setReadError('El archivo no contiene filas válidas para importar. Revisá que tenga encabezados y datos.');
      }
    } catch {
      setReadError('No pudimos leer el archivo CSV. Verificá que no esté dañado e intentá de nuevo.');
      setSummary(null);
      setFileName('');
    }
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragActive(false);
    const file = event.dataTransfer.files?.[0];
    if (file) {
      void processFile(file);
    }
  };

  const handleConfirmImport = async () => {
    if (!summary || summary.valid.length === 0 || importing) return;
    setImporting(true);
    setImportError(null);
    let partialCount = 0;
    try {
      const count = await batchImportProducts(summary.valid, (committed) => {
        partialCount = committed;
      });
      setImportedCount(count);
      await onImported();
    } catch (err: unknown) {
      if (partialCount > 0) {
        try {
          await onImported();
        } catch {
          // Conserva el mensaje de error principal del lote parcial.
        }
      }
      setImportError(
        toUserErrorMessage(err, 'Ocurrió un error al importar el catálogo. Intentá nuevamente.')
      );
    } finally {
      setImporting(false);
    }
  };

  const handleResetFile = () => {
    setFileName('');
    setSummary(null);
    setReadError(null);
    setImportError(null);
    setImportedCount(null);
    setShowSkipped(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6 animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !importing) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[92dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl animate-scale-in"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-text sm:text-xl">
              Importar repuestos desde CSV
            </h2>
            <p className="mt-0.5 text-xs text-text-muted sm:text-sm">
              Subí la exportación de tu planilla <span className="font-medium text-text">InventarioMP</span> para crear o actualizar repuestos sin duplicados.
            </p>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            disabled={importing}
            aria-label="Cerrar importador"
            className="rounded-lg p-1.5 text-text-muted transition hover:bg-surface-elevated hover:text-text disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6">
          {importedCount !== null ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-primary/30 bg-primary/10 px-6 py-10 text-center">
              <CheckCircle2 className="h-12 w-12 text-primary" />
              <h3 className="mt-3 text-lg font-bold text-text">¡Importación completada!</h3>
              <p className="mt-1.5 max-w-md text-sm text-text-muted">
                Se cargaron o actualizaron <span className="font-semibold text-primary">{importedCount}</span> repuestos en tu catálogo.
                {withCostsCount > 0 ? ` ${withCostsCount} incluyeron costos privados.` : ''}
              </p>
            </div>
          ) : (
            <>
              {/* File picker / Dropzone */}
              <label
                htmlFor={fileInputId}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={handleDrop}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-7 text-center transition ${
                  dragActive
                    ? 'border-primary bg-primary/10'
                    : 'border-border bg-bg hover:border-text-dim hover:bg-surface-elevated/60'
                }`}
              >
                <div className="rounded-xl bg-surface-elevated p-3 text-primary">
                  {fileName ? <FileSpreadsheet className="h-6 w-6" /> : <Upload className="h-6 w-6" />}
                </div>
                <div>
                  <p className="text-sm font-semibold text-text">
                    {fileName ? fileName : 'Elegí o arrastrá tu archivo .csv acá'}
                  </p>
                  <p className="mt-1 text-xs text-text-dim">
                    Columnas esperadas: <span className="font-mono text-text-muted">id, name, cat, subcat, genuino, japones, alternativo, img, desc, codigo</span>
                  </p>
                  <p className="mt-0.5 text-xs text-text-dim">
                    Opcionales privadas: <span className="font-mono text-text-muted">cost_genuino, cost_japones, cost_alternativo, cost_notes</span>
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  id={fileInputId}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileChange}
                  disabled={importing}
                  className="sr-only"
                />
              </label>

              {readError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3 text-sm text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{readError}</span>
                </div>
              )}

              {importError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3 text-sm text-red-300"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{importError}</span>
                </div>
              )}

              {summary && (
                <>
                  {/* Summary metrics */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-border bg-bg p-3.5">
                      <p className="text-xs text-text-muted">Válidos para importar</p>
                      <p className="mt-1 text-2xl font-bold text-primary">{summary.valid.length}</p>
                    </div>
                    <div className="rounded-xl border border-border bg-bg p-3.5">
                      <p className="text-xs text-text-muted">Filas omitidas</p>
                      <p className={`mt-1 text-2xl font-bold ${summary.skipped.length > 0 ? 'text-amber' : 'text-text'}`}>
                        {summary.skipped.length}
                      </p>
                    </div>
                    <div className="rounded-xl border border-border bg-bg p-3.5">
                      <p className="text-xs text-text-muted">Con costos privados</p>
                      <p className="mt-1 text-2xl font-bold text-text">{withCostsCount}</p>
                    </div>
                  </div>

                  {/* Skipped rows details */}
                  {summary.skipped.length > 0 && (
                    <div className="rounded-xl border border-amber/30 bg-amber/10">
                      <button
                        type="button"
                        onClick={() => setShowSkipped((prev) => !prev)}
                        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-xs font-semibold text-amber"
                      >
                        <span className="inline-flex items-center gap-2">
                          <AlertTriangle className="h-4 w-4" />
                          Ver {summary.skipped.length} {summary.skipped.length === 1 ? 'fila omitida' : 'filas omitidas'}
                        </span>
                        {showSkipped ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      </button>
                      {showSkipped && (
                        <ul className="max-h-36 space-y-1 overflow-y-auto border-t border-amber/20 px-4 py-2.5 text-xs text-text-muted">
                          {summary.skipped.map((item) => (
                            <li key={`${item.rowNumber}-${item.reason}`} className="flex items-center justify-between gap-3">
                              <span className="font-mono text-amber">Fila {item.rowNumber}</span>
                              <span className="truncate">{item.reason}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Compact preview table */}
                  {previewRows.length > 0 && (
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                          Vista previa ({Math.min(8, summary.valid.length)} de {summary.valid.length})
                        </h3>
                        <button
                          type="button"
                          onClick={handleResetFile}
                          disabled={importing}
                          className="text-xs font-medium text-text-dim transition hover:text-text disabled:opacity-50"
                        >
                          Cambiar archivo
                        </button>
                      </div>

                      <div className="overflow-x-auto rounded-xl border border-border bg-bg">
                        <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                          <thead>
                            <tr className="border-b border-border bg-surface-elevated text-text-muted">
                              <th className="px-3 py-2.5 font-semibold">Fila / ID</th>
                              <th className="px-3 py-2.5 font-semibold">Repuesto</th>
                              <th className="px-3 py-2.5 font-semibold">Categoría</th>
                              <th className="px-3 py-2.5 font-semibold">Precios venta</th>
                              <th className="px-3 py-2.5 font-semibold">Costos</th>
                              <th className="px-3 py-2.5 text-center font-semibold">Img</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-border">
                            {previewRows.map((row) => {
                              const meta = getCategoryMeta(row.product.cat);
                              const hasNumericCost = Object.keys(row.cost.costs).length > 0;
                              const hasNotes = row.cost.notes.length > 0;
                              return (
                                <tr key={`${row.rowNumber}-${row.docId}`} className="hover:bg-surface/60">
                                  <td className="px-3 py-2.5 align-top font-mono text-[11px] text-text-dim">
                                    <div>F{row.rowNumber}</div>
                                    <div className="text-text-muted">{row.docId}</div>
                                  </td>
                                  <td className="px-3 py-2.5 align-top">
                                    <div className="max-w-[210px] truncate font-medium text-text">
                                      {row.product.name}
                                    </div>
                                    {row.product.codigo && (
                                      <div className="font-mono text-[11px] text-text-dim">{row.product.codigo}</div>
                                    )}
                                  </td>
                                  <td className="px-3 py-2.5 align-top">
                                    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}>
                                      {meta.shortLabel}
                                    </span>
                                    <div className="mt-1 text-[11px] text-text-muted">{row.product.subcat}</div>
                                  </td>
                                  <td className="px-3 py-2.5 align-top font-medium text-text">
                                    {formatTierCompact(row.product.prices)}
                                  </td>
                                  <td className="px-3 py-2.5 align-top text-amber">
                                    {hasNumericCost ? (
                                      <>
                                        {formatTierCompact(row.cost.costs)}
                                        {hasNotes ? ' · Nota' : ''}
                                      </>
                                    ) : hasNotes ? (
                                      'Solo nota'
                                    ) : (
                                      <span className="text-text-dim">—</span>
                                    )}
                                  </td>
                                  <td className="px-3 py-2.5 text-center align-top">
                                    {row.product.img ? (
                                      <ImageIcon className="mx-auto h-4 w-4 text-primary" aria-label="Con imagen" />
                                    ) : (
                                      <span className="text-text-dim">—</span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-border bg-surface px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-3.5">
          {importedCount !== null ? (
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-primary-hover"
            >
              Listo
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={onClose}
                disabled={importing}
                className="rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-sm font-medium text-text transition hover:border-text-dim disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  void handleConfirmImport();
                }}
                disabled={!summary || summary.valid.length === 0 || importing}
                className="inline-flex min-w-[170px] items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:opacity-50"
              >
                {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                {importing
                  ? 'Importando…'
                  : summary && summary.valid.length > 0
                    ? `Importar ${summary.valid.length} repuestos`
                    : 'Confirmar importación'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
