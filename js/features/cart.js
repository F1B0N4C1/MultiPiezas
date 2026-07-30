/**
 * cart.js — Selección de productos (carrito) y su sincronización con la UI.
 *
 * DEPENDENCIA CIRCULAR INTENCIONAL con ui/products.js y ui/modal.js
 * (esos dos módulos, a su vez, importan toggleProductSelection desde acá).
 * Ver la nota al respecto en la cabecera de esos dos archivos y en
 * docs/ADR/0002 — es segura porque las funciones importadas de aquí
 * solo se invocan dentro de handlers de eventos, nunca durante la
 * evaluación inicial de los módulos.
 */
import { state } from "../state/appState.js";
import { dom } from "../utils/dom.js";
import { renderProducts } from "../ui/products.js";
import { closeModal } from "../ui/modal.js";
import { sendCartToWhatsapp } from "./whatsapp.js";

/**
 * Punto único de sincronización UI ↔ estado de selección.
 * Contrato: toda función que modifique `state.selected` debe llamar
 * a esta función después, en vez de repetir renderProducts+updateCartBadges
 * sueltos en cada lugar.
 */
export function notifySelectionChanged() {
    renderProducts();
    updateCartBadges();
}

/**
 * Agrega o quita un producto de la selección.
 * @param {number} id
 */
export function toggleProductSelection(id) {
    if (state.selected.has(id)) state.selected.delete(id);
    else state.selected.add(id);
    notifySelectionChanged();
}

/** Vacía por completo el carrito. */
export function clearSelection() {
    state.selected.clear();
    notifySelectionChanged();
}

/**
 * Actualiza el badge del header y el contador flotante de WhatsApp
 * según la cantidad de productos seleccionados.
 */
export function updateCartBadges() {
    const count = state.selected.size;

    if (count > 0) {
        dom.cartBadge.textContent = count;
        dom.cartBadge.classList.remove("hidden");
        dom.whatsappFloatCount.textContent = count;
        dom.whatsappFloatCount.classList.remove("hidden");
        dom.whatsappFloatText.textContent = `Enviar ${count} ${count === 1 ? "item" : "items"}`;
    } else {
        dom.cartBadge.classList.add("hidden");
        dom.whatsappFloatCount.classList.add("hidden");
        dom.whatsappFloatText.textContent = "Consultar por WhatsApp";
    }
}

/** Registra los listeners de "Limpiar carrito" y "Enviar pedido". */
export function bindCartEvents() {
    dom.clearCartBtn.addEventListener("click", () => {
        clearSelection();
        closeModal();
    });

    dom.sendWhatsappBtn.addEventListener("click", () => {
        if (state.selected.size === 0) return;

        const name = dom.clientNameInput.value.trim();
        const comment = dom.clientCommentInput.value.trim();

        if (!name) {
            dom.clientNameInput.style.borderColor = "#ef4444";
            dom.clientNameInput.focus();
            setTimeout(() => {
                dom.clientNameInput.style.borderColor = "";
            }, 3000);
            return;
        }

        sendCartToWhatsapp(name, comment);
    });
}
