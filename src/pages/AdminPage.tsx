import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Store,
  Trash2,
  TrendingUp,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { CsvImportModal } from '../components/admin/CsvImportModal';
import { ProductFormModal } from '../components/admin/ProductFormModal';
import { formatPercent, getMarginBadgeClass } from '../components/admin/adminUtils';
import { getCategoryMeta, PRICE_TIERS } from '../config/constants';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { isFirebaseConfigured } from '../lib/firebase';
import { toUserErrorMessage } from '../lib/firestoreErrors';
import {
  deleteProductWithCost,
  fetchAllProductCostsAdmin,
  fetchAllProductsAdmin,
  toggleProductActive,
} from '../services/productsService';
import type { Product, ProductCost } from '../types/product';
import { lockBodyScroll } from '../utils/dom';
import { formatBs, normalizeText } from '../utils/format';
import { getOptimizedImageUrl } from '../utils/imagekit';
import { calculateMargin } from '../utils/pricing';

type StatusFilter = 'all' | 'active' | 'paused';

function getInitials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return 'MP';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

function getMarginTextColor(percent: number): string {
  if (percent >= 25) return 'text-primary';
  if (percent >= 10) return 'text-amber';
  return 'text-red-400';
}

function hasAnyCost(cost: ProductCost | undefined): boolean {
  if (!cost) return false;
  return PRICE_TIERS.some((tier) => typeof cost.costs[tier.key] === 'number');
}

function ProductThumbnail({ name, img }: { name: string; img: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const optimized = useMemo(
    () => (img ? getOptimizedImageUrl(img, { width: 100, quality: 70 }) : ''),
    [img]
  );

  if (!optimized || failedSrc === optimized) {
    return (
      <div
        aria-hidden="true"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-border bg-surface-elevated text-xs font-bold tracking-wide text-text-muted"
      >
        {getInitials(name)}
      </div>
    );
  }

  return (
    <img
      src={optimized}
      alt={name}
      loading="lazy"
      width={44}
      height={44}
      onError={() => setFailedSrc(optimized)}
      className="h-11 w-11 shrink-0 rounded-xl border border-border bg-bg object-cover"
    />
  );
}

function GoogleIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

interface DeleteConfirmModalProps {
  product: Product | null;
  deleting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

function DeleteConfirmModal({ product, deleting, error, onCancel, onConfirm }: DeleteConfirmModalProps) {
  const titleId = useId();
  const cancelBtnRef = useRef<HTMLButtonElement>(null);
  const deletingRef = useRef(deleting);
  const onCancelRef = useRef(onCancel);

  deletingRef.current = deleting;
  onCancelRef.current = onCancel;

  useEffect(() => {
    if (!product) return;
    const unlockScroll = lockBodyScroll();
    const prevActive = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const timer = window.setTimeout(() => {
      cancelBtnRef.current?.focus();
    }, 0);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !deletingRef.current) {
        event.preventDefault();
        onCancelRef.current();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      unlockScroll();
      prevActive?.focus();
    };
  }, [product]);

  if (!product) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm animate-fade-in"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !deleting) onCancel();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-2xl border border-border bg-surface p-6 shadow-2xl animate-scale-in"
      >
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-destructive/15 p-2.5 text-red-400">
            <Trash2 className="h-5 w-5" />
          </div>
          <div>
            <h2 id={titleId} className="text-base font-bold text-text">
              ¿Eliminar este repuesto?
            </h2>
            <p className="mt-1.5 text-sm text-text-muted">
              Vas a borrar <span className="font-semibold text-text">{product.name}</span>
              {product.codigo ? (
                <>
                  {' '}
                  (<span className="font-mono text-xs text-text">{product.codigo}</span>)
                </>
              ) : null}{' '}
              junto con sus costos privados y notas. Esta acción no se puede deshacer.
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-xl border border-destructive/40 bg-destructive/15 px-3.5 py-2.5 text-xs leading-relaxed text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            ref={cancelBtnRef}
            type="button"
            onClick={onCancel}
            disabled={deleting}
            className="rounded-xl border border-border bg-surface-elevated px-4 py-2 text-sm font-medium text-text transition hover:border-text-dim disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => {
              void onConfirm();
            }}
            disabled={deleting}
            className="inline-flex min-w-[116px] items-center justify-center gap-2 rounded-xl bg-destructive px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
          >
            {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
            {deleting ? 'Eliminando…' : 'Eliminar'}
          </button>
        </div>
      </div>
    </div>
  );
}

function AdminPageContent() {
  const {
    user,
    loading,
    signingIn,
    isAdmin,
    authError,
    needsStandaloneTab,
    standaloneUrl,
    signInWithGoogle,
    signOutUser,
  } = useAuth();

  const [products, setProducts] = useState<Product[]>([]);
  const [costsMap, setCostsMap] = useState<Map<string, ProductCost>>(() => new Map());
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [togglingIds, setTogglingIds] = useState<Set<string>>(() => new Set());
  const loadRequestIdRef = useRef(0);
  const mountedRef = useRef(true);

  const showFeedback = useCallback((message: string) => {
    setFeedback(message);
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      loadRequestIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 4000);
    return () => window.clearTimeout(timer);
  }, [feedback]);

  const loadAdminData = useCallback(async () => {
    if (!isFirebaseConfigured || !user || !isAdmin) return;
    const reqId = ++loadRequestIdRef.current;
    setLoadingData(true);
    setDataError(null);
    try {
      const [nextProducts, nextCosts] = await Promise.all([
        fetchAllProductsAdmin(),
        fetchAllProductCostsAdmin(),
      ]);
      if (reqId !== loadRequestIdRef.current || !mountedRef.current) return;
      nextProducts.sort((a, b) => {
        const aHasId = typeof a.legacyId === 'number';
        const bHasId = typeof b.legacyId === 'number';
        if (aHasId && bHasId) {
          return (a.legacyId as number) - (b.legacyId as number);
        }
        if (aHasId !== bHasId) {
          return aHasId ? -1 : 1;
        }
        return a.name.localeCompare(b.name, 'es');
      });
      setProducts(nextProducts);
      setCostsMap(nextCosts);
    } catch (err: unknown) {
      if (reqId !== loadRequestIdRef.current || !mountedRef.current) return;
      setDataError(
        toUserErrorMessage(err, 'No pudimos cargar el inventario. Intentá actualizar la página.')
      );
    } finally {
      if (reqId === loadRequestIdRef.current && mountedRef.current) {
        setLoadingData(false);
      }
    }
  }, [user, isAdmin]);

  useEffect(() => {
    if (!isFirebaseConfigured || loading || !user || !isAdmin) {
      loadRequestIdRef.current += 1;
      setProducts([]);
      setCostsMap(new Map());
      setDataError(null);
      setLoadingData(false);
      setFormOpen(false);
      setEditingProduct(null);
      setImportOpen(false);
      setDeleteTarget(null);
      setDeleteError(null);
      setDeleting(false);
      setTogglingIds(new Set());
      return;
    }
    void loadAdminData();
  }, [loading, user, isAdmin, loadAdminData]);

  const existingCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.cat) set.add(p.cat.toLowerCase());
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [products]);

  const existingSubcategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (p.subcat) set.add(p.subcat);
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [products]);

  const kpis = useMemo(() => {
    let activeCount = 0;
    let pausedCount = 0;
    let withCostsCount = 0;
    let marginSum = 0;
    let marginCount = 0;

    for (const p of products) {
      if (p.active) activeCount++;
      else pausedCount++;

      const cost = costsMap.get(p.id);
      if (hasAnyCost(cost)) {
        withCostsCount++;
        for (const tier of PRICE_TIERS) {
          const m = calculateMargin(p.prices[tier.key], cost?.costs[tier.key]);
          if (m) {
            marginSum += m.percent;
            marginCount++;
          }
        }
      }
    }

    const avgMargin = marginCount > 0 ? Math.round((marginSum / marginCount) * 10) / 10 : null;
    const costPct = products.length > 0 ? Math.round((withCostsCount / products.length) * 100) : 0;

    return {
      total: products.length,
      activeCount,
      pausedCount,
      withCostsCount,
      costPct,
      avgMargin,
      marginCount,
    };
  }, [products, costsMap]);

  const filteredProducts = useMemo(() => {
    const q = normalizeText(search);
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.cat.toLowerCase() !== categoryFilter) {
        return false;
      }
      if (statusFilter === 'active' && !p.active) return false;
      if (statusFilter === 'paused' && p.active) return false;
      if (q) {
        const haystack = normalizeText(`${p.name} ${p.codigo} ${p.subcat}`);
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [products, search, categoryFilter, statusFilter]);

  const handleOpenCreate = () => {
    setEditingProduct(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setFormOpen(true);
  };

  const handleToggleActive = async (product: Product) => {
    if (togglingIds.has(product.id)) return;
    const nextActive = !product.active;

    setDataError(null);
    setTogglingIds((prev) => new Set(prev).add(product.id));
    setProducts((prev) => prev.map((item) => (item.id === product.id ? { ...item, active: nextActive } : item)));

    try {
      await toggleProductActive(product.id, nextActive);
      showFeedback(nextActive ? `"${product.name}" ahora está activo.` : `"${product.name}" quedó pausado.`);
    } catch (err: unknown) {
      setProducts((prev) =>
        prev.map((item) => (item.id === product.id ? { ...item, active: product.active } : item))
      );
      setDataError(
        toUserErrorMessage(err, 'No pudimos cambiar el estado del repuesto.')
      );
    } finally {
      setTogglingIds((prev) => {
        const next = new Set(prev);
        next.delete(product.id);
        return next;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    setDataError(null);
    const targetName = deleteTarget.name;
    const targetId = deleteTarget.id;

    try {
      await deleteProductWithCost(targetId);
      setProducts((prev) => prev.filter((item) => item.id !== targetId));
      setCostsMap((prev) => {
        const next = new Map(prev);
        next.delete(targetId);
        return next;
      });
      setDeleteTarget(null);
      setDeleteError(null);
      showFeedback(`"${targetName}" se eliminó correctamente.`);
    } catch (err: unknown) {
      setDeleteError(toUserErrorMessage(err, 'No pudimos eliminar el repuesto.'));
    } finally {
      setDeleting(false);
    }
  };

  const handleProductSaved = async (wasEditing: boolean) => {
    await loadAdminData();
    showFeedback(wasEditing ? 'Cambios guardados correctamente.' : 'Repuesto creado correctamente.');
  };

  const handleCsvImported = async () => {
    await loadAdminData();
    showFeedback('Catálogo actualizado desde CSV.');
  };

  const clearFilters = () => {
    setSearch('');
    setCategoryFilter('all');
    setStatusFilter('all');
  };

  // State 1: Firebase configuration missing
  if (!isFirebaseConfigured) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7 text-center shadow-xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber/15 text-amber">
            <Wrench className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-text">Configuración pendiente</h1>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">
            Para habilitar el inicio de sesión y la gestión de repuestos, todavía falta conectar la
            configuración de Firebase (<code className="rounded bg-bg px-1.5 py-0.5 font-mono text-xs text-text">firebase-applet-config.json</code>).
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-primary-hover"
          >
            <ArrowLeft className="h-4 w-4" />
            Volver al catálogo
          </Link>
        </div>
      </main>
    );
  }

  // State 2: Auth loading
  if (loading) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-3 bg-bg px-4">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-sm text-text-muted">Verificando sesión…</p>
      </main>
    );
  }

  // State 3: Not signed in
  if (!user) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-border bg-surface p-7 shadow-2xl sm:p-8">
          <div className="flex flex-col items-center text-center">
            <Link to="/" aria-label="Volver a MultiPiezas">
              <img src="/logo-multipiezas.svg" alt="MultiPiezas" className="h-10 w-auto" />
            </Link>
            <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-border bg-surface-elevated px-3 py-1 text-xs font-medium text-text-muted">
              <Lock className="h-3.5 w-3.5 text-amber" />
              Panel privado
            </span>
            <h1 className="mt-4 text-2xl font-bold text-text">Administración</h1>
            <p className="mt-2 text-sm text-text-muted">
              Iniciá sesión con tu cuenta autorizada para cargar repuestos, precios y costos privados.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-destructive/40 bg-destructive/15 px-3.5 py-3 text-xs leading-relaxed text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <div className="mt-6 space-y-3">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => {
                void signInWithGoogle();
              }}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm font-semibold text-zinc-900 shadow-sm transition hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {signingIn ? (
                <Loader2 className="h-5 w-5 animate-spin text-zinc-700" aria-hidden="true" />
              ) : (
                <GoogleIcon />
              )}
              {signingIn ? 'Abriendo Google…' : 'Continuar con Google'}
            </button>

            {needsStandaloneTab && (
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-xs font-medium text-text transition hover:border-text-dim"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Abrir en nueva pestaña para iniciar sesión
              </a>
            )}
          </div>

          <div className="mt-6 border-t border-border pt-4 text-center">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-text-muted transition hover:text-text"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Volver a la tienda
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // State 4: Signed in, NOT authorized admin (never fetch admin data!)
  if (!isAdmin) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-bg px-4 py-12">
        <div className="w-full max-w-md rounded-2xl border border-destructive/30 bg-surface p-7 text-center shadow-2xl">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-destructive/15 text-red-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-text">Acceso no autorizado</h1>
          <p className="mt-2 text-sm text-text-muted">
            Tu cuenta no tiene permisos para administrar el catálogo de MultiPiezas.
          </p>
          <div className="mt-4 rounded-xl border border-border bg-bg px-3.5 py-2.5 text-xs text-text-muted">
            Sesión actual:{' '}
            <span className="font-semibold text-text">{user.email || 'Sin correo verificado'}</span>
          </div>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={() => {
                void signOutUser();
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-sm font-medium text-text transition hover:border-text-dim"
            >
              <LogOut className="h-4 w-4" />
              Cerrar sesión
            </button>
            <Link
              to="/"
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-primary-hover"
            >
              <Store className="h-4 w-4" />
              Ir a la tienda
            </Link>
          </div>
        </div>
      </main>
    );
  }

  // State 5: Authenticated Admin Dashboard
  const hasActiveFilters = search.trim() !== '' || categoryFilter !== 'all' || statusFilter !== 'all';

  return (
    <div className="min-h-screen bg-bg text-text">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link to="/" className="shrink-0" aria-label="Ir al inicio de MultiPiezas">
              <img src="/logo-multipiezas.svg" alt="MultiPiezas" className="h-7 w-auto sm:h-8" />
            </Link>
            <span className="hidden rounded-full border border-border bg-surface-elevated px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber sm:inline-flex">
              Admin
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-medium text-text transition hover:border-text-dim sm:text-sm"
            >
              <Store className="h-4 w-4 text-primary" />
              <span className="hidden sm:inline">Ver tienda</span>
            </Link>

            <span className="hidden max-w-[200px] truncate text-xs text-text-muted md:inline">
              {user.email}
            </span>

            <button
              type="button"
              onClick={() => {
                void signOutUser();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface-elevated px-3 py-2 text-xs font-medium text-text-muted transition hover:border-text-dim hover:text-text sm:text-sm"
              aria-label="Cerrar sesión"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden sm:inline">Cerrar sesión</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {/* Heading + Feedback */}
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-text sm:text-3xl">Inventario</h1>
            <p className="mt-1 text-sm text-text-muted">
              Gestioná precios, visibilidad y costos privados de tus repuestos.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              void loadAdminData();
            }}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-2 text-xs font-medium text-text-muted transition hover:border-text-dim hover:text-text disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
        </div>

        {feedback && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 rounded-xl border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-primary"
          >
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {feedback}
            </span>
            <button
              type="button"
              onClick={() => setFeedback(null)}
              aria-label="Cerrar aviso"
              className="rounded p-0.5 hover:bg-primary/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {dataError && (
          <div
            role="alert"
            className="flex items-start justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/15 px-4 py-3 text-sm text-red-300"
          >
            <span className="inline-flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              {dataError}
            </span>
            <button
              type="button"
              onClick={() => setDataError(null)}
              aria-label="Cerrar error"
              className="rounded p-0.5 hover:bg-destructive/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* KPI Cards */}
        <section aria-label="Resumen del inventario" className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4">
          <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <p className="text-xs font-medium text-text-muted">Total repuestos</p>
            <p className="mt-2 text-2xl font-bold text-text sm:text-3xl">{kpis.total}</p>
            <p className="mt-1 text-xs text-text-dim">
              {existingCategories.length} {existingCategories.length === 1 ? 'categoría' : 'categorías'}
            </p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <p className="text-xs font-medium text-text-muted">Activos / Pausados</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-bold text-primary sm:text-3xl">{kpis.activeCount}</span>
              <span className="text-lg font-medium text-text-dim">/</span>
              <span className="text-2xl font-bold text-text-muted sm:text-3xl">{kpis.pausedCount}</span>
            </div>
            <p className="mt-1 text-xs text-text-dim">Visibilidad en la tienda</p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-text-muted">
              <Lock className="h-3.5 w-3.5 text-amber" />
              Con costos cargados
            </p>
            <p className="mt-2 text-2xl font-bold text-text sm:text-3xl">{kpis.withCostsCount}</p>
            <p className="mt-1 text-xs text-text-dim">{kpis.costPct}% del catálogo</p>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-4 sm:p-5">
            <p className="flex items-center gap-1.5 text-xs font-medium text-text-muted">
              <TrendingUp className="h-3.5 w-3.5 text-primary" />
              Margen promedio
            </p>
            <p
              className={`mt-2 text-2xl font-bold sm:text-3xl ${
                kpis.avgMargin !== null ? getMarginTextColor(kpis.avgMargin) : 'text-text-dim'
              }`}
            >
              {kpis.avgMargin !== null ? formatPercent(kpis.avgMargin) : '—'}
            </p>
            <p className="mt-1 text-xs text-text-dim">
              {kpis.marginCount > 0
                ? `En ${kpis.marginCount} ${kpis.marginCount === 1 ? 'calidad' : 'calidades'} con costo`
                : 'Cargá costos para medirlo'}
            </p>
          </div>
        </section>

        {/* Action Bar */}
        <section className="rounded-2xl border border-border bg-surface p-3.5 sm:p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-dim" />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscá por nombre, código o subcategoría…"
                  aria-label="Buscar repuestos"
                  className="w-full rounded-xl border border-border bg-bg py-2.5 pl-9 pr-9 text-base text-text placeholder:text-text-dim transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 sm:text-sm"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    aria-label="Limpiar búsqueda"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-text-dim hover:text-text"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filtrar por categoría"
                className="rounded-xl border border-border bg-bg px-3 py-2.5 text-base text-text transition focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30 sm:text-sm"
              >
                <option value="all">Todas las categorías</option>
                {existingCategories.map((c) => (
                  <option key={c} value={c}>
                    {getCategoryMeta(c).label}
                  </option>
                ))}
              </select>

              <div
                role="group"
                aria-label="Filtrar por estado"
                className="inline-flex rounded-xl border border-border bg-bg p-1"
              >
                {(
                  [
                    { value: 'all', label: 'Todos' },
                    { value: 'active', label: 'Activos' },
                    { value: 'paused', label: 'Pausados' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStatusFilter(opt.value)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      statusFilter === opt.value
                        ? 'bg-surface-elevated text-text shadow-sm'
                        : 'text-text-dim hover:text-text'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 sm:justify-end">
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-sm font-semibold text-text transition hover:border-text-dim sm:flex-initial"
              >
                <Upload className="h-4 w-4 text-amber" />
                Importar CSV
              </button>
              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-primary-hover sm:flex-initial"
              >
                <Plus className="h-4 w-4" />
                Nuevo repuesto
              </button>
            </div>
          </div>
        </section>

        {/* Product List */}
        {loadingData && products.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-border bg-surface py-16">
            <Loader2 className="h-7 w-7 animate-spin text-primary" />
            <p className="text-sm text-text-muted">Cargando inventario…</p>
          </div>
        ) : products.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface px-6 py-14 text-center">
            <h2 className="text-lg font-bold text-text">Todavía no cargaste repuestos</h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-text-muted">
              Podés crear tu primer repuesto manualmente o importar tu planilla CSV completa en un solo paso.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl border border-border bg-surface-elevated px-4 py-2.5 text-sm font-semibold text-text transition hover:border-text-dim"
              >
                <Upload className="h-4 w-4 text-amber" />
                Importar CSV
              </button>
              <button
                type="button"
                onClick={handleOpenCreate}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-2.5 text-sm font-bold text-zinc-950 transition hover:bg-primary-hover"
              >
                <Plus className="h-4 w-4" />
                Nuevo repuesto
              </button>
            </div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-border bg-surface px-6 py-12 text-center">
            <p className="text-base font-semibold text-text">No encontramos repuestos con esos filtros</p>
            <p className="mt-1 text-sm text-text-muted">Probá cambiando la búsqueda o limpiando los filtros.</p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-xl border border-border bg-surface-elevated px-4 py-2 text-xs font-semibold text-text transition hover:border-text-dim"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <>
            <p className="text-xs text-text-dim">
              Mostrando <span className="font-semibold text-text-muted">{filteredProducts.length}</span> de{' '}
              <span className="font-semibold text-text-muted">{products.length}</span> repuestos
            </p>

            {/* Desktop Table */}
            <div className="hidden overflow-x-auto rounded-2xl border border-border bg-surface md:block">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-elevated text-xs font-semibold uppercase tracking-wide text-text-muted">
                    <th className="px-4 py-3">Repuesto</th>
                    <th className="px-4 py-3">Categoría</th>
                    <th className="px-4 py-3">Precios · Costos privados · Margen</th>
                    <th className="px-4 py-3 text-center">Estado</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredProducts.map((product) => {
                    const cost = costsMap.get(product.id);
                    const catMeta = getCategoryMeta(product.cat);
                    const isToggling = togglingIds.has(product.id);
                    const activeTiers = PRICE_TIERS.filter(
                      (t) =>
                        typeof product.prices[t.key] === 'number' ||
                        typeof cost?.costs[t.key] === 'number'
                    );

                    return (
                      <tr
                        key={product.id}
                        className={`transition hover:bg-surface-elevated/40 ${
                          !product.active ? 'opacity-70' : ''
                        }`}
                      >
                        <td className="px-4 py-3.5 align-top">
                          <div className="flex items-start gap-3">
                            <ProductThumbnail name={product.name} img={product.img} />
                            <div className="min-w-0">
                              <p className="font-semibold leading-snug text-text">{product.name}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                                {product.codigo ? (
                                  <span className="rounded bg-bg px-1.5 py-0.5 font-mono text-[11px] text-text-muted">
                                    {product.codigo}
                                  </span>
                                ) : (
                                  <span className="text-[11px] text-text-dim">Sin código</span>
                                )}
                                {cost?.notes && (
                                  <span
                                    title={cost.notes}
                                    className="inline-flex items-center gap-1 rounded bg-amber/10 px-1.5 py-0.5 text-[10px] font-medium text-amber"
                                  >
                                    <Lock className="h-2.5 w-2.5" />
                                    Nota
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${catMeta.badgeClass}`}
                          >
                            {catMeta.emoji} {catMeta.shortLabel}
                          </span>
                          <p className="mt-1.5 text-xs font-medium text-text-muted">{product.subcat}</p>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          {activeTiers.length === 0 ? (
                            <span className="text-xs italic text-text-dim">Consultar precio</span>
                          ) : (
                            <div className="space-y-1.5">
                              {activeTiers.map((tier) => {
                                const sale = product.prices[tier.key];
                                const unitCost = cost?.costs[tier.key];
                                const margin = calculateMargin(sale, unitCost);
                                return (
                                  <div
                                    key={tier.key}
                                    className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs"
                                  >
                                    <span className="inline-flex min-w-[82px] items-center gap-1.5 font-medium text-text-muted">
                                      <span className={`h-2 w-2 rounded-full ${tier.dotClass}`} />
                                      {tier.label}
                                    </span>
                                    <span className="font-semibold text-text">
                                      {typeof sale === 'number' ? formatBs(sale) : '—'}
                                    </span>
                                    <span className="text-text-dim">/</span>
                                    <span className="text-amber">
                                      {typeof unitCost === 'number' ? `Costo ${formatBs(unitCost)}` : 'Sin costo'}
                                    </span>
                                    {margin && (
                                      <span
                                        className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${getMarginBadgeClass(
                                          margin.percent
                                        )}`}
                                      >
                                        {formatPercent(margin.percent)}
                                      </span>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </td>

                        <td className="px-4 py-3.5 text-center align-top">
                          <div className="inline-flex flex-col items-center gap-1">
                            <button
                              type="button"
                              role="switch"
                              aria-checked={product.active}
                              aria-label={`${product.active ? 'Pausar' : 'Activar'} ${product.name}`}
                              disabled={isToggling}
                              onClick={() => {
                                void handleToggleActive(product);
                              }}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-50 ${
                                product.active ? 'bg-primary' : 'bg-zinc-700'
                              }`}
                            >
                              <span
                                className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                                  product.active ? 'translate-x-5.5' : 'translate-x-1'
                                }`}
                              />
                            </button>
                            <span className="text-[10px] font-medium text-text-dim">
                              {product.active ? 'Activo' : 'Pausado'}
                            </span>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right align-top">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(product)}
                              aria-label={`Editar ${product.name}`}
                              className="rounded-lg border border-border bg-surface-elevated p-2 text-text-muted transition hover:border-primary hover:text-primary"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(product);
                              }}
                              aria-label={`Eliminar ${product.name}`}
                              className="rounded-lg border border-border bg-surface-elevated p-2 text-text-muted transition hover:border-destructive hover:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="space-y-3 md:hidden">
              {filteredProducts.map((product) => {
                const cost = costsMap.get(product.id);
                const catMeta = getCategoryMeta(product.cat);
                const isToggling = togglingIds.has(product.id);
                const activeTiers = PRICE_TIERS.filter(
                  (t) =>
                    typeof product.prices[t.key] === 'number' ||
                    typeof cost?.costs[t.key] === 'number'
                );

                return (
                  <article
                    key={product.id}
                    className={`rounded-2xl border border-border bg-surface p-4 ${
                      !product.active ? 'opacity-75' : ''
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <ProductThumbnail name={product.name} img={product.img} />
                        <div className="min-w-0">
                          <h2 className="font-semibold leading-snug text-text">{product.name}</h2>
                          {product.codigo && (
                            <p className="mt-0.5 font-mono text-[11px] text-text-muted">{product.codigo}</p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${catMeta.badgeClass}`}
                            >
                              {catMeta.emoji} {catMeta.shortLabel}
                            </span>
                            <span className="text-[11px] text-text-muted">{product.subcat}</span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        role="switch"
                        aria-checked={product.active}
                        aria-label={`${product.active ? 'Pausar' : 'Activar'} ${product.name}`}
                        disabled={isToggling}
                        onClick={() => {
                          void handleToggleActive(product);
                        }}
                        className={`relative mt-1 inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors disabled:opacity-50 ${
                          product.active ? 'bg-primary' : 'bg-zinc-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-4.5 w-4.5 transform rounded-full bg-white shadow transition-transform ${
                            product.active ? 'translate-x-5.5' : 'translate-x-1'
                          }`}
                        />
                      </button>
                    </div>

                    <div className="mt-3 rounded-xl border border-border bg-bg/70 p-3">
                      {activeTiers.length === 0 ? (
                        <p className="text-xs italic text-text-dim">Sin precios cargados (Consultar)</p>
                      ) : (
                        <div className="space-y-2">
                          {activeTiers.map((tier) => {
                            const sale = product.prices[tier.key];
                            const unitCost = cost?.costs[tier.key];
                            const margin = calculateMargin(sale, unitCost);
                            return (
                              <div key={tier.key} className="flex items-center justify-between gap-2 text-xs">
                                <span className="inline-flex items-center gap-1.5 font-medium text-text-muted">
                                  <span className={`h-2 w-2 rounded-full ${tier.dotClass}`} />
                                  {tier.label}
                                </span>
                                <div className="flex flex-wrap items-center justify-end gap-1.5">
                                  <span className="font-semibold text-text">
                                    {typeof sale === 'number' ? formatBs(sale) : '—'}
                                  </span>
                                  {typeof unitCost === 'number' && (
                                    <span className="text-[11px] text-amber">({formatBs(unitCost)})</span>
                                  )}
                                  {margin && (
                                    <span
                                      className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${getMarginBadgeClass(
                                        margin.percent
                                      )}`}
                                    >
                                      {formatPercent(margin.percent)}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-text-dim">
                        {product.active ? 'Visible en la tienda' : 'Pausado (oculto)'}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(product)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3.5 py-2 text-xs font-medium text-text transition hover:border-primary"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(product);
                              }}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-3.5 py-2 text-xs font-medium text-red-400 transition hover:border-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Borrar
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </main>

      {/* Modals */}
      <ProductFormModal
        open={formOpen}
        product={editingProduct}
        cost={editingProduct ? costsMap.get(editingProduct.id) ?? null : null}
        existingCategories={existingCategories}
        existingSubcategories={existingSubcategories}
        onClose={() => setFormOpen(false)}
        onSaved={handleProductSaved}
      />

      <CsvImportModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onImported={handleCsvImported}
      />

      <DeleteConfirmModal
        product={deleteTarget}
        deleting={deleting}
        error={deleteError}
        onCancel={() => {
          setDeleteError(null);
          setDeleteTarget(null);
        }}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}

export default function AdminPage() {
  return (
    <AuthProvider>
      <AdminPageContent />
    </AuthProvider>
  );
}
