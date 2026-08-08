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
 * resuelve el nombre de la pestaña, trae los valores, los parsea
 * y actualiza `state.products`. Muestra un mensaje de error en el DOM
 * si algo falla o si la hoja está vacía.
 * @returns {Promise<void>}
 */
export async function loadProductsFromSheet() {
    try {
        if (!CONFIG.GOOGLE_API_KEY) {
            throw new Error("Falta configurar GOOGLE_API_KEY en config.js");
        }

        const sheetName = CONFIG.SHEET_TAB || "InventarioMP";
        const rows = await fetchSheetValues(sheetName);
        const parsed = parseSheetRows(rows);

        if (parsed.length > 0) {
            state.products = parsed;
            console.log(`✅ ${state.products.length} productos cargados desde Google Sheets ("${sheetName}")`);
            hideSheetError();
        } else {
            showSheetError("La hoja de cálculo está vacía. Agrega productos en Google Sheets.");
        }
    } catch (e) {
        showSheetError("No se pudo conectar con Google Sheets. Revisa la consola (F12) para más detalle.");
        console.error("Error:", e);
    }
}
