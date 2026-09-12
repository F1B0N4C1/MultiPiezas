/**
 * googleSheets.js — Servicio de acceso a Google Sheets (API oficial v4).
 *
 * Responsabilidad única: traer y parsear los productos desde la hoja de
 * cálculo, y escribir el resultado en `state.products`. No conoce nada
 * de filtros, carrito ni WhatsApp.
 */
import { CONFIG, PRICE_TIERS } from "../config/config.js";
import { state, saveToLocalStorage } from "../state/appState.js";
import { dom } from "../utils/dom.js";

/**
 * Tiempo máximo de espera por intento de fetch a Sheets, en ms. Sin esto,
 * un fetch que se CUELGA (no falla, simplemente nunca responde) no dispara
 * ningún reintento: withRetry solo reacciona a errores, y una promesa
 * colgada no es un error todavía. AbortController fuerza que, pasado este
 * tiempo, cuente como fallo real.
 */
const FETCH_TIMEOUT_MS = 8000;

/** Retry automático con backoff exponencial */
async function withRetry(fn, maxAttempts = 3, baseDelay = 1000) {
    let lastError;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            return await fn();
        } catch (e) {
            lastError = e;

            // Si era el último intento, no tiene sentido calcular ni esperar
            // un delay de backoff: no habrá un intento siguiente que lo
            // aproveche. Salimos del loop y lanzamos el error ya mismo.
            if (attempt === maxAttempts) {
                console.warn(`⚠️ Intento ${attempt} de ${maxAttempts} falló. Sin más reintentos.`);
                break;
            }

            const delay = baseDelay * Math.pow(2, attempt - 1);
            console.warn(`⚠️ Intento ${attempt} de ${maxAttempts} falló. Reintentando en ${delay}s...`);
            await new Promise((resolve) => setTimeout(resolve, delay));
        }
    }
    throw lastError;
}

/**
 * Trae todos los valores crudos (array de arrays) de una pestaña del Sheet.
 * @param {string} sheetName
 * @returns {Promise<Array<Array<string>>>}
 */
async function fetchSheetValues(sheetName) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SHEET_ID}/values/${encodeURIComponent(sheetName)}?key=${CONFIG.GOOGLE_API_KEY}`;

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) {
            const errBody = await res.json().catch(() => null);
            throw new Error(`HTTP ${res.status} (valores): ${errBody?.error?.message || "sin detalle"}`);
        }
        const data = await res.json();
        return data.values || [];
    } catch (e) {
        if (e.name === "AbortError") {
            throw new Error(`Sin respuesta de Google Sheets después de ${FETCH_TIMEOUT_MS / 1000}s`);
        }
        throw e;
    } finally {
        clearTimeout(timeoutId);
    }
}

/**
 * Arma el array `prices` de un producto a partir de las columnas de
 * calidad definidas en PRICE_TIERS (config.js). Una columna vacía para
 * esa fila simplemente no genera tier — no todos los productos van a
 * tener las 3 calidades cargadas.
 * @param {object} obj - fila ya mapeada a {header: valor}
 * @returns {Array<{key:string,label:string,color:string,amount:number}>}
 */
function parsePrices(obj) {
    return PRICE_TIERS
        .map((tier) => {
            const digits = (obj[tier.key] || "").replace(/\D/g, "");
            if (!digits) return null;
            return { ...tier, amount: parseInt(digits, 10) };
        })
        .filter(Boolean);
}

/**
 * Convierte filas crudas del Sheet en objetos de producto.
 * Encabezados esperados: id, name, cat, subcat, genuino, japones, alternativo, img, desc.
 * @param {Array<Array<string>>} rows
 * @returns {Array<object>}
 */
function parseSheetRows(rows) {
    if (rows.length < 2) return [];

    const headers = rows[0].map((h) => (h || "").toString().toLowerCase().trim());

    return rows
        .slice(1)
        .map((row, i) => {
            if (!row || row.length === 0) return null;
            const obj = {};
            headers.forEach((h, j) => (obj[h] = (row[j] ?? "").toString().trim()));

            return {
                id: parseInt(obj.id) || i + 1,
                name: obj.name || "Sin nombre",
                cat: (obj.cat || "auto").toLowerCase(),
                subcat: obj.subcat || "Otros",
                prices: parsePrices(obj),
                img: obj.img || "",
                desc: obj.desc || "",
            };
        })
        .filter((p) => p !== null);
}

/**
 * Muestra un bloque de error visible cuando no hay productos disponibles.
 * @param {string} msg
 */
function showSheetError(msg) {
    hideSheetError();
    const div = document.createElement("div");
    div.id = "sheet-error";
    div.style.cssText =
        "background:#2a0a0a; border:1px solid #ef4444; color:#fca5a5; padding:2rem; border-radius:8px; margin:2rem 0; text-align:center;";
    div.innerHTML = `
        <h3 style="margin-bottom:0.5rem; color:#ef4444;">⚠️ Sin productos disponibles</h3>
        <p style="margin-bottom:1rem;">${msg}</p>
        <p style="font-size:0.875rem; color:#a1a1aa;">
            Verifica que la hoja tenga los encabezados:<br>
            <code style="background:rgba(255,255,255,0.1); padding:0.25rem 0.5rem; border-radius:4px;">
                id, name, cat, subcat, genuino, japones, alternativo, img, desc
            </code>
        </p>
    `;
    // dom.grid siempre existe (está en el HTML estático), así que este es
    // el único camino real. Antes había un fallback a document.querySelector(".container")
    // que apuntaba al header por error y nunca se ejecutaba — código muerto, se saca.
    dom.grid.parentNode.insertBefore(div, dom.grid);
}

/** Elimina el bloque de error de Sheets si está presente. */
function hideSheetError() {
    const err = document.getElementById("sheet-error");
    if (err) err.remove();
}

/**
 * Muestra un aviso visible (no bloqueante) de que el catálogo mostrado
 * son datos vencidos de localStorage, no la versión actual de Sheets
 * (modo offline degradado: el fetch falló después de todos los reintentos).
 */
function showStaleDataBanner() {
    hideStaleDataBanner();
    const div = document.createElement("div");
    div.id = "stale-data-banner";
    div.style.cssText =
        "background:#2a1f0a; border:1px solid #f59e0b; color:#fcd34d; padding:0.875rem 1.25rem; border-radius:8px; margin-bottom:1.5rem; text-align:center; font-size:0.875rem;";
    div.textContent =
        "\u26a0\ufe0f No pudimos actualizar el cat\u00e1logo en este momento. Est\u00e1s viendo datos guardados que podr\u00edan no ser los m\u00e1s recientes.";
    dom.grid.parentNode.insertBefore(div, dom.grid);
}

/** Elimina el aviso de datos vencidos si está presente. */
function hideStaleDataBanner() {
    const banner = document.getElementById("stale-data-banner");
    if (banner) banner.remove();
}

/**
 * Limpia `state.selected` de IDs que ya no existen en `state.products`.
 * Esto ocurre cuando el usuario selecciona items y luego se recargan los
 * productos del Sheet (algunos fueron eliminados). Sin limpieza, los IDs
 * "fantasma" se conservan en state.selected, el contador del carrito mentiría,
 * y el mensaje de WhatsApp podría llegar incompleto.
 * Se ejecuta silenciosamente (sin aviso al usuario).
 */
export function cleanupObsoleteSelections() {
    const productsById = new Map(state.products.map(p => [p.id, p]));
    const toRemove = [];
    for (const selectedId of state.selected) {
        if (!productsById.has(selectedId)) {
            toRemove.push(selectedId);
        }
    }
    if (toRemove.length > 0) {
        toRemove.forEach(id => state.selected.delete(id));
        console.log(`📐 Limpieza: se quitaron ${toRemove.length} selección/es obsoleta(s) que ya no existen en el catálogo (IDs: ${toRemove.join(", ")})`);
    }

    // Mismo criterio para la calidad elegida por producto (state.selectedTier):
    // si el producto ya no existe, O si esa calidad puntual ya no está
    // disponible (columna vaciada en el Sheet), la elección quedó huérfana.
    // No es un fix de bug -- getActiveTier() ya cae a cheapestPrice() como
    // fallback si el key elegido no existe -- es limpieza de datos para
    // que no se acumule basura en localStorage sesión tras sesión.
    for (const [id, tierKey] of [...state.selectedTier.entries()]) {
        const product = productsById.get(id);
        const tierStillExists = product && product.prices.some((t) => t.key === tierKey);
        if (!tierStillExists) state.selectedTier.delete(id);
    }
}

/**
 * Descarga productos frescos de Sheets (con retry) y actualiza state.products.
 * A diferencia de la vieja loadProductsFromSheet(), esta función NO mira
 * el caché para decidir si hace falta o no -- eso ya lo resolvió el
 * llamador via appState.getCacheStatus() (ver main.js). Esta función solo
 * sabe hacer una cosa: intentar traer datos nuevos, y comunicar el
 * resultado de forma distinta según si ya había algo válido en pantalla.
 *
 * @param {boolean} hasFallbackData - true si state.products YA tenía algo
 *   utilizable para mostrar (caché vencido, status "stale") antes de
 *   llamar a esta función. Cambia cómo se comunica una falla:
 *     - true  -> banner discreto (showStaleDataBanner), el catálogo que ya
 *       estaba en pantalla se queda tal cual, sin taparlo.
 *     - false -> error de página completa (showSheetError), porque no hay
 *       nada bueno que mostrar en su lugar.
 * @returns {Promise<boolean>} true si logró actualizar con datos frescos.
 */
export async function refreshProductsFromSheet(hasFallbackData) {
    if (!CONFIG.GOOGLE_API_KEY) {
        console.error("Falta configurar GOOGLE_API_KEY en config.js");
        if (!hasFallbackData) {
            dom.grid.innerHTML = "";
            dom.noResults.classList.remove("hidden");
            showSheetError("Falta configurar GOOGLE_API_KEY en config.js");
        }
        return false;
    }

    const sheetName = CONFIG.SHEET_TAB || "InventarioMP";

    // Reintentos con base de 1.5s (delay real: 1.5s antes del 2º intento).
    // Bajado de 3 a 2 intentos: con el patrón stale-while-revalidate, el
    // usuario ya está viendo el catálogo (fresco o vencido) mientras esto
    // corre en segundo plano -- ya no hay nadie mirando fijo el skeleton en
    // el caso común, así que no se justifica alargar la espera. También
    // reduce cuánto amplifica cada visitante un escenario de cuota agotada.
    let rows;
    try {
        rows = await withRetry(() => fetchSheetValues(sheetName), 2, 1500);
    } catch (fetchError) {
        console.error("❌ Google Sheets inaccesible después de reintentos", fetchError);
        if (hasFallbackData) {
            cleanupObsoleteSelections();
            showStaleDataBanner();
        } else {
            dom.grid.innerHTML = "";
            dom.noResults.classList.remove("hidden");
            showSheetError("Google Sheets inaccesible y no hay datos guardados localmente. Verifica tu conexión.");
        }
        return false;
    }

    const parsed = parseSheetRows(rows);

    if (parsed.length === 0) {
        if (hasFallbackData) {
            // Hay datos vencidos en pantalla; una hoja vacía probablemente sea
            // un error temporal del lado de Sheets, no que el catálogo real se
            // vació -- avisar sin tapar lo que ya se veía.
            showStaleDataBanner();
        } else {
            dom.grid.innerHTML = "";
            dom.noResults.classList.remove("hidden");
            showSheetError("La hoja de cálculo está vacía. Agrega productos en Google Sheets o trabaja en modo offline con datos locales.");
        }
        return false;
    }

    state.products = parsed;
    cleanupObsoleteSelections();
    saveToLocalStorage();
    console.log(`✅ ${state.products.length} productos actualizados desde Google Sheets ("${sheetName}")`);
    hideSheetError();
    hideStaleDataBanner();
    return true;
}