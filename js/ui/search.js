/**
 * search.js — Búsqueda por texto dentro del catálogo.
 */
import { state } from "../state/appState.js";
import { dom } from "../utils/dom.js";
import { renderProducts } from "./products.js";

/** Registra los listeners del input de búsqueda y el botón "Limpiar búsqueda". */
export function bindSearchEvents() {
    if (!dom.searchInput) return;

    // Debounce: espera 150ms sin tipear antes de repintar. Evita que cada
    // tecla dispare un renderProducts() completo (relevante en gama baja).
    let debounceTimer;
    dom.searchInput.addEventListener("input", () => {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            state.searchQuery = dom.searchInput.value.trim();
            state.currentPage = 1; // nueva búsqueda => volvemos a la primera página
            renderProducts();
        }, 150);
    });

    if (dom.clearSearchBtn) {
        dom.clearSearchBtn.addEventListener("click", () => {
            dom.searchInput.value = "";
            state.searchQuery = "";
            state.currentPage = 1;
            renderProducts();
            dom.searchInput.focus();
        });
    }
}
