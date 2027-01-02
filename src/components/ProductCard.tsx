import { useState } from 'react';
import { Check, Plus, Wrench } from 'lucide-react';
import { getCategoryMeta } from '../config/constants';
import type { PriceTierKey, Product } from '../types/product';
import { getOptimizedImageUrl } from '../utils/imagekit';
import { PriceSelect } from './PriceSelect';

interface ProductCardProps {
  product: Product;
  isSelected: boolean;
  selectedTier: Record<string, PriceTierKey>;
  onToggle: (id: string) => void;
  onEnsureSelected: (id: string) => void;
  onSelectTier: (id: string, tier: PriceTierKey) => void;
}

export function ProductCard({
  product,
  isSelected,
  selectedTier,
  onToggle,
  onEnsureSelected,
  onSelectTier,
}: ProductCardProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const img240 = getOptimizedImageUrl(product.img, { width: 240, quality: 75 });
  const imgSrc = getOptimizedImageUrl(product.img, { width: 400, quality: 80 });
  const img600 = getOptimizedImageUrl(product.img, { width: 600, quality: 80 });
  const hasDistinctWidths = Boolean(img240 && imgSrc && img600 && (img240 !== imgSrc || imgSrc !== img600));
  const imgSrcSet = hasDistinctWidths ? `${img240} 240w, ${imgSrc} 400w, ${img600} 600w` : undefined;
  const showImage = Boolean(imgSrc) && failedSrc !== imgSrc;
  const catMeta = getCategoryMeta(product.cat);

  const handleTextClick = () => {
    if (typeof window !== 'undefined' && window.getSelection()?.toString()) return;
    onToggle(product.id);
  };

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border transition duration-200 ${
        isSelected
          ? 'border-primary bg-selected-bg ring-2 ring-inset ring-primary'
          : 'border-border bg-surface hover:-translate-y-1 hover:border-white/25 hover:shadow-xl hover:shadow-black/40'
      }`}
    >
      {/* Botón dedicado únicamente a la imagen/check (solo phrasing content válido) */}
      <button
        type="button"
        aria-pressed={isSelected}
        aria-label={`${isSelected ? 'Quitar' : 'Agregar'} ${product.name}`}
        onClick={() => onToggle(product.id)}
        className="relative aspect-square w-full shrink-0 bg-surface-elevated text-left focus-visible:outline-offset-[-2px]"
      >
        {showImage ? (
          <img
            src={imgSrc}
            srcSet={imgSrcSet}
            sizes={hasDistinctWidths ? '(max-width: 359px) 92vw, (max-width: 1023px) 46vw, 280px' : undefined}
            alt={product.name}
            width={400}
            height={400}
            loading="lazy"
            decoding="async"
            onError={() => setFailedSrc(imgSrc)}
            className="h-full w-full object-cover contrast-[1.04]"
          />
        ) : (
          <span className="flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-b from-surface-elevated to-surface px-3 text-center">
            <Wrench
              className="h-10 w-10 stroke-[1.25] text-text-dim/60"
              aria-hidden="true"
            />
            <span className="text-[11px] font-medium text-text-dim/70">
              Imagen no disponible
            </span>
          </span>
        )}

        <span
          className={`absolute left-2 top-2 rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider sm:left-3 sm:top-3 ${catMeta.badgeClass}`}
        >
          {catMeta.shortLabel}
        </span>

        <span
          className={`absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full border-2 transition sm:right-3 sm:top-3 ${
            isSelected
              ? 'border-primary bg-primary text-zinc-950'
              : 'border-white/70 bg-zinc-900/75 text-white/90 shadow-sm backdrop-blur-[2px] group-hover:border-white group-hover:text-white'
          }`}
          aria-hidden="true"
        >
          {isSelected ? (
            <Check className="h-4 w-4 stroke-[3]" />
          ) : (
            <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
          )}
        </span>
      </button>

      {/* Bloque textual fuera del <button> para lectores de pantalla y selección/copia del código OEM */}
      <div
        onClick={handleTextClick}
        className="flex min-w-0 flex-1 cursor-pointer flex-col p-2.5 pb-1.5 sm:p-4 sm:pb-2.5"
      >
        <h3 className="break-words text-[13px] font-bold leading-snug text-text sm:text-base">
          {product.name}
        </h3>
        {product.codigo && (
          <span
            onClick={(e) => e.stopPropagation()}
            className="mt-1 inline-block w-fit select-text break-all rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-text-dim sm:text-[11px]"
          >
            Cód: {product.codigo}
          </span>
        )}
        {product.desc && (
          <p className="mt-1.5 line-clamp-2 break-words text-xs leading-relaxed text-text-muted">
            {product.desc}
          </p>
        )}
      </div>

      {/* Selector de calidad como hermano (no anidado dentro del botón de selección) */}
      <div className="mt-auto px-2.5 pb-2.5 pt-1 sm:px-4 sm:pb-4">
        <PriceSelect
          product={product}
          selectedTier={selectedTier}
          onSelectTier={onSelectTier}
          onEnsureSelected={onEnsureSelected}
        />
      </div>
    </article>
  );
}
