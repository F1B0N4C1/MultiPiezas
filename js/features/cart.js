/**
 * cart.js — Selección de productos (carrito) y su sincronización con la UI.
 *
 * DEPENDENCIA CIRCULAR INTENCIONAL con ui/products.js y ui/modal.js
 * (esos dos módulos, a su vez, importan toggleProductSelection desde acá).
 * Ver la nota al respecto en la cabecera de esos archivos — es segura
 * porque las funciones importadas de aquí solo se invocan dentro de
 * handlers de eventos, nunca durante la evaluación inicial de los módulos.
 */
import { state } from "../state/appState.js";
import { dom } from "../utils/dom.js";
import { renderProducts } from "../ui/products.js";
import { closeModal } from "../ui/modal.js";
import { sendCartToWhatsapp } from "./whatsapp.js";
import { saveToLocalStorage } from "../state/appState.js";

/**
 * Punto único de sincronización UI ↔ estado de selección.
 * Contrato: toda función que modifique `state.selected` debe llamar
 * a esta función después, en vez de repetir renderProducts+updateCartBadges
 * sueltos en cada lugar.
 */
function notifySelectionChanged() {
    renderProducts();
    updateCartBadges();
    updateSendButtonState();
    saveToLocalStorage(); // <-- GUARDAR EN localStorage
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
function clearSelection() {
    state.selected.clear();
    notifySelectionChanged();
}

/**
 * Actualiza el badge del header y el contador flotante de WhatsApp
 * según la cantidad de productos seleccionados.
 * 
 * OPTIMIZACIÓN: Solo actualiza el DOM si la visibilidad cambió,
 * evitando parpadeos innecesarios.
 */
export function updateCartBadges() {
    const count = state.selected.size;
    const shouldShow = count > 0;
    const isVisible = !dom.cartBadge.classList.contains("hidden");

    // Solo actualizar si el estado de visibilidad cambió
    if (shouldShow && !isVisible) {
        // Mostrar badge
        dom.cartBadge.textContent = count;
        dom.cartBadge.classList.remove("hidden");
        dom.whatsappFloatCount.textContent = count;
        dom.whatsappFloatCount.classList.remove("hidden");
        dom.whatsappFloatText.textContent = `Enviar ${count} ${count === 1 ? "item" : "items"}`;
    } else if (!shouldShow && isVisible) {
        // Ocultar badge
        dom.cartBadge.classList.add("hidden");
        dom.whatsappFloatCount.classList.add("hidden");
        dom.whatsappFloatText.textContent = "Consultar por WhatsApp";
    } else if (shouldShow && isVisible) {
        // Badge visible y debe seguir visible: actualizar número (sin remover clase)
        dom.cartBadge.textContent = count;
        dom.whatsappFloatCount.textContent = count;
        dom.whatsappFloatText.textContent = `Enviar ${count} ${count === 1 ? "item" : "items"}`;
    }
}

/**
 * Un nombre válido tiene al menos 2 caracteres no-espacio.
 * @param {string} name
 * @returns {boolean}
 */
function isValidName(name) {
    return name.trim().length >= 2;
}

/**
 * Sincroniza el estado visual del campo nombre (borde + mensaje) con
 * su validez actual.
 */
function updateNameFieldVisuals() {
    const valid = isValidName(dom.clientNameInput.value);
    const field = dom.clientNameInput.closest(".field");
    field.classList.toggle("error", !valid);
    dom.clientNameError.classList.toggle("hidden", valid);
    return valid;
}

/**
 * Habilita "Enviar pedido" solo si hay productos seleccionados Y el
 * nombre es válido. Se llama tanto al tipear el nombre como al cambiar
 * la selección de productos (vía notifySelectionChanged), para que
 * ambos caminos mantengan el botón sincronizado.
 */
function updateSendButtonState() {
    const canSend = state.selected.size > 0 && isValidName(dom.clientNameInput.value);
    dom.sendWhatsappBtn.disabled = !canSend;
    dom.sendWhatsappBtn.setAttribute("aria-disabled", String(!canSend));
}

let sendConfirmationTimer = null;

/**
 * Muestra "✓ Pedido enviado" en el botón por unos segundos. No deshabilita
 * el botón ni toca el carrito — abrir WhatsApp no deja ningún otro rastro
 * visible en la página de que la acción se ejecutó, y si el cliente cerró
 * la pestaña de WhatsApp por error, el carrito sigue intacto para reintentar.
 */
function showSendConfirmation() {
    if (!dom.sendWhatsappText) return;
    clearTimeout(sendConfirmationTimer);
    dom.sendWhatsappText.textContent = "✓ Pedido enviado";
    sendConfirmationTimer = setTimeout(() => {
        dom.sendWhatsappText.textContent = "Enviar pedido";
    }, 2500);
}

/** Registra los listeners de "Limpiar carrito" y "Enviar pedido". */
export function bindCartEvents() {
    dom.clearCartBtn.addEventListener("click", () => {
        clearSelection();
        closeModal();
    });

    // Validación en tiempo real mientras el usuario escribe su nombre.
    dom.clientNameInput.addEventListener("input", () => {
        updateNameFieldVisuals();
        updateSendButtonState();
    });

    dom.sendWhatsappBtn.addEventListener("click", () => {
        if (state.selected.size === 0) return;

        const name = dom.clientNameInput.value.trim();
        const comment = dom.clientCommentInput.value.trim();

        // Defensivo: el botón ya debería estar disabled si esto falla,
        // pero no confiamos únicamente en el estado del DOM.
        if (!isValidName(name)) {
            updateNameFieldVisuals();
            dom.clientNameInput.focus();
            return;
        }

        sendCartToWhatsapp(name, comment);
        showSendConfirmation();
    });
}
