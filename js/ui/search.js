/**
 * search.js — Búsqueda por texto dentro del catálogo.
 */
import { state } from "../state/appState.js";
import { dom } from "../utils/dom.js";
import { renderProducts } from "./products.js";

/** Registra los listeners del input de búsqueda y el botón "Limpiar búsqueda". */
export function bindSearchEvents() {
    if (!dom.searchInput) return;

    dom.searchInput.addEventListener("input", () => {
        state.searchQuery = dom.searchInput.value.trim();
        renderProducts();
    });

    if (dom.clearSearchBtn) {
        dom.clearSearchBtn.addEventListener("click", () => {
            dom.searchInput.value = "";
            state.searchQuery = "";
            renderProducts();
            dom.searchInput.focus();
        });
    }
}
