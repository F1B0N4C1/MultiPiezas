/**
 * modal.js — Modal de resumen del carrito.
 *
 * DEPENDENCIA CIRCULAR INTENCIONAL con features/cart.js:
 *   modal.js -> importa toggleProductSelection (botón "quitar" de cada fila)
 *   cart.js  -> importa openModal/closeModal (limpiar carrito, enviar por WhatsApp)
 * Segura por el mismo motivo que en ui/products.js: el uso real ocurre
 * dentro de handlers de eventos, no durante la evaluación del módulo.
 * Ver docs/ADR/0002.
 */
import { state } from "../state/appState.js";
import { dom, ICONS } from "../utils/dom.js";
import { findProductById } from "../utils/helpers.js";
import { toggleProductSelection } from "../features/cart.js";

let lastFocusedElement = null;

/**
 * Crea la fila de un producto dentro del resumen del carrito (modal).
 * @param {object} p
 * @returns {HTMLDivElement}
 */
function createCartRow(p) {
    const row = document.createElement("div");
    row.className = "cart-row";
    row.innerHTML = `
        <img src="${p.img}" width="56" height="56" alt="${p.name}" loading="lazy" onerror="this.style.display='none'">
        <div class="cart-row-info">
            <p>${p.name}</p>
            <p class="desc">${p.desc}</p>
            <p class="price">${p.price}</p>
        </div>`;
    const removeBtn = document.createElement("button");
    removeBtn.className = "remove-btn";
    removeBtn.setAttribute("aria-label", `Quitar ${p.name}`);
    removeBtn.innerHTML = ICONS.remove.tag;
    removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleProductSelection(p.id);
        if (state.selected.size > 0) openModal();
        else closeModal();
    });
    row.appendChild(removeBtn);
    return row;
}

/** Vuelve a pintar la lista de productos dentro del modal del carrito. */
function renderCartItems() {
    dom.cartItems.innerHTML = "";
    const fragment = document.createDocumentFragment();
    [...state.selected].forEach((id) => {
        const p = findProductById(id);
        if (p) fragment.appendChild(createCartRow(p));
    });
    dom.cartItems.appendChild(fragment);
}

/**
 * Mantiene el foco de teclado dentro del modal mientras está abierto.
 * @param {KeyboardEvent} e
 */
function trapFocus(e) {
    if (e.key !== "Tab") return;
    const focusable = [
        ...dom.modal.querySelectorAll('button, input, textarea, [tabindex]:not([tabindex="-1"])'),
    ].filter((el) => !el.disabled && el.offsetParent !== null);
    if (focusable.length === 0) return;

    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
    }
}

/** Abre el modal del carrito (no hace nada si no hay productos seleccionados). */
export function openModal() {
    if (state.selected.size === 0) return;
    lastFocusedElement = document.activeElement;
    renderCartItems();
    dom.modal.classList.remove("hidden");
    dom.modal.addEventListener("keydown", trapFocus);
    dom.closeModalBtn.focus();
}

/** Cierra el modal del carrito y devuelve el foco a donde estaba antes. */
export function closeModal() {
    dom.modal.classList.add("hidden");
    dom.modal.removeEventListener("keydown", trapFocus);
    if (lastFocusedElement) lastFocusedElement.focus();
}

/** Registra los listeners de apertura/cierre del modal (click, overlay, Escape). */
export function bindModalEvents() {
    dom.openCartBtn.addEventListener("click", openModal);
    dom.closeModalBtn.addEventListener("click", closeModal);
    dom.modal.addEventListener("click", (e) => {
        if (e.target === dom.modal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !dom.modal.classList.contains("hidden")) closeModal();
    });
}
