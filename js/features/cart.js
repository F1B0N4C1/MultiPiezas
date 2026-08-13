/**
 * cart.js — Selección de productos (carrito) y su sincronización con la UI.
 *
 * DEPENDENCIA CIRCULAR INTENCIONAL con ui/products.js y ui/modal.js
 * (esos dos módulos, a su vez, importan toggleProductSelection desde acá).
 * Ver la nota al respecto en la cabecera de esos archivos y en
 * docs/ADR/0002 — es segura porque las funciones importadas de aquí
 * solo se invocan dentro de handlers de eventos, nunca durante la
 * evaluación inicial de los módulos.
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
export function notifySelectionChanged() {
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
export function clearSelection() {
    state.selected.clear();
    notifySelectionChanged();
}

/**
 * Actualiza el badge del header y el contador flotante de WhatsApp
 * según la cantidad de productos seleccionados.
 * 
 * OPTIMIZACIÓN: Solo actualiza el DOM si el número realmente cambió,
 * evitando parpadeos innecesarios causados por redibujados.
 */
export function updateCartBadges() {
    const count = state.selected.size;
    const countStr = String(count);
    
    // Actualizar badge del carrito
    const currentBadgeText = dom.cartBadge.textContent;
    if (countStr !== currentBadgeText) {
        dom.cartBadge.textContent = countStr;
    }
    
    if (count > 0) {
        if (dom.cartBadge.classList.contains("hidden")) {
            dom.cartBadge.classList.remove("hidden");
        }
        
        // Actualizar contador flotante de WhatsApp (solo si cambió)
        const currentFloatText = dom.whatsappFloatCount.textContent;
        if (countStr !== currentFloatText) {
            dom.whatsappFloatCount.textContent = countStr;
        }
        
        if (dom.whatsappFloatCount.classList.contains("hidden")) {
            dom.whatsappFloatCount.classList.remove("hidden");
        }
        
        // Actualizar texto del botón flotante
        const newFloatText = `Enviar ${count} ${count === 1 ? "item" : "items"}`;
        if (dom.whatsappFloatText.textContent !== newFloatText) {
            dom.whatsappFloatText.textContent = newFloatText;
        }
    } else {
        if (!dom.cartBadge.classList.contains("hidden")) {
            dom.cartBadge.classList.add("hidden");
        }
        if (!dom.whatsappFloatCount.classList.contains("hidden")) {
            dom.whatsappFloatCount.classList.add("hidden");
        }
        if (dom.whatsappFloatText.textContent !== "Consultar por WhatsApp") {
            dom.whatsappFloatText.textContent = "Consultar por WhatsApp";
        }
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
    });
}
