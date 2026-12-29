import { useEffect, useMemo, useRef, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import type { PriceTierKey, Product } from '../types/product';
import { formatBs } from '../utils/format';
import { getOptimizedImageUrl } from '../utils/imagekit';
import { getActiveTier } from '../utils/pricing';
import { openWhatsappMessage } from '../utils/whatsapp';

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
  const [failed, setFailed] = useState(false);
  const src = getOptimizedImageUrl(img, { width: 120, quality: 70 });

  if (!src || failed) {
    return (
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-white/5 text-lg font-bold text-text-dim">
        {name.charAt(0).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      width={56}
      height={56}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-14 w-14 shrink-0 rounded-lg object-cover"
    />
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
  const [confirmLabel, setConfirmLabel] = useState<string | null>(null);

  const modalRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const selectedItems = useMemo(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    return selectedIds.map((id) => byId.get(id)).filter((p): p is Product => Boolean(p));
  }, [products, selectedIds]);

  const hasItems = selectedItems.length > 0;
  const isValidName = clientName.trim().length >= 2;
  const showNameError = nameTouched && !isValidName;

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
    if (!confirmLabel) return;
    const timer = window.setTimeout(() => setConfirmLabel(null), 2500);
    return () => window.clearTimeout(timer);
  }, [confirmLabel]);

  if (!open) return null;

  const title = hasItems ? 'Tu pedido' : 'Consultá por WhatsApp';
  const subtitle = hasItems
    ? 'Verificá las piezas y cotizá por WhatsApp'
    : 'Tu carrito está vacío — dejá tu nombre y contanos qué buscás';
  const sendLabel = hasItems ? 'Enviar pedido' : 'Enviar consulta';

  const handleSend = () => {
    setNameTouched(true);
    if (!isValidName) return;
    openWhatsappMessage(clientName.trim(), clientComment.trim(), selectedItems, selectedTier);
    setConfirmLabel(hasItems ? '✓ Pedido enviado' : '✓ Consulta enviada');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div
        ref={modalRef}
        className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-surface animate-slide-in-up"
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
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/5 text-text transition hover:bg-white/10"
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
                      <p className="mt-0.5 text-sm font-bold text-primary">
                        {tier ? `${tier.label} · ${formatBs(tier.amount)}` : 'Consultar'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleProduct(item.id)}
                      aria-label={`Quitar ${item.name}`}
                      className="rounded-lg p-2 text-text-dim transition hover:bg-white/5 hover:text-red-400"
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
                value={clientName}
                onChange={(e) => {
                  setClientName(e.target.value);
                  if (!nameTouched) setNameTouched(true);
                }}
                onBlur={() => setNameTouched(true)}
                placeholder="Juan Pérez"
                aria-invalid={showNameError}
                aria-describedby="clientNameError"
                className={`w-full rounded-xl border bg-black/40 px-4 py-2.5 text-sm text-text placeholder:text-text-dim transition focus:outline-none focus:ring-2 ${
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
                value={clientComment}
                onChange={(e) => setClientComment(e.target.value)}
                placeholder="Modelo de vehículo, año, consultas, etc."
                className="w-full resize-none rounded-xl border border-white/10 bg-black/40 px-4 py-2.5 text-sm text-text placeholder:text-text-dim transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
        </div>

        <div className="flex gap-3 border-t border-white/10 p-5">
          {hasItems && (
            <button
              type="button"
              onClick={() => {
                onClearCart();
                onClose();
              }}
              className="flex-1 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-semibold text-text transition hover:bg-white/10 active:scale-[0.98]"
            >
              Limpiar
            </button>
          )}
          <button
            type="button"
            disabled={!isValidName}
            onClick={handleSend}
            className="inline-flex flex-[1.5] items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-zinc-950 transition hover:bg-primary-hover active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-zinc-700 disabled:text-zinc-400"
          >
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
            <span aria-live="polite">{confirmLabel ?? sendLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
