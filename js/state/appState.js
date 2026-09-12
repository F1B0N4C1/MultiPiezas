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
/**
 * Ancho de viewport (px) a partir del cual el grid de productos pasa a 4
 * columnas -- debe coincidir con el @media (min-width) de .product-grid
 * en css/components/catalog.css. Duplicado a propósito: es un solo
 * número, y leerlo desde el CSS real requeriría matchMedia() con el
 * mismo valor hardcodeado igual -- no elimina la duplicación, solo la
 * esconde. Si cambia el breakpoint en el CSS, actualizar también acá.
 */
const DESKTOP_BREAKPOINT_PX = 1024;

/**
 * Calcula cuántos productos mostrar por página según el ancho de pantalla
 * al momento de cargar. Menos en celular (grid de 2 columnas, páginas muy
 * largas se sienten interminables al scrollear con el dedo) que en
 * desktop (grid de 4 columnas, donde 12 productos serían apenas 3 filas).
 * @returns {number}
 */
function getPageSizeForViewport() {
    return window.innerWidth >= DESKTOP_BREAKPOINT_PX ? 20 : 12;
}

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
    /** @type {number} Cantidad de productos por página. Se calcula una sola
     *  vez al cargar la página según el ancho de pantalla (ver
     *  getPageSizeForViewport arriba) -- no se recalcula si el usuario
     *  redimensiona la ventana después, a propósito (KISS): el caso real
     *  que importa es celular vs. desktop, no arrastrar el borde de una
     *  ventana de escritorio en vivo. */
    pageSize: getPageSizeForViewport(),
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
 * Consulta el caché de localStorage y rehidrata el estado en memoria si
 * corresponde. Reemplaza al viejo loadFromLocalStorage(): ese devolvía un
 * boolean que colapsaba dos situaciones distintas ("no hay nada" y "hay
 * datos pero vencidos") en el mismo `false`, lo que hacía imposible
 * pintar con datos vencidos mientras se revalida en segundo plano
 * (stale-while-revalidate) -- ver services/googleSheets.js.
 *
 * @returns {"fresh"|"stale"|"none"}
 *   - "fresh": hay productos y no vencieron el TTL. Quedaron cargados en
 *     state.products, no hace falta fetch.
 *   - "stale": hay productos pero vencieron el TTL. Igual quedan cargados
 *     en state.products para pintar de entrada; el llamador debe revalidar
 *     contra Sheets en segundo plano.
 *   - "none": no hay productos usables en caché (nunca se guardó, o la
 *     forma no coincide con CACHE_SCHEMA_VERSION). La selección del
 *     usuario (state.selected) igual se puede restaurar si estaba guardada
 *     -- no depende de si el catálogo de productos es válido.
 */
export function getCacheStatus() {
    try {
        const raw = localStorage.getItem("multipiezas-state");
        if (!raw) return "none";

        const { selected, products, timestamp, tierSelections, schemaVersion } = JSON.parse(raw);
        const cacheMatchesSchema = schemaVersion === CACHE_SCHEMA_VERSION;

        if (cacheMatchesSchema && products && products.length > 0) {
            state.products = products;
            deserializeSelection(selected || []);
            deserializeTierSelections(tierSelections);

            const isFresh = (Date.now() - timestamp) < CACHE_TTL * 60 * 1000;
            console.log(
                isFresh
                    ? "🟢 Caché de productos cargado de localStorage (fresco)"
                    : "🟡 Caché de productos cargado de localStorage (vencido, se revalida en segundo plano)"
            );
            return isFresh ? "fresh" : "stale";
        }

        // Sin productos usables (nunca hubo, o forma vieja incompatible).
        // La selección se puede restaurar igual -- es estado del usuario, no
        // depende de si el catálogo de productos en caché es válido.
        if (selected && selected.length > 0) {
            deserializeSelection(selected);
            if (cacheMatchesSchema) deserializeTierSelections(tierSelections);
        }
        return "none";
    } catch (e) {
        console.warn("No se pudo recuperar el estado de localStorage", e);
        return "none";
    }
}
