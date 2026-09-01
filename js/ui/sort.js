/**
 * sort.js — Selector de orden del catálogo (nombre / precio).
 */
import { state } from "../state/appState.js";
import { dom } from "../utils/dom.js";
import { renderProducts } from "./products.js";

/** Registra el listener del selector de orden (#sortSelect). */
export function bindSortEvents() {
    if (!dom.sortSelect) return;

    dom.sortSelect.addEventListener("change", () => {
        state.sortBy = dom.sortSelect.value;
        state.currentPage = 1; // nuevo orden => volvemos a la primera página
        renderProducts();
    });
}
