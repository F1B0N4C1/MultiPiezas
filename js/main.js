/**
 * main.js — Punto de entrada de la aplicación.
 *
 * Carga los productos desde Google Sheets, construye la UI inicial
 * y registra todos los listeners. Cargado desde index.html como
 * <script type="module" src="js/main.js">.
 */
import { loadProductsFromSheet } from "./services/googleSheets.js";
import { buildCategoryFilters } from "./ui/filters.js";
import { renderProducts, renderSkeleton } from "./ui/products.js";
import { bindModalEvents } from "./ui/modal.js";
import { bindSearchEvents } from "./ui/search.js";
import { bindSortEvents } from "./ui/sort.js";
import { bindPaginationEvents } from "./ui/pagination.js";
import { updateCartBadges, bindCartEvents } from "./features/cart.js";
import { bindWhatsappFloatEvents, initWhatsappFloatDocking } from "./features/whatsapp.js";
import { generateSchema, injectSchema } from "./utils/schema.js";
import { state } from "./state/appState.js";
import { dom } from "./utils/dom.js";

/** Registra todos los listeners de la aplicación. */
function bindAllEvents() {
    bindSearchEvents();
    bindSortEvents();
    bindPaginationEvents();
    bindModalEvents();
    bindCartEvents();
    bindWhatsappFloatEvents();
    initWhatsappFloatDocking();
}

/** Actualiza el año del copyright en el footer (evita hardcodear el año en el HTML). */
function setFooterYear() {
    if (dom.copyrightYear) dom.copyrightYear.textContent = new Date().getFullYear();
}

/**
 * Punto de entrada: muestra skeletons de carga, descarga repuestos de Sheets,
 * construye filtros, pinta el catálogo y deja la UI del carrito lista.
 */
async function init() {
    setFooterYear();
    renderSkeleton();
    await loadProductsFromSheet();
    buildCategoryFilters();
    renderProducts();
    updateCartBadges();
    bindAllEvents();
    
    // Inyectar schema JSON-LD para SEO después de cargar productos
    const schema = generateSchema(state.products);
    injectSchema(schema);
}

init();
