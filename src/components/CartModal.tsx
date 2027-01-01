import { useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, MessageCircle, X } from 'lucide-react';
import type { PriceTierKey, Product } from '../types/product';
import { formatBs } from '../utils/format';
import { getOptimizedImageUrl } from '../utils/imagekit';
import { getActiveTier } from '../utils/pricing';
import {
  buildMessageWithinLimit,
  buildWhatsappUrl,
  CLIENT_COMMENT_MAX_LENGTH,
  CLIENT_NAME_MAX_LENGTH,
} from '../utils/whatsapp';

interface CartModalProps {
  open: boolean;
  products: Product[];
  selectedIds: string[];
  selectedTier: Record<string, PriceTierKey>;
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
  onToggleProduct,
  onClearCart,
  onClose,
}: CartModalProps) {
  const [clientName, setClientName] = useState('');
  const [clientComment, setClientComment] = useState('');
  const [nameTouched, setNameTouched] = useState(false);
  const [openedNotice, setOpenedNotice] = useState(false);

  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const selectedItems = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    return selectedIds.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p));
  }, [products, selectedIds]);

  const hasItems = selectedItems.length > 0;
  const trimmedName = clientName.trim();
  const isValidName = trimmedName.length >= 2;
  const showNameError = nameTouched && !isValidName;

  const waUrl = useMemo(() => {
    if (!isValidName) return '';
    const msg = buildMessageWithinLimit(trimmedName, clientComment.trim(), selectedItems, selectedTier);
    return buildWhatsappUrl(msg);
  }, [isValidName, trimmedName, clientComment, selectedItems, selectedTier]);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !modalRef.current) return;
      const focusable = Array.from(
        modalRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => el.offsetParent !== null);
      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open) {
      setOpenedNotice(false);
    }
  }, [open]);

  if (!open) return null;

  const title = hasItems ? 'Tu pedido' : 'Consultá por WhatsApp';
  const subtitle = hasItems
    ? 'Verificá las piezas y cotizá por WhatsApp'
    : 'Tu carrito está vacío — dejá tu nombre y contanos qué buscás';
  const sendLabel = hasItems ? 'Enviar pedido' : 'Enviar consulta';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        ref={modalRef}
        className="flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-border bg-surface animate-slide-up sm:rounded-2xl sm:animate-slide-in-up"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 p-5">
          <div>
            <h2 id="cart-modal-title" className="text-xl font-bold text-text">
              {title}
            </h2>
            <p className="mt-0.5 text-sm text-text-muted">{subtitle}</p>
          </div>
          <button
            ref={closeBtnRef}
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
                const tier = getActiveTier(item, selectedTier);
                return (
                  <div
                    key={item.id}
                    className="flex items-center gap-3 rounded-xl border border-white/5 bg-black/30 p-3"
                  >
                    <CartRowThumbnail name={item.name} img={item.img} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-text">{item.name}</p>
                      {item.codigo && (
                        <p className="font-mono text-[11px] text-text-dim">{item.codigo}</p>
                      )}
                      <p className="mt-0.5 text-sm">
                        {tier ? (
                          <>
                            <span className="font-medium text-text-muted">{tier.label} · </span>
                            <span className="font-bold tabular-nums text-primary">
                              {formatBs(tier.amount)}
                            </span>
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
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-text-dim transition hover:bg-white/5 hover:text-red-400"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label htmlFor="clientName" className="mb-1.5 block text-sm font-semibold text-zinc-200">
                Tu nombre <span className="font-bold text-destructive">*</span>
              </label>
              <input
                id="clientName"
                type="text"
                autoComplete="name"
                maxLength={CLIENT_NAME_MAX_LENGTH}
                value={clientName}
                onChange={(e) => {
                  setClientName(e.target.value);
                  if (!nameTouched) setNameTouched(true);
                  if (openedNotice) setOpenedNotice(false);
                }}
                onBlur={() => setNameTouched(true)}
                placeholder="Juan Pérez"
                aria-invalid={showNameError}
                aria-describedby="clientNameError"
                className={`w-full rounded-xl border bg-black/40 px-4 py-2.5 text-base text-text placeholder:text-text-dim transition focus:outline-none focus:ring-2 sm:text-sm ${
                  showNameError
                    ? 'border-destructive focus:ring-destructive/20 animate-shake'
                    : 'border-white/10 focus:border-primary focus:ring-primary/20'
                }`}
              />
              {showNameError && (
                <span id="clientNameError" role="alert" className="mt-1.5 block text-xs font-semibold text-red-400">
                  Por favor, ingresá tu nombre (mínimo 2 caracteres).
                </span>
              )}
            </div>

            <div>
              <label htmlFor="clientComment" className="mb-1.5 block text-sm font-semibold text-zinc-200">
                Comentarios (opcional)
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
                placeholder="Modelo de vehículo, año, consultas, etc."
                className="w-full resize-none rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-base text-text placeholder:text-text-dim transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 sm:text-sm"
              />
            </div>

            {openedNotice && waUrl && (
              <div
                role="status"
                aria-live="polite"
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/10 px-3.5 py-2.5 text-xs text-primary"
              >
                <span>Se abrió WhatsApp en una nueva pestaña. ¿No se abrió?</span>
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold underline hover:text-primary-hover"
                >
                  Abrir enlace directo
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-white/10 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-5">
          {!isValidName && !showNameError && (
            <p className="mb-2.5 text-center text-xs text-text-dim">
              Ingresá tu nombre para habilitar el envío
            </p>
          )}
          <div className="flex items-center gap-3">
            {hasItems && (
              <button
                type="button"
                onClick={() => {
                  onClearCart();
                  onClose();
                }}
                className="min-h-[48px] rounded-xl border border-transparent bg-transparent px-4 py-3 text-sm font-semibold text-text-muted transition hover:bg-white/5 hover:text-text active:scale-[0.98]"
              >
                Limpiar
              </button>
            )}
            {isValidName ? (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => {
                  setNameTouched(true);
                  setOpenedNotice(true);
                }}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-primary-hover active:scale-[0.98]"
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                <span>{sendLabel}</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => setNameTouched(true)}
                className="inline-flex min-h-[48px] flex-1 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary/20 px-4 py-3 text-sm font-bold text-primary/70 transition"
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                <span>{sendLabel}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
