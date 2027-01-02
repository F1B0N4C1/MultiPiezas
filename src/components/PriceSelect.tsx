import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, X } from 'lucide-react';
import type { PriceTierKey, Product } from '../types/product';
import { getFocusableElements, lockBodyScroll } from '../utils/dom';
import { formatBs } from '../utils/format';
import { getActiveTier, getTierEntries } from '../utils/pricing';

interface PriceSelectProps {
  product: Product;
  selectedTier: Record<string, PriceTierKey>;
  onSelectTier: (productId: string, tier: PriceTierKey) => void;
  onEnsureSelected?: (productId: string) => void;
}

interface MenuPosition {
  left: number;
  top: number;
  minWidth: number;
}

const MOBILE_MEDIA = '(max-width: 639px)';
const SCROLL_CLOSE_THRESHOLD_PX = 16;

export function PriceSelect({
  product,
  selectedTier,
  onSelectTier,
  onEnsureSelected,
}: PriceSelectProps) {
  const [open, setOpen] = useState(false);
  const [isMobile, setIsMobile] = useState(
    () => typeof window !== 'undefined' && window.matchMedia(MOBILE_MEDIA).matches
  );
  const [pos, setPos] = useState<MenuPosition | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const scrollStartYRef = useRef(0);
  const isMobileRef = useRef(isMobile);

  isMobileRef.current = isMobile;

  const entries = getTierEntries(product.prices).sort((a, b) => b.amount - a.amount);
  const activeTier = getActiveTier(product, selectedTier);
  const chosenKey = selectedTier[product.id];
  const hasChosen = Boolean(chosenKey && entries.some((entry) => entry.key === chosenKey));

  const subtitleParts: string[] = [];
  if (product.codigo) subtitleParts.push(`Cód: ${product.codigo}`);
  if (product.desc) subtitleParts.push(product.desc);
  const sheetSubtitle = subtitleParts.join(' · ');

  const computePosition = useCallback(() => {
    const toggle = toggleRef.current;
    if (!toggle) return;
    const rect = toggle.getBoundingClientRect();
    const minWidth = Math.max(rect.width, 196);
    const estimatedHeight = entries.length * 44 + 16;

    const left = Math.max(8, Math.min(rect.left, window.innerWidth - minWidth - 8));
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const shouldFlipUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight + 10;
    const top = shouldFlipUp ? Math.max(8, rect.top - estimatedHeight - 6) : rect.bottom + 6;

    setPos({ left, top, minWidth });
  }, [entries.length]);

  useEffect(() => {
    const mq = window.matchMedia(MOBILE_MEDIA);
    setIsMobile(mq.matches);
    const onMqChange = (e: MediaQueryListEvent) => setIsMobile(e.matches);
    mq.addEventListener('change', onMqChange);
    return () => mq.removeEventListener('change', onMqChange);
  }, []);

  useEffect(() => {
    if (!open || !isMobile) return;
    return lockBodyScroll();
  }, [open, isMobile]);

  useEffect(() => {
    if (!open) return;
    if (!isMobile) {
      computePosition();
    }
    const timer = window.setTimeout(() => {
      if (!menuRef.current) return;
      const selected = menuRef.current.querySelector<HTMLElement>('[role="option"][aria-selected="true"]');
      const firstOption = menuRef.current.querySelector<HTMLElement>('[role="option"]');
      (selected ?? firstOption ?? menuRef.current).focus();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open, isMobile, computePosition]);

  useEffect(() => {
    if (!open) return;
    scrollStartYRef.current = window.scrollY;

    const onClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        menuRef.current &&
        !menuRef.current.contains(target) &&
        toggleRef.current &&
        !toggleRef.current.contains(target)
      ) {
        setOpen(false);
      }
    };
    const onScroll = () => {
      if (isMobileRef.current) return;
      if (Math.abs(window.scrollY - scrollStartYRef.current) > SCROLL_CLOSE_THRESHOLD_PX) {
        setOpen(false);
      }
    };
    const onResize = () => {
      if (!isMobileRef.current) computePosition();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
        return;
      }
      if (!menuRef.current) return;

      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const options = Array.from(
          menuRef.current.querySelectorAll<HTMLElement>('[role="option"]')
        );
        if (options.length === 0) return;
        e.preventDefault();
        const currentIndex = options.indexOf(document.activeElement as HTMLElement);
        const nextIndex =
          e.key === 'ArrowDown'
            ? currentIndex === -1
              ? 0
              : (currentIndex + 1) % options.length
            : currentIndex === -1
              ? options.length - 1
              : (currentIndex - 1 + options.length) % options.length;
        options[nextIndex]?.focus();
        return;
      }

      if (e.key === 'Tab' && isMobileRef.current) {
        const focusable = getFocusableElements(menuRef.current);
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !menuRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !menuRef.current.contains(document.activeElement)
        ) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('mousedown', onClickOutside);
    window.addEventListener('scroll', onScroll, { passive: true, capture: true });
    window.addEventListener('resize', onResize);
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('mousedown', onClickOutside);
      window.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('resize', onResize);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, computePosition]);

  const handleClose = () => {
    setOpen(false);
    toggleRef.current?.focus();
  };

  const handleChooseTier = (tierKey: PriceTierKey) => {
    onSelectTier(product.id, tierKey);
    onEnsureSelected?.(product.id);
    setOpen(false);
    toggleRef.current?.focus();
  };

  if (entries.length === 0) {
    return (
      <div className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm font-semibold text-text-muted">
        Consultar
      </div>
    );
  }

  const resolvedTier = activeTier ?? entries[0];
  const canChoose = entries.length > 1;

  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        disabled={!canChoose}
        aria-haspopup={canChoose ? 'listbox' : undefined}
        aria-expanded={canChoose ? open : undefined}
        onClick={() => {
          if (canChoose) setOpen((prev) => !prev);
        }}
        className={`flex min-h-[44px] w-full items-center justify-between gap-1.5 rounded-xl border px-2.5 py-2 text-left transition sm:px-3 ${
          open
            ? 'border-primary bg-primary/10'
            : canChoose
              ? 'border-white/15 bg-white/[0.03] hover:border-primary hover:bg-primary/5'
              : 'cursor-default border-white/10 bg-white/[0.03]'
        }`}
      >
        <span className="flex min-w-0 flex-col items-start gap-0 sm:flex-row sm:items-baseline sm:gap-1.5">
          <span
            className={`text-[10px] leading-tight sm:text-[11px] ${
              hasChosen ? 'font-bold text-primary' : 'font-semibold text-text-muted'
            }`}
          >
            {hasChosen
              ? resolvedTier.label
              : entries.length > 1
                ? 'Desde'
                : resolvedTier.label}
          </span>
          <span className="truncate text-[14px] font-bold leading-tight tabular-nums text-white sm:text-base">
            {formatBs(resolvedTier.amount)}
          </span>
        </span>
        {canChoose && (
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-text-muted transition-transform sm:h-3.5 sm:w-3.5 ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        )}
      </button>

      {open &&
        (isMobile
          ? createPortal(
              <div className="fixed inset-0 z-50 flex items-end bg-black/70 backdrop-blur-xs">
                <div
                  ref={menuRef}
                  tabIndex={-1}
                  role="dialog"
                  aria-modal="true"
                  aria-label={`Elegir calidad para ${product.name}`}
                  className="w-full rounded-t-2xl border-t border-white/15 bg-surface-elevated p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] outline-none shadow-2xl animate-slide-up"
                >
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">
                        Elegí calidad
                      </p>
                      <p className="truncate text-sm font-bold text-text">{product.name}</p>
                      {sheetSubtitle && (
                        <p className="mt-0.5 line-clamp-1 text-xs text-text-muted">
                          {sheetSubtitle}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleClose}
                      aria-label="Cerrar selector de calidad"
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white/5 text-text"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div
                    role="listbox"
                    aria-label={`Calidades para ${product.name}`}
                    className="flex flex-col gap-1.5"
                  >
                    {entries.map((tier) => {
                      const isSelected = resolvedTier.key === tier.key;
                      return (
                        <button
                          key={tier.key}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleChooseTier(tier.key)}
                          className={`flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-base transition ${
                            isSelected
                              ? 'border-white/25 bg-white/10 font-bold text-white'
                              : 'border-white/10 bg-black/20 text-text-muted'
                          }`}
                        >
                          <span
                            className={`h-2.5 w-2.5 shrink-0 rounded-full ${tier.dotClass}`}
                            aria-hidden="true"
                          />
                          <span className="flex-1">{tier.label}</span>
                          <span className="font-bold tabular-nums">{formatBs(tier.amount)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>,
              document.body
            )
          : pos &&
            createPortal(
              <div
                ref={menuRef}
                role="listbox"
                aria-label={`Calidades para ${product.name}`}
                style={{ left: pos.left, top: pos.top, minWidth: pos.minWidth }}
                className="fixed z-50 flex flex-col gap-0.5 rounded-xl border border-white/15 bg-surface-elevated p-1.5 shadow-2xl"
              >
                {entries.map((tier) => {
                  const isSelected = resolvedTier.key === tier.key;
                  return (
                    <button
                      key={tier.key}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => handleChooseTier(tier.key)}
                      className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                        isSelected
                          ? 'bg-white/10 font-bold text-white'
                          : 'text-text-muted hover:bg-white/5 hover:text-text'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${tier.dotClass}`}
                        aria-hidden="true"
                      />
                      <span className="flex-1">{tier.label}</span>
                      <span className="tabular-nums">{formatBs(tier.amount)}</span>
                    </button>
                  );
                })}
              </div>,
              document.body
            ))}
    </>
  );
}
