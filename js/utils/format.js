/**
 * format.js — Utilidades de formateo y normalización de texto.
 */

/**
 * Normaliza texto para comparaciones de búsqueda: minúsculas y sin acentos.
 * @param {string} str
 * @returns {string}
 */
export function normalizeText(str) {
    return (str || "")
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
}
