/**
 * whatsapp.js — Construcción de mensajes y envío por WhatsApp.
 */
import { CONFIG } from "../config/config.js";
import { state } from "../state/appState.js";
import { dom } from "../utils/dom.js";
import { findProductById } from "../utils/helpers.js";
import { openModal } from "../ui/modal.js";

/**
 * Abre WhatsApp con un texto dado, en una pestaña nueva y segura.
 * @param {string} text
 */
function openWhatsapp(text) {
    window.open(
        `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`,
        "_blank",
        "noopener,noreferrer"
    );
}

/**
 * Construye el mensaje de cotización con los productos seleccionados
 * y abre WhatsApp Web/App con el texto pre-cargado.
 * @param {string} name - nombre del cliente
 * @param {string} comment - comentario opcional
 */
export function sendCartToWhatsapp(name, comment) {
    let msg = "Buen día, necesito cotización de los siguientes repuestos:\n\n";
    let i = 0;
    [...state.selected].forEach((id) => {
        const p = findProductById(id);
        if (!p) return; // producto ya no existe en el catálogo actual (seleccion vieja/obsoleta)
        i++;
        msg += `${i}. ${p.name} — ${p.price}\n`;
    });
    msg += `\nNombre: ${name}\n🚚 Para envío a consultar`;
    if (comment) msg += `\n💬 ${comment}`;
    msg += "\n\nQuedo atento a su respuesta. Gracias.";

    openWhatsapp(msg);
}

/** Registra el listener del botón flotante de WhatsApp. */
export function bindWhatsappFloatEvents() {
    dom.whatsappFloat.addEventListener("click", () => {
        if (state.selected.size === 0) {
            openWhatsapp("Buen día, necesito información sobre repuestos disponibles.");
        } else {
            openModal();
        }
    });
}
