import { useState } from 'react';
import { Check } from 'lucide-react';
import { getCategoryMeta } from '../config/constants';
import type { PriceTierKey, Product } from '../types/product';
import { getOptimizedImageUrl } from '../utils/imagekit';
import { PriceSelect } from './PriceSelect';

interface ProductCardProps {
  product: Product;
  isSelected: boolean;
  selectedTier: Record<string, PriceTierKey>;
  onToggle: (id: string) => void;
  onSelectTier: (id: string, tier: PriceTierKey) => void;
}

export function ProductCard({
  product,
  isSelected,
  selectedTier,
  onToggle,
  onSelectTier,
}: ProductCardProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const img240 = getOptimizedImageUrl(product.img, { width: 240, quality: 75 });
  const imgSrc = getOptimizedImageUrl(product.img, { width: 400, quality: 80 });
  const img600 = getOptimizedImageUrl(product.img, { width: 600, quality: 80 });
  const imgSrcSet =
    img240 && imgSrc && img600 ? `${img240} 240w, ${imgSrc} 400w, ${img600} 600w` : undefined;
  const showImage = Boolean(imgSrc) && failedSrc !== imgSrc;
  const catMeta = getCategoryMeta(product.cat);

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border transition duration-200 animate-scale-in ${
        isSelected
          ? 'border-primary bg-[#0d160e] ring-2 ring-inset ring-primary'
          : 'border-border bg-surface hover:-translate-y-1 hover:border-primary hover:shadow-xl hover:shadow-black/40'
      }`}
    >
      {/* Botón dedicado de selección — evita anidar botones interactivos dentro de role="button" */}
      <button
        type="button"
        aria-pressed={isSelected}
        aria-label={`${isSelected ? 'Quitar' : 'Seleccionar'} ${product.name}`}
        onClick={() => onToggle(product.id)}
        className="flex flex-1 flex-col text-left focus-visible:outline-offset-[-2px]"
      >
        <div className="relative aspect-square w-full shrink-0 bg-white/5">
          {showImage ? (
            <img
              src={imgSrc}
              srcSet={imgSrcSet}
              sizes="(max-width: 359px) 92vw, (max-width: 1023px) 46vw, 280px"
              alt={product.name}
              width={400}
              height={400}
              loading="lazy"
              decoding="async"
              onError={() => setFailedSrc(imgSrc)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center bg-white/[0.04] text-4xl font-bold text-text-dim">
              {product.name.charAt(0).toUpperCase()}
            </div>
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
                : 'border-zinc-500 bg-black/40 text-transparent'
            }`}
            aria-hidden="true"
          >
            <Check className="h-4 w-4 stroke-[3]" />
          </span>
        </div>

        <div className="flex flex-1 flex-col p-2.5 pb-1.5 sm:p-4 sm:pb-2.5">
          <h3 className="text-[13px] font-bold leading-snug text-text sm:text-base">{product.name}</h3>
          {product.codigo && (
            <span className="mt-1 inline-block w-fit rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-text-dim sm:text-[11px]">
              Cód: {product.codigo}
            </span>
          )}
          {product.desc && (
            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-text-muted">
              {product.desc}
            </p>
          )}
        </div>
      </button>

      {/* Selector de calidad como hermano (no anidado dentro del botón de selección) */}
      <div className="mt-auto px-2.5 pb-2.5 pt-1 sm:px-4 sm:pb-4">
        <PriceSelect product={product} selectedTier={selectedTier} onSelectTier={onSelectTier} />
      </div>
    </article>
  );
}
