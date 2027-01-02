import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Copy, ExternalLink, MessageCircle, Minus, Plus, X } from 'lucide-react';
import { MAX_QUANTITY } from '../hooks/useCart';
import type { PriceTierKey, Product } from '../types/product';
import { getFocusableElements, lockBodyScroll } from '../utils/dom';
import { formatBs } from '../utils/format';
import { getOptimizedImageUrl } from '../utils/imagekit';
import { getActiveTier, getTierEntries } from '../utils/pricing';
import {
  buildMessageWithMeta,
  buildWhatsappUrl,
  CLIENT_COMMENT_MAX_LENGTH,
  CLIENT_NAME_MAX_LENGTH,
} from '../utils/whatsapp';

interface CartModalProps {
  open: boolean;
  products: Product[];
  selectedIds: string[];
  selectedTier: Record<string, PriceTierKey>;
  quantities: Record<string, number>;
  onSelectTier: (id: string, tier: PriceTierKey) => void;
  onSetQuantity: (id: string, qty: number) => void;
  onToggleProduct: (id: string) => void;
  onClearCart: () => void;
  onClose: () => void;
}

function CartRowThumbnail({ name, img }: { name: string; img: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const src = getOptimizedImageUrl(img, { width: 120, quality: 70 });

  if (!src || failedSrc === src) {
    return (
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-white/5 text-lg font-bold text-text-dim">
        {name.charAt(0).toUpperCase()}
      </div>
    );
  }

  return (
    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white p-0.5 ring-1 ring-white/10">
      <img
        src={src}
        alt={name}
        width={56}
        height={56}
        loading="lazy"
        onError={() => setFailedSrc(src)}
        className="h-full w-full rounded-[6px] object-cover"
      />
    </div>
  );
}

export function CartModal({
  open,
  products,
  selectedIds,
  selectedTier,
  quantities,
  onSelectTier,
  onSetQuantity,
  onToggleProduct,
  onClearCart,
  onClose,
}: CartModalProps) {
  const [clientName, setClientName] = useState('');
  const [clientComment, setClientComment] = useState('');
  const [openedNotice, setOpenedNotice] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const modalRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  onCloseRef.current = onClose;

  const selectedItems = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    return selectedIds.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p));
  }, [products, selectedIds]);

  const hasItems = selectedItems.length > 0;

  const { estimatedTotal, consultCount } = useMemo(() => {
    let total = 0;
    let consult = 0;
    for (const item of selectedItems) {
      const qty = Math.max(1, quantities[item.id] ?? 1);
      const tier = getActiveTier(item, selectedTier);
      if (tier && tier.amount > 0) {
        total += tier.amount * qty;
      } else {
        consult += qty;
      }
    }
    return {
      estimatedTotal: Math.round(total * 100) / 100,
      consultCount: consult,
    };
  }, [selectedItems, selectedTier, quantities]);

  const {
    message: waMessage,
    pricesOmittedForLength,
    commentTruncatedOrOmitted,
  } = useMemo(
    () =>
      buildMessageWithMeta(
        clientName.trim(),
        clientComment.trim(),
        selectedItems,
        selectedTier,
        quantities
      ),
    [clientName, clientComment, selectedItems, selectedTier, quantities]
  );

  const waUrl = useMemo(() => buildWhatsappUrl(waMessage), [waMessage]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const unlockScroll = lockBodyScroll();
    modalRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !modalRef.current) return;
      const focusable = getFocusableElements(modalRef.current);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey) {
        if (
          document.activeElement === first ||
          document.activeElement === modalRef.current ||
          !modalRef.current.contains(document.activeElement)
        ) {
          e.preventDefault();
          last.focus();
        }
      } else if (
        document.activeElement === last ||
        !modalRef.current.contains(document.activeElement)
      ) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      unlockScroll();
      document.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open]);

  useEffect(() => {
    if (!open) {
      setOpenedNotice(false);
      setConfirmClear(false);
      setCopied(false);
      setCopyError(false);
    }
  }, [open]);

  useEffect(() => {
    if (!confirmClear) return;
    const timer = window.setTimeout(() => setConfirmClear(false), 3000);
    return () => window.clearTimeout(timer);
  }, [confirmClear]);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (!open) return null;

  const title = hasItems ? 'Tu pedido' : 'Consultá por WhatsApp';
  const subtitle = hasItems
    ? 'Ajustá cantidades o calidades y cotizá al instante'
    : 'Tu carrito está vacío — escribinos qué repuesto buscás';
  const sendLabel = hasItems ? 'Enviar pedido' : 'Enviar consulta';

  const handleCopyMessage = async () => {
    setCopyError(false);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(waMessage);
        setCopied(true);
        return;
      }
    } catch {
      // Intenta fallback legacy.
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = waMessage;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      textarea.style.pointerEvents = 'none';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      if (ok) {
        setCopied(true);
        return;
      }
    } catch {
      // Ambos métodos fallaron.
    }
    setCopied(false);
    setCopyError(true);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[60] flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        ref={modalRef}
        tabIndex={-1}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-border bg-surface outline-none animate-slide-up sm:rounded-2xl sm:animate-slide-in-up"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
          <div>
            <h2 id="cart-modal-title" className="text-xl font-bold text-text">
              {title}
            </h2>
            <p className="mt-0.5 text-sm text-text-muted">{subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar modal"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/5 text-text transition hover:bg-white/10"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="overflow-y-auto p-5">
          {hasItems && (
            <div className="mb-5 flex flex-col gap-3">
              {selectedItems.map((item) => {
                const entries = getTierEntries(item.prices).sort((a, b) => b.amount - a.amount);
                const tier = getActiveTier(item, selectedTier);
                const qty = Math.max(1, quantities[item.id] ?? 1);
                const subtotal = tier ? Math.round(tier.amount * qty * 100) / 100 : 0;

                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-white/5 bg-black/30 p-3"
                  >
                    <div className="flex items-start gap-3">
                      <CartRowThumbnail name={item.name} img={item.img} />
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-2 text-sm font-semibold leading-snug text-text">
                          {item.name}
                        </p>
                        {item.codigo && (
                          <p className="mt-0.5 font-mono text-[11px] text-text-dim">{item.codigo}</p>
                        )}
                        <p className="mt-1 text-sm tabular-nums">
                          {tier ? (
                            <>
                              <span className="font-medium text-text-muted">
                                {entries.length <= 1 ? `${tier.label} · ` : ''}
                              </span>
                              <span className="font-bold tabular-nums text-primary">
                                {formatBs(tier.amount)}
                              </span>
                              {qty > 1 && (
                                <span className="ml-1.5 text-xs font-semibold tabular-nums text-text-muted">
                                  (Subtotal {formatBs(subtotal)})
                                </span>
                              )}
                            </>
                          ) : (
                            <span className="font-semibold text-text-muted">Consultar</span>
                          )}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleProduct(item.id)}
                        aria-label={`Quitar ${item.name}`}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-text-dim transition hover:bg-white/5 hover:text-red-400"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2.5">
                      {entries.length > 1 && tier ? (
                        <div className="relative min-w-[140px] flex-1 sm:max-w-[190px]">
                          <select
                            value={tier.key}
                            aria-label={`Calidad de ${item.name}`}
                            onChange={(e) => onSelectTier(item.id, e.target.value as PriceTierKey)}
                            className="min-h-[38px] w-full cursor-pointer appearance-none rounded-lg border border-white/15 bg-surface py-1.5 pl-3 pr-8 text-base font-medium text-text transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/50 sm:text-xs"
                          >
                            {entries.map((opt) => (
                              <option key={opt.key} value={opt.key}>
                                {opt.label} — {formatBs(opt.amount)}
                              </option>
                            ))}
                          </select>
                          <ChevronDown
                            className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted"
                            aria-hidden="true"
                          />
                        </div>
                      ) : (
                        <span className="text-xs text-text-dim">
                          {tier ? tier.label : 'Precio a confirmar'}
                        </span>
                      )}

                      <div
                        className="inline-flex items-center rounded-lg border border-white/15 bg-surface"
                        role="group"
                        aria-label={`Cantidad de ${item.name}`}
                      >
                        <button
                          type="button"
                          disabled={qty <= 1}
                          onClick={() => onSetQuantity(item.id, qty - 1)}
                          aria-label={`Disminuir cantidad de ${item.name}`}
                          className="flex h-9 w-9 items-center justify-center text-text transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span
                          className="min-w-8 text-center text-sm font-bold tabular-nums text-white"
                          aria-live="polite"
                        >
                          {qty}
                        </span>
                        <button
                          type="button"
                          disabled={qty >= MAX_QUANTITY}
                          onClick={() => onSetQuantity(item.id, qty + 1)}
                          aria-label={`Aumentar cantidad de ${item.name}`}
                          className="flex h-9 w-9 items-center justify-center text-text transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-35"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="clientName" className="mb-1.5 block text-sm font-semibold text-zinc-200">
                Tu nombre <span className="font-normal text-text-dim">(opcional)</span>
              </label>
              <input
                id="clientName"
                type="text"
                autoComplete="name"
                maxLength={CLIENT_NAME_MAX_LENGTH}
                value={clientName}
                onChange={(e) => {
                  setClientName(e.target.value);
                  if (openedNotice) setOpenedNotice(false);
                }}
                placeholder="Juan Pérez"
                className="w-full rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-base text-text placeholder:text-text-dim transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/50 sm:text-sm"
              />
            </div>

            <div>
              <label htmlFor="clientComment" className="mb-1.5 block text-sm font-semibold text-zinc-200">
                Comentarios <span className="font-normal text-text-dim">(opcional)</span>
              </label>
              <textarea
                id="clientComment"
                rows={3}
                maxLength={CLIENT_COMMENT_MAX_LENGTH}
                value={clientComment}
                onChange={(e) => {
                  setClientComment(e.target.value);
                  if (openedNotice) setOpenedNotice(false);
                }}
                placeholder="Vehículo, año o consultas"
                className="w-full resize-none rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-base text-text placeholder:text-text-dim transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/50 sm:text-sm"
              />
            </div>

            {(pricesOmittedForLength || commentTruncatedOrOmitted) && (
              <p className="rounded-xl border border-amber/30 bg-amber/10 px-3.5 py-2 text-xs text-amber-200">
                {pricesOmittedForLength
                  ? 'Tu pedido es muy largo: resumimos el mensaje sin precios para que entre completo en WhatsApp.'
                  : 'Tu comentario era muy largo y se recortó para que el mensaje entre completo en WhatsApp.'}
              </p>
            )}

            {openedNotice && (
              <div
                role="status"
                aria-live="polite"
                className="space-y-2 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs text-primary"
              >
                <p>¿No se abrió WhatsApp? Podés abrir el enlace o copiar el mensaje.</p>
                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[36px] items-center gap-1 font-semibold underline hover:text-primary-hover"
                  >
                    Abrir enlace directo
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      void handleCopyMessage();
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-primary/30 bg-surface px-3 py-1 font-semibold text-text transition hover:bg-surface-elevated"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        ¡Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Copiar mensaje
                      </>
                    )}
                  </button>
                </div>
                {copyError && (
                  <p className="text-amber-200">
                    No pudimos copiarlo automáticamente. Usá &ldquo;Abrir enlace directo&rdquo;.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-white/10 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5">
          {hasItems && (
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 text-sm">
              <span className="text-text-muted">Total referencial:</span>
              <span className="font-bold tabular-nums text-white">
                {estimatedTotal > 0 ? formatBs(estimatedTotal) : 'Consultar'}
                {estimatedTotal > 0 && consultCount > 0 && (
                  <span className="ml-1.5 text-xs font-medium text-text-muted">
                    + {consultCount} a consultar
                  </span>
                )}
              </span>
            </div>
          )}

          <div className="flex items-center gap-3">
            {hasItems && (
              <button
                type="button"
                onClick={() => {
                  if (!confirmClear) {
                    setConfirmClear(true);
                    return;
                  }
                  onClearCart();
                  setConfirmClear(false);
                  onClose();
                }}
                className={`min-h-[48px] rounded-xl px-4 py-3 text-sm font-semibold transition active:scale-[0.98] ${
                  confirmClear
                    ? 'border border-destructive/50 bg-destructive/20 text-red-300'
                    : 'border border-transparent bg-transparent text-text-muted hover:bg-white/5 hover:text-text'
                }`}
              >
                {confirmClear ? '¿Confirmar?' : 'Limpiar'}
              </button>
            )}
            <a
              href={waUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setOpenedNotice(true)}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-primary-hover focus-visible:outline-white active:scale-[0.98]"
            >
              <MessageCircle className="h-5 w-5" aria-hidden="true" />
              <span>{sendLabel}</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
