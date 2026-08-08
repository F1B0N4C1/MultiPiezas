/**
 * config.js — Constantes de configuración de la aplicación.
 *
 * NOTA (roadmap, no bloqueante):
 * GOOGLE_API_KEY viaja en el bundle público del cliente porque el proyecto
 * corre 100% estático en Netlify Free. Si en el futuro se quiere ocultar
 * la key sin salir de Netlify Free, la opción natural es una Netlify
 * Function que actúe de proxy hacia Google Sheets. Ver docs/ADR/0004.
 */
export const CONFIG = Object.freeze({
    SHEET_ID: "1XnSq91BKGhaFLzOjVv_HM2m9wQtJlb48DEJDtYSSKcU",
    GOOGLE_API_KEY: "AIzaSyAjiWr2bS1OzOyLlDMRDTYyBwWNOV8JrK4",
    WHATSAPP_NUMBER: "59173617867",
    SHEET_TAB: "InventarioMP",
});
