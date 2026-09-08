/**
 * appState.js — Estado global de la aplicación.
 *
 * Se exporta un único objeto mutable `state`. Todos los módulos que
 * necesiten leer o escribir estado importan esta misma instancia
 * (no hay getters/setters intermedios por ahora).
 *
 * Contrato: cualquier módulo que modifique `state.selected` debe
 * disparar `notifySelectionChanged()` (features/cart.js) a continuación,
 * para mantener sincronizada la UI.
 *
 * Persistencia: `state.selected` y `state.products` se guardan en
 * `localStorage` para mantener el carrito y el catálogo entre sesiones.
 * Los productos usan caché con timestamp (ver CACHE_TTL más abajo).
 */
export const state = {
    /** @type {Array<object>} Productos cargados desde Google Sheets. Sin datos locales. */
    products: [],
    /** @type {Set<number>} Ids de productos seleccionados para cotizar. */
    selected: new Set(),
    /** @type {Map<number,string>} Calidad elegida por producto en el selector
     *  de precio de la card (id -> key de PRICE_TIERS). Si un producto no
     *  tiene entrada acá, se muestra/cotiza el tier más barato por defecto
     *  (ver utils/pricing.js -> getActiveTier). */
    selectedTier: new Map(),
    /** @type {string} Categoría activa del filtro ("todos", "auto", "moto"). */
    currentCat: "todos",
    /** @type {string} Subcategoría activa del filtro. */
    currentSubcat: "todos",
    /** @type {string} Texto de búsqueda actual. */
    searchQuery: "",
    /** @type {number} Página actual del catálogo (1-indexed). */
    currentPage: 1,
    /** @type {number} Cantidad de productos por página. Fijo por ahora. */
    pageSize: 20,
    /** @type {string} Orden activo: "default" | "name-asc" | "name-desc" | "price-asc" | "price-desc". */
    sortBy: "default",
};

/** Tiempo de vida del caché de productos en minutos (30 min por defecto) */
const CACHE_TTL = 30;

/**
 * Versión de la "forma" de los productos guardados en caché. Subíla cada
 * vez que cambie esa forma (ej: esto pasó recién al reemplazar `price`
 * (string) por `prices` (array) para el selector de calidad). Sin este
 * chequeo, un caché viejo pasa igual el filtro de TTL, se carga tal cual
 * quedó guardado, y cualquier código que asuma la forma nueva revienta en
 * silencio en medio del render — exactamente el tipo de bug que rompió el
 * catálogo recién.
 */
export const CACHE_SCHEMA_VERSION = 2;

/**
 * Serializa `state.selected` a array para guardar en localStorage.
 * @returns {number[]}
 */
function serializeSelection() {
    return Array.from(state.selected);
}

/**
 * Rehidrata `state.selected` desde array guardado en localStorage.
 * @param {number[]} serialized
 */
function deserializeSelection(serialized) {
    state.selected = new Set(serialized);
}

/** Serializa `state.selectedTier` (Map) a array de pares para localStorage. */
function serializeTierSelections() {
    return Array.from(state.selectedTier.entries());
}

/** Rehidrata `state.selectedTier` desde array de pares guardado. */
function deserializeTierSelections(serialized) {
    state.selectedTier = new Map(serialized || []);
}

/**
 * Guarda el estado actual en localStorage (selected + products con timestamp).
 */
export function saveToLocalStorage() {
    try {
        const selected = serializeSelection();
        const items = {
            selected: selected,
            tierSelections: serializeTierSelections(),
            products: state.products,
            timestamp: Date.now(),
            schemaVersion: CACHE_SCHEMA_VERSION,
        };
        localStorage.setItem("multipiezas-state", JSON.stringify(items));
    } catch (e) {
        console.warn("No se pudo guardar el estado en localStorage", e);
    }
}

/**
 * Intenta recuperar el estado guardado en localStorage.
 * Si los productos tienen menos de CACHE_TTL minutos, los usa como caché.
 * Si no hay datos o expiraron, retorna false.
 * @returns {boolean}
 */
export function loadFromLocalStorage() {
    try {
        const raw = localStorage.getItem("multipiezas-state");
        if (!raw) return false;

        const { selected, products, timestamp, tierSelections, schemaVersion } = JSON.parse(raw);
        const now = Date.now();
        const cacheMatchesSchema = schemaVersion === CACHE_SCHEMA_VERSION;

        // Si hay productos, la forma coincide con la actual, y no expiraron
        // (TTL), usarlos como caché.
        if (cacheMatchesSchema && products && products.length > 0 && (now - timestamp) < CACHE_TTL * 60 * 1000) {
            state.products = products;
            deserializeSelection(selected || []);
            deserializeTierSelections(tierSelections);
            console.log("🟢 Caché de productos cargado de localStorage");
            return true;
        }

        // Si solo hay selección guardada (productos expirados, inexistentes,
        // o de una forma vieja incompatible), restaurarla en memoria pero
        // retornar false: NO hay catálogo válido que mostrar,
        // loadProductsFromSheet() debe hacer fetch real igual. La elección de
        // calidad (tierSelections) solo se restaura si la forma coincide —
        // referencia claves ("genuino", etc.) que pudieron cambiar entre versiones.
        if (selected && selected.length > 0) {
            deserializeSelection(selected);
            if (cacheMatchesSchema) deserializeTierSelections(tierSelections);
            console.log("🟡 Selección restaurada; el catálogo se descargará de Sheets (caché de productos expirado o de otra versión)");
            return false;
        }

        return false;
    } catch (e) {
        console.warn("No se pudo recuperar el estado de localStorage", e);
        return false;
    }
}
