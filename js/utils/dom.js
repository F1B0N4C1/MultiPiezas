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
    sortSelect: document.getElementById("sortSelect"),
    pagination: document.getElementById("pagination"),
    prevPageBtn: document.getElementById("prevPage"),
    nextPageBtn: document.getElementById("nextPage"),
    pageIndicator: document.getElementById("pageIndicator"),
    catalogSection: document.getElementById("catalogo"),
    cartBadge: document.getElementById("cartBadge"),
    whatsappFloat: document.getElementById("whatsappFloat"),
    clientNameInput: document.getElementById("clientName"),
    clientNameError: document.getElementById("clientNameError"),
    clientCommentInput: document.getElementById("clientComment"),
    openCartBtn: document.getElementById("openCartBtn"),
    closeModalBtn: document.getElementById("closeModal"),
    modalTitle: document.getElementById("modalTitle"),
    modalSubtitle: document.getElementById("modalSubtitle"),
    clearCartBtn: document.getElementById("clearCart"),
    sendWhatsappBtn: document.getElementById("sendWhatsapp"),
    sendWhatsappText: document.getElementById("sendWhatsappText"),
    copyrightYear: document.getElementById("copyrightYear"),
};

export const ICONS = {
    check: {
        tag: `<svg width="16" height="16" fill="none" stroke="white" stroke-width="3" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>`
    },
    remove: {
        tag: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M6 6l12 12M6 18L18 6"/></svg>`
    },
};
