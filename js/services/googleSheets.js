/**
 * googleSheets.js — Servicio de acceso a Google Sheets (API oficial v4).
 *
 * Responsabilidad única: traer y parsear los productos desde la hoja de
 * cálculo, y escribir el resultado en `state.products`. No conoce nada
 * de filtros, carrito ni WhatsApp.
 */
import { CONFIG, PRICE_TIERS } from "../config/config.js";
import { state, loadFromLocalStorage, saveToLocalStorage, CACHE_SCHEMA_VERSION } from "../state/appState.js";
import { dom } from "../utils/dom.js";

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
    const res = await fetch(url);
    if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(`HTTP ${res.status} (valores): ${errBody?.error?.message || "sin detalle"}`);
    }
    const data = await res.json();
    return data.values || [];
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
function cleanupObsoleteSelections() {
    const validIds = new Set(state.products.map(p => p.id));
    const toRemove = [];
    for (const selectedId of state.selected) {
        if (!validIds.has(selectedId)) {
            toRemove.push(selectedId);
        }
    }
    if (toRemove.length > 0) {
        toRemove.forEach(id => state.selected.delete(id));
        console.log(`📐 Limpieza: se quitaron ${toRemove.length} selección/es obsoleta(s) que ya no existen en el catálogo (IDs: ${toRemove.join(", ")})`);
    }

    // Mismo criterio para la calidad elegida por producto (state.selectedTier):
    // si el producto ya no existe, esa elección tampoco tiene sentido.
    for (const id of [...state.selectedTier.keys()]) {
        if (!validIds.has(id)) state.selectedTier.delete(id);
    }
}

/**
 * Orquesta la carga completa de productos desde Google Sheets:
 * PRIMERO intenta usar el caché de localStorage (P8).
 * Si los datos son recientes (< CACHE_TTL minutos), los usa directamente.
 * Si no, hace fetch a Sheets con retry automático (backoff exponencial).
 * Si el fetch falla después de reintentos, usa datos en caché aún si expiraron
 * (modo offline degradado) y avisa al usuario.
 * Muestra mensajes diferenciados según el escenario.
 * @returns {Promise<void>}
 */
export async function loadProductsFromSheet() {
    try {
        // --- INTENTAR CARGAR CACHÉ (P8) ---
        const cacheOk = loadFromLocalStorage();

        if (cacheOk) {
            console.log("✅ Usando productos en caché de localStorage");
            // El caché ya fue rehidratado en loadFromLocalStorage(), así que ya
            // tiene los productos. Pero igual necesitamos limpiar selecciones
            // obsoletas: si el usuario seleccionó algo, recargó la página,
            // y luego alguien más editó el Sheet (borrando productos),
            // al volver a cargar caché el siguiente día, queremos evitar
            // contar "fantasmas" en el carrito.
            cleanupObsoleteSelections();
            hideSheetError();
            hideStaleDataBanner();
            return;
        }

        // No hay caché válido: intentar fetch a Sheets con retry
        if (!CONFIG.GOOGLE_API_KEY) {
            throw new Error("Falta configurar GOOGLE_API_KEY en config.js");
        }

        const sheetName = CONFIG.SHEET_TAB || "InventarioMP";

        // Wrap the fetch in retry con backoff exponencial
        const fetchFn = () => fetchSheetValues(sheetName);
        let rows;
        // Reintentos con base de 1.5s (delays reales: 1.5s antes del 2º intento,
        // 3s antes del 3º). Antes se pasaba "2" (2ms) por error: no le daba
        // tiempo real a la red ni a la cuota de Google para recuperarse.
        try {
            rows = await withRetry(fetchFn, 3, 1500);
        } catch (fetchError) {
            // Fetch falló después de 3 intentos: verificar si hay datos en localStorage expirados
            console.error("❌ Google Sheets inaccesible después de reintentos", fetchError);

            // Intentar usar caché aunque haya expirado, con aviso al usuario
            const raw = localStorage.getItem("multipiezas-state");
            if (raw) {
                try {
                    const { products, schemaVersion } = JSON.parse(raw);

                    // Mismo chequeo que loadFromLocalStorage(): un caché vencido
                    // de una forma de producto vieja (ej. `price` string en vez
                    // de `prices` array) rompe el render en silencio si se usa
                    // tal cual. Acá es el último recurso (Sheets caído), así que
                    // vale la pena la misma protección.
                    if (products && products.length > 0 && schemaVersion === CACHE_SCHEMA_VERSION) {
                        // Usar datos expirados pero informar al usuario
                        state.products = products;
                        console.warn("🟡 Usando productos expirados de localStorage (modo offline degradado)");
                        // Limpiar selecciones obsoletas antes de renderizar
                        cleanupObsoleteSelections();
                        // main.js llamará a renderProducts() después
                        hideSheetError();
                        showStaleDataBanner();
                        return;
                    }
                } catch (e) {
                    console.warn("No se pudieron leer datos expirados de localStorage", e);
                }
            }

            // Sin datos en absoluto: mostrar error grave
            throw new Error("Google Sheets inaccesible y no hay datos guardados localmente. Verifica tu conexión.");
        }

        const parsed = parseSheetRows(rows);

        if (parsed.length > 0) {
            state.products = parsed;
            // Limpiar selecciones obsoletas (en caso de que se hayan eliminado
            // productos del Sheet desde la última sesión del usuario).
            cleanupObsoleteSelections();
            // Guardar en caché para próxima visita
            saveToLocalStorage();
            console.log(`✅ ${state.products.length} productos cargados desde Google Sheets ("${sheetName}")`);
            hideSheetError();
            hideStaleDataBanner();
        } else {
            // Hoja vacía: incluso en modo offline, avisar
            dom.grid.innerHTML = "";
            dom.noResults.classList.remove("hidden");
            showSheetError("La hoja de cálculo está vacía. Agrega productos en Google Sheets o trabaja en modo offline con datos locales.");
        }
    } catch (e) {
        // Error final: mostrar mensaje amigable
        dom.grid.innerHTML = "";
        dom.noResults.classList.remove("hidden");
        showSheetError(e.message || "Error inesperado al cargar productos. Revisa la consola (F12) para más detalle.");
        console.error("Error crítico en loadProductsFromSheet:", e);
    }
}