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
 * Extrae el valor numérico de un string de precio (ej. "Bs 120" -> 120).
 * Si no hay dígitos (ej. "Consultar"), devuelve -Infinity a propósito:
 * en orden ascendente esos productos quedan primero (sensación de
 * "no es caro"), y en descendente quedan últimos — sin necesidad de
 * un caso especial en el comparador de sort.
 * @param {string} priceStr
 * @returns {number}
 */
export function parsePrice(priceStr) {
    const digits = (priceStr || "").replace(/\D/g, "");
    return digits ? parseInt(digits, 10) : -Infinity;
}
