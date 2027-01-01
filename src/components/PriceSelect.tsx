import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import type { PriceTierKey, Product } from '../types/product';
import { formatBs } from '../utils/format';
import { getActiveTier, getTierEntries } from '../utils/pricing';

interface PriceSelectProps {
  product: Product;
  selectedTier: Record<string, PriceTierKey>;
  onSelectTier: (productId: string, tier: PriceTierKey) => void;
}

interface MenuPosition {
  left: number;
  top: number;
  minWidth: number;
}

export function PriceSelect({ product, selectedTier, onSelectTier }: PriceSelectProps) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<MenuPosition | null>(null);
  const toggleRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const entries = getTierEntries(product.prices).sort((a, b) => b.amount - a.amount);
  const activeTier = getActiveTier(product, selectedTier);
  const chosenKey = selectedTier[product.id];
  const hasChosen = Boolean(chosenKey && entries.some((entry) => entry.key === chosenKey));

  const computePosition = useCallback(() => {
    const toggle = toggleRef.current;
    if (!toggle) return;
    const rect = toggle.getBoundingClientRect();
    const minWidth = Math.max(rect.width, 196);
    const estimatedHeight = entries.length * 40 + 16;

    const left = Math.max(8, Math.min(rect.left, window.innerWidth - minWidth - 8));
    const spaceBelow = window.innerHeight - rect.bottom - 10;
    const shouldFlipUp = spaceBelow < estimatedHeight && rect.top > estimatedHeight + 10;
    const top = shouldFlipUp ? Math.max(8, rect.top - estimatedHeight - 6) : rect.bottom + 6;

    setPos({ left, top, minWidth });
  }, [entries.length]);

  useEffect(() => {
    if (!open) return;
    computePosition();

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
    const onScroll = () => setOpen(false);
    const onResize = () => computePosition();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        toggleRef.current?.focus();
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

  if (entries.length === 0) {
    return (
      <div className="flex w-full items-center justify-center rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-sm font-semibold text-text-muted">
        Consultar
      </div>
    );
  }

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
        className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
          open
            ? 'border-primary bg-primary/10'
            : canChoose
              ? 'border-white/15 bg-white/[0.03] hover:border-primary hover:bg-primary/5'
              : 'cursor-default border-white/10 bg-white/[0.03]'
        }`}
      >
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span
            className={`text-[11px] font-semibold ${
              hasChosen ? 'font-bold text-primary' : 'text-text-muted'
            }`}
          >
            {hasChosen && activeTier ? activeTier.label : entries.length > 1 ? 'Desde' : activeTier?.label}
          </span>
          <span className="truncate text-[15px] font-bold tabular-nums text-text sm:text-base">
            {activeTier ? formatBs(activeTier.amount) : 'Consultar'}
          </span>
        </span>
        {canChoose && (
          <ChevronDown
            className={`h-3.5 w-3.5 shrink-0 text-text-muted transition-transform ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        )}
      </button>

      {open &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            role="listbox"
            aria-label={`Calidades para ${product.name}`}
            style={{ left: pos.left, top: pos.top, minWidth: pos.minWidth }}
            className="fixed z-50 flex flex-col gap-0.5 rounded-xl border border-white/15 bg-surface-elevated p-1.5 shadow-2xl"
          >
            {entries.map((tier) => {
              const isSelected = activeTier?.key === tier.key;
              return (
                <button
                  key={tier.key}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onSelectTier(product.id, tier.key);
                    setOpen(false);
                    toggleRef.current?.focus();
                  }}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                    isSelected
                      ? 'bg-primary/15 font-bold text-primary'
                      : 'text-text-muted hover:bg-white/5 hover:text-text'
                  }`}
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${tier.dotClass}`} aria-hidden="true" />
                  <span className="flex-1">{tier.label}</span>
                  <span className="tabular-nums">{formatBs(tier.amount)}</span>
                </button>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
