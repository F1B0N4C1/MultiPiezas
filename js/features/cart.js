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
import { renderProducts, syncCardSelectionVisual } from "../ui/products.js";
import { closeModal, getModalCopy } from "../ui/modal.js";
import { sendCartToWhatsapp } from "./whatsapp.js";
import { saveToLocalStorage } from "../state/appState.js";

/**
 * Sincronización UI ↔ estado de selección para cambios que afectan a
 * VARIAS cards a la vez (hoy, solo clearSelection). Para un toggle de UNA
 * sola card, usar el camino directo en toggleProductSelection — llamar acá
 * sería recalcular filtro/orden/paginación de todo el catálogo sin motivo.
 */
function notifySelectionChanged() {
    renderProducts();
    updateCartBadges();
    updateSendButtonState();
    saveToLocalStorage(); // <-- GUARDAR EN localStorage
}

/**
 * Agrega o quita un producto de la selección.
 *
 * A propósito NO llama a notifySelectionChanged()/renderProducts(): la
 * selección no afecta qué productos se filtran, su orden, ni la paginación
 * (nada de eso depende de state.selected) — así que recalcular el filtro +
 * sort + diff de todo el catálogo por un solo click no le corresponde a
 * esta acción. Solo se actualiza la card puntual que cambió.
 * @param {number} id
 */
export function toggleProductSelection(id) {
    const willBeSelected = !state.selected.has(id);
    if (willBeSelected) state.selected.add(id);
    else state.selected.delete(id);

    // Si la card no está en el DOM ahora mismo (ej. se seleccionó desde otra
    // página antes de paginar), no hace falta hacer nada más acá: la próxima
    // vez que esa página se pinte, renderProducts() ya lee state.selected.
    const card = dom.grid.querySelector(`.card[data-id="${id}"]`);
    if (card) syncCardSelectionVisual(card, willBeSelected);

    updateCartBadges();
    updateSendButtonState();
    saveToLocalStorage();
}

/** Vacía por completo el carrito. */
function clearSelection() {
    state.selected.clear();
    notifySelectionChanged();
}

/**
 * Actualiza el badge del header según la cantidad de productos
 * seleccionados. El botón flotante de WhatsApp ya no replica este
 * contador (ver whatsapp.css) — esta es la única fuente de verdad
 * visual de "cuántos items hay seleccionados".
 *
 * OPTIMIZACIÓN: Solo actualiza el DOM si la visibilidad cambió,
 * evitando parpadeos innecesarios.
 */
export function updateCartBadges() {
    const count = state.selected.size;
    const shouldShow = count > 0;
    const isVisible = !dom.cartBadge.classList.contains("hidden");

    if (shouldShow && !isVisible) {
        dom.cartBadge.textContent = count;
        dom.cartBadge.classList.remove("hidden");
    } else if (!shouldShow && isVisible) {
        dom.cartBadge.classList.add("hidden");
    } else if (shouldShow && isVisible) {
        dom.cartBadge.textContent = count;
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
 * Habilita "Enviar" solo si el nombre es válido. Ya no exige que haya
 * productos seleccionados: el modal también sirve como consulta
 * general (ver whatsapp.js), y ahí el único dato obligatorio es el nombre.
 */
function updateSendButtonState() {
    const canSend = isValidName(dom.clientNameInput.value);
    dom.sendWhatsappBtn.disabled = !canSend;
    dom.sendWhatsappBtn.setAttribute("aria-disabled", String(!canSend));
}

let sendConfirmationTimer = null;

/**
 * Muestra la confirmación en el botón por unos segundos ("✓ Pedido enviado"
 * o "✓ Consulta enviada", según corresponda — ver getModalCopy en modal.js).
 * No deshabilita el botón ni toca el carrito — abrir WhatsApp no deja ningún
 * otro rastro visible en la página de que la acción se ejecutó, y si el
 * cliente cerró la pestaña de WhatsApp por error, el carrito sigue intacto
 * para reintentar.
 */
function showSendConfirmation() {
    if (!dom.sendWhatsappText) return;
    const copy = getModalCopy();
    clearTimeout(sendConfirmationTimer);
    dom.sendWhatsappText.textContent = copy.confirmLabel;
    sendConfirmationTimer = setTimeout(() => {
        dom.sendWhatsappText.textContent = copy.sendLabel;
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