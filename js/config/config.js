/**
 * config.js — Constantes de configuración de la aplicación.
 *
 * SEGURIDAD: GOOGLE_API_KEY es pública (viaja en el bundle del cliente,
 * visible con F12) porque el proyecto es 100% estático en Netlify Free,
 * sin backend que la oculte. La protección real es la restricción por
 * HTTP referrer configurada en Google Cloud Console: la key solo
 * responde a pedidos desde los dominios autorizados ahí.
 *
 * Si en el futuro se agrega un backend (ej. Netlify Functions), recién
 * ahí tendría sentido mover esta key a una variable de entorno del
 * lado del servidor.
 */
export const CONFIG = Object.freeze({
    SHEET_ID: "1XnSq91BKGhaFLzOjVv_HM2m9wQtJlb48DEJDtYSSKcU",
    GOOGLE_API_KEY: "AIzaSyAjiWr2bS1OzOyLlDMRDTYyBwWNOV8JrK4",
    WHATSAPP_NUMBER: "59173617867",
    SHEET_TAB: "InventarioMP",
});

/**
 * PRICE_TIERS — calidades de repuesto disponibles y cómo se ven en el
 * selector de precio de cada card (ver js/utils/pricing.js y js/ui/products.js).
 * `key` DEBE coincidir exactamente con el encabezado de esa columna en el
 * Google Sheet (minúscula, sin tilde). Para agregar una calidad nueva:
 * 1 columna en el Sheet + 1 entrada acá — nada más cambia.
 */
export const PRICE_TIERS = Object.freeze([
    { key: "genuino", label: "Genuino", color: "var(--primary)" },
    { key: "japones", label: "Japonés", color: "var(--amber)" },
    { key: "alternativo", label: "Alternativo", color: "var(--blue)" },
]);
