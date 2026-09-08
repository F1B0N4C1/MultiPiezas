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

/**
 * Formatea un monto numérico como precio en bolivianos: 18500 -> "18.500 Bs."
 * @param {number} amount
 * @returns {string}
 */
export function formatBs(amount) {
    return `${amount.toLocaleString("es-BO")} Bs.`;
}
