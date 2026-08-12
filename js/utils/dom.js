/**
 * dom.js — Referencias centralizadas a elementos del DOM e íconos SVG.
 *
 * Se resuelven una sola vez al cargar el módulo. Todos los demás módulos
 * importan `dom` en vez de volver a llamar a document.getElementById.
 */

export const dom = {
    grid: document.getElementById("productGrid"),
    modal: document.getElementById("cartModal"),
    cartItems: document.getElementById("cartItems"),
    catContainer: document.getElementById("catContainer"),
    subcatContainer: document.getElementById("subcatContainer"),
    noResults: document.getElementById("noResults"),
    searchInput: document.getElementById("searchInput"),
    clearSearchBtn: document.getElementById("clearSearch"),
    cartBadge: document.getElementById("cartBadge"),
    whatsappFloat: document.getElementById("whatsappFloat"),
    whatsappFloatText: document.getElementById("whatsappFloatText"),
    whatsappFloatCount: document.getElementById("whatsappFloatCount"),
    clientNameInput: document.getElementById("clientName"),
    clientNameError: document.getElementById("clientNameError"),
    clientCommentInput: document.getElementById("clientComment"),
    openCartBtn: document.getElementById("openCartBtn"),
    closeModalBtn: document.getElementById("closeModal"),
    clearCartBtn: document.getElementById("clearCart"),
    sendWhatsappBtn: document.getElementById("sendWhatsapp"),
};

export const ICONS = {
    check: {
        tag: `<svg width="16" height="16" fill="none" stroke="white" stroke-width="3" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>`,
        ariaLabel: "Producto seleccionado"
    },
    remove: {
        tag: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M6 6l12 12M6 18L18 6"/></svg>`,
        ariaLabel: "Quitar producto"
    },

    /* Iconos de categoría */
    auto: {
        tag: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>`,
        ariaLabel: "Producto de auto"
    },
    moto: {
        tag: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M2 7l2.14 15.86a2 2 0 002.14 1.38h5.97a2 2 0 002.12-1.71L20 7l-5.13-3.37a2 2 0 00-1.97-.7L12 2l-5.03 3.55a2 2 0 00-.7 1.18L2 7"/></svg>`,
        ariaLabel: "Producto de moto"
    },

    /* Iconos de estado */
    selected: {
        tag: `<svg width="16" height="16" fill="none" stroke="var(--primary)" stroke-width="3" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>`,
        ariaLabel: "Producto seleccionado"
    },
    unselected: {
        tag: `<svg width="16" height="16" fill="none" stroke="rgba(255,255,255,0.3)" stroke-width="2" viewBox="0 0 24 24"><path d="M6 6l12 12M6 18L18 6"/></svg>`,
        ariaLabel: "Producto no seleccionado"
    },

    /* Acciones */
    whatsapp: {
        tag: `<svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><path d="M0 0h24v24H0z" fill="none"/><path d="M.057 24l1.687-6.163a11.867 11.867 0 01-1.587-5.946C.16 5.335 5.495 0 12.05 0a11.82 11.82 0 018.413 3.488 11.82 11.82 0 013.48 8.414c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 01-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884a9.86 9.86 0 001.51 5.26l-.999 3.648 3.978-1.007zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/></svg>`,
        ariaLabel: "WhatsApp"
    },
    cart: {
        tag: `<svg width="16" height="16" fill="currentColor" viewBox="0 0 24 24"><path d="M3 3h2l2.4 12.3a2 2 0 002 1.7h9.7a2 2 0 002-1.6L22 7H6"/><circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/></svg>`,
        ariaLabel: "Carrito"
    },

    /* Filtros y categorías */
    search: {
        tag: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/><path d="M16.5 16.5l2.12 2.12"/></svg>`,
        ariaLabel: "Buscar"
    },
    filter: {
        tag: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4-4L17 17"/><path d="M.01 21l4-4L5 5"/></svg>`,
        ariaLabel: "Filtrar"
    },

    /* SVG decorativos */
    arrowDown: {
        tag: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M5 12l6 6 6-6"/></svg>`,
        ariaLabel: "Ir hacia abajo"
    },
    info: {
        tag: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M8 12l4-4 4 4"/></svg>`,
        ariaLabel: "Información"
    },
};
