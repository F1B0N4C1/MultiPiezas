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
    categoriesToggle: document.getElementById("categoriesToggle"),
    categoriesToggleLabel: document.getElementById("categoriesToggleLabel"),
    categoriesOverlay: document.getElementById("categoriesOverlay"),
    categoriesPanel: document.getElementById("categoriesPanel"),
    categoriesBack: document.getElementById("categoriesBack"),
    categoriesBackLabel: document.getElementById("categoriesBackLabel"),
    closeCategoriesPanel: document.getElementById("closeCategoriesPanel"),
    categoryList: document.getElementById("categoryList"),
    subcategoryList: document.getElementById("subcategoryList"),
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
    priceDropdownPortal: document.getElementById("priceDropdownPortal"),
};

export const ICONS = {
    check: {
        tag: `<svg width="16" height="16" fill="none" stroke="white" stroke-width="3" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>`
    },
    remove: {
        tag: `<svg width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M6 6l12 12M6 18L18 6"/></svg>`
    },
    chevronDown: {
        tag: `<svg width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg>`
    },
};
