/**
 * main.js — Punto de entrada de la aplicación.
 *
 * Carga los productos desde Google Sheets, construye la UI inicial
 * y registra todos los listeners. Cargado desde index.html como
 * <script type="module" src="js/main.js">.
 */
import { refreshProductsFromSheet, cleanupObsoleteSelections } from "./services/googleSheets.js";
import { buildCategoryFilters } from "./ui/filters.js";
import { renderProducts, renderSkeleton } from "./ui/products.js";
import { bindModalEvents } from "./ui/modal.js";
import { bindSearchEvents } from "./ui/search.js";
import { bindSortEvents } from "./ui/sort.js";
import { bindPaginationEvents } from "./ui/pagination.js";
import { bindStepsEvents } from "./ui/steps.js";
import { updateCartBadges, bindCartEvents } from "./features/cart.js";
import { bindWhatsappFloatEvents, initWhatsappFloatDocking } from "./features/whatsapp.js";
import { generateSchema, injectSchema } from "./utils/schema.js";
import { state, getCacheStatus } from "./state/appState.js";
import { dom } from "./utils/dom.js";

/** Registra todos los listeners de la aplicación. */
function bindAllEvents() {
    bindSearchEvents();
    bindSortEvents();
    bindPaginationEvents();
    bindStepsEvents();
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
 * Punto de entrada: rehidrata el catálogo desde localStorage (fresco o
 * vencido, ver getCacheStatus) y pinta de inmediato si hay algo usable --
 * sin esperar red. Si el caché está vencido o no existe, revalida contra
 * Sheets: en segundo plano si ya había algo en pantalla (stale-while-
 * revalidate), o bloqueante si es la primera visita y no hay nada que
 * mostrar todavía.
 */
async function init() {
    setFooterYear();
    renderSkeleton();

    const cacheStatus = getCacheStatus();

    if (cacheStatus !== "none") {
        // Hay productos ya en memoria (frescos o vencidos): pintar de
        // inmediato, sin esperar ninguna red.
        cleanupObsoleteSelections();
        buildCategoryFilters();
        renderProducts();
        updateCartBadges();
        bindAllEvents();
    }

    if (cacheStatus !== "fresh") {
        // Vencido o inexistente: hace falta revalidar contra Sheets.
        // hasFallbackData le dice a refreshProductsFromSheet si una falla debe
        // comunicarse con un banner discreto (ya hay algo en pantalla) o con
        // el error de página completa (no hay nada que mostrar todavía).
        const hasFallbackData = cacheStatus === "stale";
        const updated = await refreshProductsFromSheet(hasFallbackData);

        if (cacheStatus === "none") {
            // Primera visita (o caché de otra versión): recién ahora hay algo
            // que pintar y eventos que bindear por primera vez.
            buildCategoryFilters();
            renderProducts();
            updateCartBadges();
            bindAllEvents();
        } else if (updated) {
            // Ya estaba pintado con datos vencidos y la revalidación trajo
            // datos nuevos: refrescar en silencio. El diffing de
            // renderProducts() hace esto barato (no repinta todo el grid).
            renderProducts();
            updateCartBadges();
        }
        // Si updated === false y cacheStatus === "stale", refreshProductsFromSheet
        // ya mostró el banner de aviso -- el catálogo vencido se queda tal cual
        // en pantalla, no hay nada más que pintar.
    }

    // Inyectar schema JSON-LD para SEO (usa el estado final de state.products,
    // sea de caché fresco, vencido, o recién descargado).
    const schema = generateSchema(state.products);
    injectSchema(schema);
}

init();
