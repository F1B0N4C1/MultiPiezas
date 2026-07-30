/**
 * helpers.js — Utilidades generales de acceso a datos del estado.
 */
import { state } from "../state/appState.js";

/**
 * Busca un producto por id en el estado actual.
 * @param {number} id
 * @returns {object|undefined}
 */
export function findProductById(id) {
    return state.products.find((p) => p.id === id);
}
