import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import { AlertCircle, ImageOff, Loader2, Lock, X } from 'lucide-react';
import { getCategoryMeta, PRICE_TIERS } from '../../config/constants';
import { toUserErrorMessage } from '../../lib/firestoreErrors';
import { saveProductWithCost } from '../../services/productsService';
import type {
  PriceTierKey,
  Product,
  ProductCost,
  ProductCostInput,
  ProductInput,
  TierNumberMap,
} from '../../types/product';
import { getFocusableElements, lockBodyScroll } from '../../utils/dom';
import { cleanSpaces, formatBs } from '../../utils/format';
import { getOptimizedImageUrl, sanitizeImageUrl } from '../../utils/imagekit';
import { calculateMargin } from '../../utils/pricing';
import { formatPercent, getMarginBadgeClass } from './adminUtils';

interface ProductFormModalProps {
  open: boolean;
  product: Product | null;
  cost: ProductCost | null;
  existingCategories: string[];
  existingSubcategories: string[];
  onClose: () => void;
  onSaved: (wasEditing: boolean) => Promise<void>;
}

type TierFormState = Record<PriceTierKey, string>;
type TierBadState = Partial<Record<PriceTierKey, boolean>>;

interface FormErrors {
  name?: string;
  codigo?: string;
  cat?: string;
  subcat?: string;
  img?: string;
  desc?: string;
  notes?: string;
  prices?: Partial<Record<PriceTierKey, string>>;
  costs?: Partial<Record<PriceTierKey, string>>;
  submit?: string;
}

const MAX_MONETARY_VALUE = 10_000_000;

function mapTierToForm(map?: TierNumberMap): TierFormState {
  return {
    genuino: typeof map?.genuino === 'number' ? String(map.genuino) : '',
    japones: typeof map?.japones === 'number' ? String(map.japones) : '',
    alternativo: typeof map?.alternativo === 'number' ? String(map.alternativo) : '',
  };
}

function parseDecimalInput(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!trimmed || !/^\d+(?:\.\d+)?$/.test(trimmed)) return undefined;
  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0 || num > MAX_MONETARY_VALUE) return undefined;
  const rounded = Math.round(num * 100) / 100;
  return Object.is(rounded, -0) ? 0 : rounded;
}

function parseOptionalTierMap(
  raw: TierFormState,
  badInputs: TierBadState,
  allowZero: boolean
): {
  values: TierNumberMap;
  errors: Partial<Record<PriceTierKey, string>>;
} {
  const values: TierNumberMap = {};
  const errors: Partial<Record<PriceTierKey, string>> = {};

  for (const tier of PRICE_TIERS) {
    if (badInputs[tier.key]) {
      errors[tier.key] = allowZero
        ? 'Ingresá un monto numérico válido entre 0 y 10.000.000 Bs.'
        : 'Ingresá un monto numérico válido mayor a 0 Bs.';
      continue;
    }
    const trimmed = raw[tier.key].trim();
    if (!trimmed) continue;
    const parsed = parseDecimalInput(trimmed);
    if (parsed === undefined) {
      errors[tier.key] = allowZero
        ? 'Ingresá un monto entre 0 y 10.000.000 Bs.'
        : 'Ingresá un monto entre 0,01 y 10.000.000 Bs.';
    } else if (!allowZero && parsed <= 0) {
      errors[tier.key] = 'El precio de venta debe ser mayor a 0 Bs. (dejalo vacío para "Consultar").';
    } else {
      values[tier.key] = parsed;
    }
  }

  return { values, errors };
}

export function ProductFormModal({
  open,
  product,
  cost,
  existingCategories,
  existingSubcategories,
  onClose,
  onSaved,
}: ProductFormModalProps) {
  const titleId = useId();
  const catListId = useId();
  const subcatListId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const onCloseRef = useRef(onClose);
  const savingRef = useRef(false);
  const initializedKeyRef = useRef<string | null>(null);

  const [name, setName] = useState('');
  const [codigo, setCodigo] = useState('');
  const [cat, setCat] = useState('auto');
  const [subcat, setSubcat] = useState('');
  const [img, setImg] = useState('');
  const [desc, setDesc] = useState('');
  const [active, setActive] = useState(true);
  const [prices, setPrices] = useState<TierFormState>({ genuino: '', japones: '', alternativo: '' });
  const [costs, setCosts] = useState<TierFormState>({ genuino: '', japones: '', alternativo: '' });
  const [badPriceInputs, setBadPriceInputs] = useState<TierBadState>({});
  const [badCostInputs, setBadCostInputs] = useState<TierBadState>({});
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [imgLoadError, setImgLoadError] = useState(false);

  onCloseRef.current = onClose;
  savingRef.current = saving;

  const initKey = open ? (product?.id ?? '__new__') : null;

  useEffect(() => {
    if (!open || !initKey) {
      initializedKeyRef.current = null;
      return;
    }
    if (initializedKeyRef.current === initKey) return;
    initializedKeyRef.current = initKey;

    setName(product?.name ?? '');
    setCodigo(product?.codigo ?? '');
    setCat(product?.cat ?? 'auto');
    setSubcat(product?.subcat ?? '');
    setImg(product?.img ?? '');
    setDesc(product?.desc ?? '');
    setActive(product ? product.active : true);
    setPrices(mapTierToForm(product?.prices));
    setCosts(mapTierToForm(cost?.costs));
    setBadPriceInputs({});
    setBadCostInputs({});
    setNotes(cost?.notes ?? '');
    setErrors({});
    setSaving(false);
    setImgLoadError(false);
  }, [open, initKey, product, cost]);

  const previewUrl = useMemo(() => {
    const trimmed = img.trim();
    if (!trimmed) return '';
    return getOptimizedImageUrl(trimmed, { width: 240, quality: 75 });
  }, [img]);

  useEffect(() => {
    setImgLoadError(false);
  }, [previewUrl]);

  useEffect(() => {
    if (!open) return;
    const unlockScroll = lockBodyScroll();
    const prevActive = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const focusTimer = window.setTimeout(() => {
      nameInputRef.current?.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (!savingRef.current) {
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

  const categorySuggestions = useMemo(() => {
    const set = new Set<string>(['auto', 'moto']);
    for (const c of existingCategories) {
      const normalized = cleanSpaces(c).toLowerCase();
      if (normalized) set.add(normalized);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [existingCategories]);

  const subcategorySuggestions = useMemo(() => {
    const set = new Set<string>();
    for (const s of existingSubcategories) {
      const cleaned = cleanSpaces(s);
      if (cleaned) set.add(cleaned);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [existingSubcategories]);

  const imgValidationError = useMemo(() => {
    const trimmed = img.trim();
    if (!trimmed) return null;
    if (trimmed.length > 2048) return 'La URL de imagen no puede superar los 2048 caracteres.';
    if (!sanitizeImageUrl(trimmed)) return 'Ingresá una URL válida que empiece con http:// o https://.';
    return null;
  }, [img]);

  if (!open) return null;

  const isEditing = product !== null;

  const handlePriceChange = (key: PriceTierKey, value: string, badInput: boolean) => {
    setPrices((prev) => ({ ...prev, [key]: value }));
    setBadPriceInputs((prev) => ({ ...prev, [key]: badInput }));
    setErrors((prev) => ({
      ...prev,
      prices: { ...prev.prices, [key]: undefined },
      submit: undefined,
    }));
  };

  const handleCostChange = (key: PriceTierKey, value: string, badInput: boolean) => {
    setCosts((prev) => ({ ...prev, [key]: value }));
    setBadCostInputs((prev) => ({ ...prev, [key]: badInput }));
    setErrors((prev) => ({
      ...prev,
      costs: { ...prev.costs, [key]: undefined },
      submit: undefined,
    }));
  };

  const validate = (): {
    valid: boolean;
    productInput?: ProductInput;
    costInput?: ProductCostInput;
    nextErrors: FormErrors;
  } => {
    const nextErrors: FormErrors = {};

    const cleanName = cleanSpaces(name);
    if (!cleanName) {
      nextErrors.name = 'Ingresá el nombre del repuesto.';
    } else if (cleanName.length > 160) {
      nextErrors.name = 'El nombre no puede superar los 160 caracteres.';
    }

    const cleanCodigo = cleanSpaces(codigo);
    if (cleanCodigo.length > 80) {
      nextErrors.codigo = 'El código no puede superar los 80 caracteres.';
    }

    const cleanCat = cleanSpaces(cat).toLowerCase();
    if (!cleanCat) {
      nextErrors.cat = 'Elegí o escribí una categoría.';
    } else if (cleanCat.length > 60) {
      nextErrors.cat = 'La categoría no puede superar los 60 caracteres.';
    }

    const cleanSubcat = cleanSpaces(subcat);
    if (!cleanSubcat) {
      nextErrors.subcat = 'Ingresá una subcategoría (ej. MOTOR, CAJA, FAROLES).';
    } else if (cleanSubcat.length > 80) {
      nextErrors.subcat = 'La subcategoría no puede superar los 80 caracteres.';
    }

    const trimmedImg = img.trim();
    let cleanImg = '';
    if (trimmedImg) {
      if (trimmedImg.length > 2048) {
        nextErrors.img = 'La URL de imagen no puede superar los 2048 caracteres.';
      } else {
        cleanImg = sanitizeImageUrl(trimmedImg);
        if (!cleanImg) {
          nextErrors.img = 'Ingresá una URL válida que empiece con http:// o https://.';
        } else if (cleanImg.length > 2048) {
          nextErrors.img = 'La URL de imagen no puede superar los 2048 caracteres.';
        }
      }
    }

    const cleanDesc = cleanSpaces(desc);
    if (cleanDesc.length > 1000) {
      nextErrors.desc = 'La descripción no puede superar los 1000 caracteres.';
    }

    const cleanNotes = cleanSpaces(notes);
    if (cleanNotes.length > 1000) {
      nextErrors.notes = 'Las notas privadas no pueden superar los 1000 caracteres.';
    }

    const parsedPrices = parseOptionalTierMap(prices, badPriceInputs, false);
    if (Object.keys(parsedPrices.errors).length > 0) {
      nextErrors.prices = parsedPrices.errors;
    }

    const parsedCosts = parseOptionalTierMap(costs, badCostInputs, true);
    if (Object.keys(parsedCosts.errors).length > 0) {
      nextErrors.costs = parsedCosts.errors;
    }

    const hasErrors = Object.keys(nextErrors).length > 0;
    if (hasErrors) {
      return { valid: false, nextErrors };
    }

    const productInput: ProductInput = {
      ...(typeof product?.legacyId === 'number' ? { legacyId: product.legacyId } : {}),
      name: cleanName,
      codigo: cleanCodigo,
      cat: cleanCat,
      subcat: cleanSubcat,
      prices: parsedPrices.values,
      img: cleanImg,
      desc: cleanDesc,
      active,
    };

    const costInput: ProductCostInput = {
      costs: parsedCosts.values,
      notes: cleanNotes,
    };

    return { valid: true, productInput, costInput, nextErrors: {} };
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saving) return;

    const result = validate();
    if (!result.valid || !result.productInput || !result.costInput) {
      setErrors({
        ...result.nextErrors,
        submit: 'Revisá los campos marcados antes de guardar.',
      });
      return;
    }

    setSaving(true);
    setErrors({});
    try {
      await saveProductWithCost(product?.id ?? null, result.productInput, result.costInput, Boolean(cost));
      onClose();
      await onSaved(isEditing);
    } catch (err: unknown) {
      setErrors({
        submit: toUserErrorMessage(err, 'No pudimos guardar el repuesto. Intentá nuevamente.'),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-6 animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-2xl animate-scale-in"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4 sm:px-6">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-text sm:text-xl">
              {isEditing ? 'Editar repuesto' : 'Nuevo repuesto'}
            </h2>
            <p className="mt-0.5 text-xs text-text-muted sm:text-sm">
              Cargá los datos visibles en la tienda y tus costos privados de compra.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Cerrar formulario"
            className="rounded-lg p-1.5 text-text-muted transition hover:bg-surface-elevated hover:text-text disabled:opacity-50"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
            {errors.submit && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3 text-sm text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{errors.submit}</span>
              </div>
            )}

            {/* Public Catalog Fields */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-text-muted">
                  Datos públicos del catálogo
                </h3>
                <button
                  type="button"
                  role="switch"
                  aria-checked={active}
                  onClick={() => setActive((prev) => !prev)}
                  className="inline-flex items-center gap-2.5 rounded-full border border-border bg-surface-elevated px-3 py-1.5 text-xs font-medium text-text transition hover:border-text-dim"
                >
                  <span
                    className={`relative inline-flex h-4 w-8 shrink-0 items-center rounded-full transition-colors ${
                      active ? 'bg-primary' : 'bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-3 w-3 transform rounded-full bg-white shadow transition-transform ${
                        active ? 'translate-x-4.5' : 'translate-x-0.5'
                      }`}
                    />
                  </span>
                  <span>{active ? 'Activo en tienda' : 'Pausado (oculto)'}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label htmlFor="mp-name" className="mb-1.5 block text-xs font-medium text-text">
                    Nombre del repuesto <span className="text-red-400">*</span>
                  </label>
                  <input
                    ref={nameInputRef}
                    id="mp-name"
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setErrors((prev) => ({ ...prev, name: undefined, submit: undefined }));
                    }}
                    placeholder="Ej: Retén de cigüeñal 5A-4A"
                    maxLength={180}
                    className={`w-full rounded-xl border bg-bg px-3.5 py-2.5 text-base text-text placeholder:text-text-dim transition focus:outline-none focus:ring-2 sm:text-sm ${
                      errors.name
                        ? 'border-destructive focus:ring-destructive/40'
                        : 'border-border focus:border-primary focus:ring-primary/30'
                    }`}
                  />
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                    <span className="text-red-400">{errors.name ?? ''}</span>
                    <span className={cleanSpaces(name).length > 160 ? 'text-red-400' : 'text-text-dim'}>
                      {cleanSpaces(name).length}/160
                    </span>
                  </div>
                </div>

                <div>
                  <label htmlFor="mp-codigo" className="mb-1.5 block text-xs font-medium text-text">
                    Código / OEM
                  </label>
                  <input
                    id="mp-codigo"
                    type="text"
                    value={codigo}
                    onChange={(e) => {
                      setCodigo(e.target.value);
                      setErrors((prev) => ({ ...prev, codigo: undefined, submit: undefined }));
                    }}
                    placeholder="90311-80003"
                    maxLength={100}
                    className={`w-full rounded-xl border bg-bg px-3.5 py-2.5 font-mono text-base text-text placeholder:text-text-dim transition focus:outline-none focus:ring-2 sm:text-sm ${
                      errors.codigo
                        ? 'border-destructive focus:ring-destructive/40'
                        : 'border-border focus:border-primary focus:ring-primary/30'
                    }`}
                  />
                  {errors.codigo && <p className="mt-1 text-xs text-red-400">{errors.codigo}</p>}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="mp-cat" className="mb-1.5 block text-xs font-medium text-text">
                    Categoría <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="mp-cat"
                    type="text"
                    list={catListId}
                    value={cat}
                    onChange={(e) => {
                      setCat(e.target.value);
                      setErrors((prev) => ({ ...prev, cat: undefined, submit: undefined }));
                    }}
                    placeholder="Elegí o escribí (auto, moto...)"
                    maxLength={80}
                    className={`w-full rounded-xl border bg-bg px-3.5 py-2.5 text-base text-text placeholder:text-text-dim transition focus:outline-none focus:ring-2 sm:text-sm ${
                      errors.cat
                        ? 'border-destructive focus:ring-destructive/40'
                        : 'border-border focus:border-primary focus:ring-primary/30'
                    }`}
                  />
                  <datalist id={catListId}>
                    {categorySuggestions.map((c) => (
                      <option key={c} value={c}>
                        {getCategoryMeta(c).label}
                      </option>
                    ))}
                  </datalist>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {['auto', 'moto'].map((quickCat) => {
                      const activeChip = cleanSpaces(cat).toLowerCase() === quickCat;
                      const meta = getCategoryMeta(quickCat);
                      return (
                        <button
                          key={quickCat}
                          type="button"
                          onClick={() => {
                            setCat(quickCat);
                            setErrors((prev) => ({ ...prev, cat: undefined }));
                          }}
                          className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
                            activeChip
                              ? 'bg-primary text-zinc-950'
                              : 'border border-border bg-surface-elevated text-text-muted hover:text-text'
                          }`}
                        >
                          {meta.emoji} {meta.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  {errors.cat && <p className="mt-1 text-xs text-red-400">{errors.cat}</p>}
                </div>

                <div>
                  <label htmlFor="mp-subcat" className="mb-1.5 block text-xs font-medium text-text">
                    Subcategoría <span className="text-red-400">*</span>
                  </label>
                  <input
                    id="mp-subcat"
                    type="text"
                    list={subcatListId}
                    value={subcat}
                    onChange={(e) => {
                      setSubcat(e.target.value);
                      setErrors((prev) => ({ ...prev, subcat: undefined, submit: undefined }));
                    }}
                    placeholder="Ej: MOTOR, CAJA, FAROLES"
                    maxLength={100}
                    className={`w-full rounded-xl border bg-bg px-3.5 py-2.5 text-base text-text placeholder:text-text-dim transition focus:outline-none focus:ring-2 sm:text-sm ${
                      errors.subcat
                        ? 'border-destructive focus:ring-destructive/40'
                        : 'border-border focus:border-primary focus:ring-primary/30'
                    }`}
                  />
                  <datalist id={subcatListId}>
                    {subcategorySuggestions.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                  {errors.subcat && <p className="mt-1 text-xs text-red-400">{errors.subcat}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="mp-desc" className="mb-1.5 block text-xs font-medium text-text">
                  Descripción / medidas / compatibilidad
                </label>
                <textarea
                  id="mp-desc"
                  rows={2}
                  value={desc}
                  onChange={(e) => {
                    setDesc(e.target.value);
                    setErrors((prev) => ({ ...prev, desc: undefined, submit: undefined }));
                  }}
                  placeholder="Ej: 80*100*8.50 cigüeñal trasero Toyota Corolla"
                  maxLength={1100}
                  className={`w-full resize-y rounded-xl border bg-bg px-3.5 py-2.5 text-base text-text placeholder:text-text-dim transition focus:outline-none focus:ring-2 sm:text-sm ${
                    errors.desc
                      ? 'border-destructive focus:ring-destructive/40'
                      : 'border-border focus:border-primary focus:ring-primary/30'
                  }`}
                />
                <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                  <span className="text-red-400">{errors.desc ?? ''}</span>
                  <span className={cleanSpaces(desc).length > 1000 ? 'text-red-400' : 'text-text-dim'}>
                    {cleanSpaces(desc).length}/1000
                  </span>
                </div>
              </div>

              {/* Image URL + Preview */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_140px]">
                <div>
                  <label htmlFor="mp-img" className="mb-1.5 block text-xs font-medium text-text">
                    URL de imagen (opcional)
                  </label>
                  <input
                    id="mp-img"
                    type="url"
                    value={img}
                    onChange={(e) => {
                      setImg(e.target.value);
                      setErrors((prev) => ({ ...prev, img: undefined, submit: undefined }));
                    }}
                    placeholder="https://ik.imagekit.io/..."
                    maxLength={2100}
                    className={`w-full rounded-xl border bg-bg px-3.5 py-2.5 text-base text-text placeholder:text-text-dim transition focus:outline-none focus:ring-2 sm:text-sm ${
                      errors.img || imgValidationError
                        ? 'border-destructive focus:ring-destructive/40'
                        : 'border-border focus:border-primary focus:ring-primary/30'
                    }`}
                  />
                  <p className="mt-1 text-xs text-text-dim">
                    Dejalo vacío si todavía no tenés foto. Se optimiza automáticamente al mostrarse.
                  </p>
                  {(errors.img || imgValidationError) && (
                    <p className="mt-1 text-xs text-red-400">{errors.img ?? imgValidationError}</p>
                  )}
                </div>

                <div className="flex flex-col items-center justify-center">
                  <div className="flex h-28 w-full max-w-[140px] items-center justify-center overflow-hidden rounded-xl border border-border bg-bg">
                    {previewUrl && !imgLoadError ? (
                      <img
                        src={previewUrl}
                        alt={name ? `Vista previa de ${name}` : 'Vista previa de imagen'}
                        className="h-full w-full object-cover"
                        onError={() => setImgLoadError(true)}
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-1 px-2 text-center text-text-dim">
                        <ImageOff className="h-5 w-5" />
                        <span className="text-[11px] leading-tight">
                          {imgLoadError ? 'No cargó la imagen' : 'Sin vista previa'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </section>

            {/* Sale Prices */}
            <section className="space-y-3 border-t border-border pt-5">
              <div>
                <h3 className="text-sm font-semibold uppercase tracking-wide text-text-muted">
                  Precios de venta al público (Bs.)
                </h3>
                <p className="mt-0.5 text-xs text-text-dim">
                  Dejá en blanco las calidades que no vendés. Si no cargás precios, se mostrará &ldquo;Consultar precio&rdquo;.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {PRICE_TIERS.map((tier) => (
                  <div key={tier.key}>
                    <label
                      htmlFor={`mp-price-${tier.key}`}
                      className="mb-1.5 flex items-center gap-2 text-xs font-medium text-text"
                    >
                      <span className={`h-2 w-2 rounded-full ${tier.dotClass}`} />
                      {tier.label}
                    </label>
                    <div className="relative">
                      <input
                        id={`mp-price-${tier.key}`}
                        type="number"
                        min="0.01"
                        max={MAX_MONETARY_VALUE}
                        step="0.01"
                        inputMode="decimal"
                        value={prices[tier.key]}
                        onChange={(e) => handlePriceChange(tier.key, e.target.value, e.target.validity.badInput)}
                        placeholder="Consultar"
                        className={`w-full rounded-xl border bg-bg py-2.5 pl-3.5 pr-10 text-base text-text placeholder:text-text-dim transition focus:outline-none focus:ring-2 sm:text-sm ${
                          errors.prices?.[tier.key]
                            ? 'border-destructive focus:ring-destructive/40'
                            : 'border-border focus:border-primary focus:ring-primary/30'
                        }`}
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-text-dim">
                        Bs.
                      </span>
                    </div>
                    {errors.prices?.[tier.key] && (
                      <p className="mt-1 text-xs text-red-400">{errors.prices[tier.key]}</p>
                    )}
                  </div>
                ))}
              </div>
            </section>

            {/* Private Costs Section */}
            <section className="space-y-4 rounded-2xl border border-amber/30 bg-surface-elevated p-4 sm:p-5">
              <div className="flex items-start gap-2.5">
                <div className="mt-0.5 rounded-lg bg-amber/15 p-1.5 text-amber">
                  <Lock className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-text">
                    Costos privados (solo visibles para vos)
                  </h3>
                  <p className="mt-0.5 text-xs text-text-muted">
                    Nunca aparecen en la tienda pública. Sirven para calcular tu ganancia y margen real por calidad.
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                {PRICE_TIERS.map((tier) => {
                  const rawSale = prices[tier.key].trim() ? parseDecimalInput(prices[tier.key]) : undefined;
                  const saleVal = rawSale !== undefined && rawSale > 0 ? rawSale : undefined;
                  const costVal = costs[tier.key].trim() ? parseDecimalInput(costs[tier.key]) : undefined;
                  const margin = calculateMargin(saleVal, costVal);

                  return (
                    <div
                      key={tier.key}
                      className="grid grid-cols-1 items-center gap-2.5 rounded-xl border border-border bg-bg/70 p-3 sm:grid-cols-[130px_1fr_1fr]"
                    >
                      <div>
                        <label
                          htmlFor={`mp-cost-${tier.key}`}
                          className="flex items-center gap-2 text-xs font-semibold text-text"
                        >
                          <span className={`h-2 w-2 rounded-full ${tier.dotClass}`} />
                          {tier.label}
                        </label>
                        <p className="mt-0.5 text-[11px] text-text-dim">
                          {saleVal !== undefined ? `Venta: ${formatBs(saleVal)}` : 'Sin precio venta'}
                        </p>
                      </div>

                      <div>
                        <div className="relative">
                          <input
                            id={`mp-cost-${tier.key}`}
                            type="number"
                            min="0"
                            max={MAX_MONETARY_VALUE}
                            step="0.01"
                            inputMode="decimal"
                            value={costs[tier.key]}
                            onChange={(e) => handleCostChange(tier.key, e.target.value, e.target.validity.badInput)}
                            placeholder="Costo de compra"
                            className={`w-full rounded-lg border bg-surface py-2 pl-3 pr-10 text-base text-text placeholder:text-text-dim transition focus:outline-none focus:ring-2 sm:text-sm ${
                              errors.costs?.[tier.key]
                                ? 'border-destructive focus:ring-destructive/40'
                                : 'border-border focus:border-amber focus:ring-amber/30'
                            }`}
                          />
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-text-dim">
                            Bs.
                          </span>
                        </div>
                        {errors.costs?.[tier.key] && (
                          <p className="mt-1 text-xs text-red-400">{errors.costs[tier.key]}</p>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 sm:justify-end">
                        {margin ? (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${getMarginBadgeClass(
                              margin.percent
                            )}`}
                          >
                            <span>
                              {margin.profit > 0 ? `+${formatBs(margin.profit)}` : formatBs(margin.profit)}
                            </span>
                            <span className="opacity-80">({formatPercent(margin.percent)})</span>
                          </span>
                        ) : (
                          <span className="text-xs text-text-dim">Cargá venta y costo</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div>
                <label htmlFor="mp-notes" className="mb-1.5 block text-xs font-medium text-text">
                  Notas privadas (proveedor, ubicación, observaciones)
                </label>
                <textarea
                  id="mp-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => {
                    setNotes(e.target.value);
                    setErrors((prev) => ({ ...prev, notes: undefined, submit: undefined }));
                  }}
                  placeholder="Ej: Proveedor Repuestos Japón, llega los martes, último pedido 10 u."
                  maxLength={1100}
                  className={`w-full resize-y rounded-xl border bg-bg px-3.5 py-2.5 text-base text-text placeholder:text-text-dim transition focus:outline-none focus:ring-2 sm:text-sm ${
                    errors.notes
                      ? 'border-destructive focus:ring-destructive/40'
                      : 'border-border focus:border-amber focus:ring-amber/30'
                  }`}
                />
                <div className="mt-1 flex items-center justify-between gap-2 text-xs">
                  <span className="text-red-400">{errors.notes ?? ''}</span>
                  <span className={cleanSpaces(notes).length > 1000 ? 'text-red-400' : 'text-text-dim'}>
                    {cleanSpaces(notes).length}/1000
                  </span>
                </div>
              </div>
            </section>
          </div>

          {/* Sticky Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-border bg-surface px-5 py-3.5 pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:px-6 sm:pb-3.5">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-sm font-medium text-text transition hover:border-text-dim disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-w-[140px] items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-primary-hover disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? 'Guardando…' : isEditing ? 'Guardar cambios' : 'Crear repuesto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
