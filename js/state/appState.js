/**
 * appState.js — Estado global de la aplicación.
 *
 * Se exporta un único objeto mutable `state`. Todos los módulos que
 * necesiten leer o escribir estado importan esta misma instancia
 * (no hay getters/setters intermedios por ahora; ver docs/Arquitectura.md
 * para el criterio de cuándo introducirlos).
 *
 * Contrato: cualquier módulo que modifique `state.selected` debe
 * disparar `notifySelectionChanged()` (features/cart.js) a continuación,
 * para mantener sincronizada la UI.
 */
export const state = {
    /** @type {Array<object>} Productos cargados desde Google Sheets. Sin datos locales. */
    products: [],
    /** @type {Set<number>} Ids de productos seleccionados para cotizar. */
    selected: new Set(),
    /** @type {string} Categoría activa del filtro ("todos", "auto", "moto"). */
    currentCat: "todos",
    /** @type {string} Subcategoría activa del filtro. */
    currentSubcat: "todos",
    /** @type {string} Texto de búsqueda actual. */
    searchQuery: "",
};
