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
export function openWhatsapp(text) {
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
    [...state.selected].forEach((id, i) => {
        const p = findProductById(id);
        msg += `${i + 1}. ${p.name} — ${p.price}\n`;
    });
    msg += `\n Nombre: ${name}\n📍 Para envío a consultar`;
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
