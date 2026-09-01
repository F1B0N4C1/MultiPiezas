/**
 * pagination.js — Controles "anterior / siguiente" del catálogo.
 *
 * No decide el tamaño de página ni el clamp de límites — eso vive en
 * products.js (updatePaginationControls), que es quien conoce el total
 * real de resultados tras filtrar y ordenar. Este módulo solo mueve
 * state.currentPage y pide un repintado.
 */
import { state } from "../state/appState.js";
import { dom } from "../utils/dom.js";
import { renderProducts } from "./products.js";

/** Lleva el scroll al inicio del catálogo tras cambiar de página. */
function scrollToCatalog() {
    dom.catalogSection?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Registra los listeners de los botones prev/next de paginación. */
export function bindPaginationEvents() {
    if (!dom.prevPageBtn || !dom.nextPageBtn) return;

    dom.prevPageBtn.addEventListener("click", () => {
        if (state.currentPage <= 1) return;
        state.currentPage--;
        renderProducts();
        scrollToCatalog();
    });

    dom.nextPageBtn.addEventListener("click", () => {
        state.currentPage++;
        renderProducts(); // si currentPage se pasó del total, products.js lo clampea solo
        scrollToCatalog();
    });
}
