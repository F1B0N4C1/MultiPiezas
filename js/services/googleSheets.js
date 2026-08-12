/**
 * googleSheets.js — Servicio de acceso a Google Sheets (API oficial v4).
 *
 * Responsabilidad única: traer y parsear los productos desde la hoja de
 * cálculo, y escribir el resultado en `state.products`. No conoce nada
 * de filtros, carrito ni WhatsApp.
 */
import { CONFIG } from "../config/config.js";
import { state } from "../state/appState.js";
import { dom } from "../utils/dom.js";

/** Retry automático con backoff exponencial */
export async function withRetry(fn, maxAttempts = 3, baseDelay = 1000) {
    let lastError;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
            return await fn();
        } catch (e) {
            lastError = e;
            const delay = baseDelay * Math.pow(2, attempt - 1);
            console.warn(`⚠️ Intento ${attempt} de ${maxAttempts} falló. Reintentando en ${delay}s...`);
            await new Promise((resolve) => setTimeout(resolve, delay));
        }
    }
    throw lastError;
}

/**
 * Obtiene el nombre de la primera pestaña (tab) del Sheet.
 * @returns {Promise<string>}
 */
async function fetchSheetTabName() {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${CONFIG.SHEET_ID}?key=${CONFIG.GOOGLE_API_KEY}&fields=sheets.properties.title`;
    const res = await fetch(url);
    if (!res.ok) {
        const errBody = await res.json().catch(() => null);
        throw new Error(`HTTP ${res.status} (metadata): ${errBody?.error?.message || "sin detalle"}`);
    }
    const data = await res.json();
    const sheetName = data.sheets?.[0]?.properties?.title;
    if (!sheetName) throw new Error("No se encontró ninguna pestaña en el Sheet");
    return sheetName;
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
 * Convierte filas crudas del Sheet en objetos de producto.
 * Encabezados esperados: id, name, cat, subcat, price, img, desc.
 * @param {Array<Array<string>>} rows
 * @returns {Array<object>}
 */
export function parseSheetRows(rows) {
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
                price: obj.price || "Consultar",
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
export function showSheetError(msg) {
    hideSheetError();
    const container = document.querySelector(".container");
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
                id, name, cat, subcat, price, img, desc
            </code>
        </p>
    `;
    if (dom.grid && dom.grid.parentNode) dom.grid.parentNode.insertBefore(div, dom.grid);
    else container.appendChild(div);
}

/** Elimina el bloque de error de Sheets si está presente. */
export function hideSheetError() {
    const err = document.getElementById("sheet-error");
    if (err) err.remove();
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
        const cacheOk = await import("../state/appState.js")
            .then((mod) => mod.loadFromLocalStorage())
            .then((usedCache) => usedCache);

        if (cacheOk) {
            console.log("✅ Usando productos en caché de localStorage");
            hideSheetError();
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
        try {
            rows = await withRetry(fetchFn, 3, 2);
        } catch (fetchError) {
            // Fetch falló después de 3 intentos: verificar si hay datos en localStorage expirados
            console.error("❌ Google Sheets inaccesible después de reintentos", fetchError);

            // Intentar usar caché expirado con aviso al usuario
            const { state: appState } = await import("../state/appState.js");
            const raw = localStorage.getItem("multipiezas-state");
            if (raw) {
                try {
                    const { products, timestamp } = JSON.parse(raw);
                    const now = Date.now();
                    const expired = (now - timestamp) >= appState.CACHE_TTL * 60 * 1000;

                    if (products && products.length > 0) {
                        // Usar datos expirados pero informar al usuario
                        state.products = products;
                        console.warn("🟡 Usando productos expirados de localStorage (modo offline degradado)");
                        // main.js llamará a renderProducts() después
                        hideSheetError();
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
            // Guardar en caché para próxima visita
            import("../state/appState.js")
                .then((mod) => mod.saveToLocalStorage())
                .catch(() => {});
            console.log(`✅ ${state.products.length} productos cargados desde Google Sheets ("${sheetName}")`);
            hideSheetError();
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