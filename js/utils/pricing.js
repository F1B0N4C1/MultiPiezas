/**
 * pricing.js — Selección del precio activo de un producto según su
 * calidad (Genuino / Japonés / Alternativo, ver config.js -> PRICE_TIERS).
 *
 * Un producto ya no tiene un solo `price`: tiene `prices`, un array con
 * un tier por cada columna del Sheet que vino con valor para esa fila
 * (ver parseSheetRows en services/googleSheets.js). Estas dos funciones
 * son el único lugar del código que decide "qué precio mostrar" —
 * products.js, whatsapp.js, modal.js y schema.js las usan en vez de
 * repetir esa lógica cada uno por su lado (DRY).
 */
import { state } from "../state/appState.js";

/**
 * Tier más barato disponible para un producto.
 * @param {Array<{key:string,label:string,color:string,amount:number}>} prices
 * @returns {{key:string,label:string,color:string,amount:number}|null} null si no hay ningún precio cargado
 */
export function cheapestPrice(prices) {
    if (!prices || prices.length === 0) return null;
    return prices.reduce((min, t) => (t.amount < min.amount ? t : min), prices[0]);
}

/**
 * Tier "activo" a mostrar para un producto: el que el usuario eligió en
 * el dropdown de su card (persistido en state.selectedTier), o si todavía
 * no eligió ninguno, el más barato ("Desde $X").
 * @param {object} p - producto
 * @returns {{key:string,label:string,color:string,amount:number}|null}
 */
export function getActiveTier(p) {
    const chosenKey = state.selectedTier.get(p.id);
    if (chosenKey) {
        const found = p.prices.find((t) => t.key === chosenKey);
        if (found) return found;
    }
    return cheapestPrice(p.prices);
}
