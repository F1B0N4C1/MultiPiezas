/**
 * whatsapp.js — Construcción de mensajes y envío por WhatsApp.
 */
import { CONFIG } from "../config/config.js";
import { state } from "../state/appState.js";
import { dom } from "../utils/dom.js";
import { findProductById } from "../utils/helpers.js";
import { formatBs } from "../utils/format.js";
import { getActiveTier } from "../utils/pricing.js";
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
 * Construye el mensaje para WhatsApp y lo abre en una pestaña nueva.
 * Con productos seleccionados, arma la cotización con la lista.
 * Sin selección, es una consulta general — igual pide el nombre,
 * así no se pierde el dato en ningún camino de contacto.
 * @param {string} name - nombre del cliente
 * @param {string} comment - comentario opcional
 */
export function sendCartToWhatsapp(name, comment) {
    let msg;
    if (state.selected.size === 0) {
        msg = `Buen día, mi nombre es ${name}. Necesito información sobre repuestos disponibles.`;
    } else {
        msg = `Buen día, mi nombre es ${name}. Necesito cotización de los siguientes repuestos:\n\n`;
        let i = 0;
        [...state.selected].forEach((id) => {
            const p = findProductById(id);
            if (!p) return; // producto ya no existe en el catálogo actual (seleccion vieja/obsoleta)
            i++;
            const tier = getActiveTier(p);
            const priceText = tier ? `${tier.label} ${formatBs(tier.amount)}` : "Consultar precio";
            msg += `${i}. ${p.name} — ${priceText}\n`;
        });
    }
    if (comment) msg += `\n${comment}`;
    msg += "\n\nQuedo atento a su respuesta. Gracias.";

    openWhatsapp(msg);
}

/** Registra el listener del botón flotante de WhatsApp: siempre abre
 *  el modal (con o sin selección), es el único camino de contacto. */
export function bindWhatsappFloatEvents() {
    dom.whatsappFloat.addEventListener("click", () => {
        openModal();
    });
}

/**
 * El botón flotante usa `position: fixed`, así que por diseño siempre
 * cuelga a la misma distancia del borde inferior de la PANTALLA (viewport),
 * sin importar cuánto contenido haya debajo — eso lo hace ver "descolgado"
 * cuando el usuario llega al final real de la página.
 *
 * Esta función lo "clava" (docking) apenas hace falta: calcula el punto
 * exacto en el que el centro vertical del botón coincidiría con el centro
 * vertical del back-to-top, y una vez que el scroll llega ahí, lo deja fijo
 * en esa altura — no sigue bajando aunque el usuario siga scrolleando,
 * porque a partir del scroll máximo de la página el back-to-top ya no se
 * mueve más tampoco.
 */
export function initWhatsappFloatDocking() {
    const float = dom.whatsappFloat;
    const backToTop = document.querySelector(".back-to-top");
    if (!float || !backToTop) return;

    const DEFAULT_BOTTOM = 32; // 2rem en px — debe coincidir con whatsapp.css

    function updatePosition() {
        const btRect = backToTop.getBoundingClientRect();
        const btCenterY = btRect.top + btRect.height / 2;
        const floatHeight = float.offsetHeight;
        // bottom necesario para que el centro del botón coincida con el
        // centro del back-to-top.
        const alignedBottom = window.innerHeight - btCenterY - floatHeight / 2;

        if (alignedBottom > DEFAULT_BOTTOM) {
            // El back-to-top ya está lo bastante cerca (o más arriba) del punto
            // donde el botón descansa por defecto: lo subimos para alinearlos.
            float.style.bottom = `${alignedBottom}px`;
        } else {
            // Todavía lejos del footer: se queda en su posición habitual
            // (bottom: 2rem del CSS, sin inline style).
            float.style.bottom = "";
        }
    }

    window.addEventListener("scroll", updatePosition, { passive: true });
    window.addEventListener("resize", updatePosition);
    updatePosition();
}