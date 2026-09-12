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
 *
 * DECISIÓN DE AUDITORÍA (no volver a proponer sin releer esto primero):
 * no se verifica si window.open() tuvo éxito ni se agrega fallback con
 * location.href cuando el popup se bloquea. Se evaluó y se descartó:
 *
 *   - Con "noopener" (abajo), window.open() devuelve SIEMPRE `null` --
 *     tanto si el popup se bloqueó como si se abrió perfecto. Es el
 *     comportamiento estándar del navegador (noopener existe para que la
 *     pestaña nueva no tenga referencia de vuelta a esta). Un chequeo
 *     `if (result === null)` dispararia el fallback el 100% de las veces,
 *     hayan bloqueado el popup o no -- peor que no chequear nada.
 *   - Para detectar el bloqueo de verdad habría que sacar "noopener"
 *     (perder la protección contra tabnabbing) o usar heurísticas
 *     (visibilitychange, timeouts) que no son confiables entre navegadores.
 *   - Impacto real del problema original: bajo (UX aceptable, WhatsApp/wa.me
 *     suele estar en listas de confianza de los bloqueadores modernos).
 *
 * Ninguna de las dos rutas de arreglo se justifica contra ese impacto.
 * Mantener así hasta que cambie el costo/beneficio.
 * @param {string} text
 */
function openWhatsapp(text) {
    window.open(buildWhatsappUrl(text), "_blank", "noopener,noreferrer");
}

/** Arma la URL final de wa.me para un texto dado. */
function buildWhatsappUrl(text) {
    return `https://wa.me/${CONFIG.WHATSAPP_NUMBER}?text=${encodeURIComponent(text)}`;
}

/**
 * Límite de largo seguro para la URL final de wa.me. No hay un número
 * "oficial" único documentado por navegador/SO, pero ~1900 caracteres es
 * el techo conservador usado en la industria para que funcione tanto en
 * Safari iOS como en Chrome Android sin devolver 414 o abrir una página
 * en blanco. Medimos la URL YA CODIFICADA (encodeURIComponent) porque
 * tildes, ñ, saltos de línea, etc. se expanden bastante al codificarse
 * (una sola "á" pasa de 1 a 6 caracteres codificada).
 */
const SAFE_URL_LENGTH = 1900;

/**
 * Recorta un texto a un máximo de caracteres, agregando "…" si lo cortó.
 * @param {string} text
 * @param {number} maxChars
 * @returns {string}
 */
function truncate(text, maxChars) {
    if (!text || text.length <= maxChars) return text;
    return `${text.slice(0, maxChars).trimEnd()}…`;
}

/**
 * Arma la lista numerada de productos seleccionados.
 * @param {boolean} withPrices - si false, omite el precio de cada línea
 * @param {number|null} maxItems - si se pasa, corta la lista y agrega "y N más"
 * @returns {string}
 */
function buildItemsList(withPrices, maxItems) {
    const items = [...state.selected].map(findProductById).filter(Boolean);
    const shown = maxItems ? items.slice(0, maxItems) : items;

    let list = "";
    shown.forEach((p, idx) => {
        if (withPrices) {
            const tier = getActiveTier(p);
            const priceText = tier ? `${tier.label} ${formatBs(tier.amount)}` : "Consultar precio";
            list += `${idx + 1}. ${p.name} — ${priceText}\n`;
        } else {
            list += `${idx + 1}. ${p.name}\n`;
        }
    });

    const omitted = items.length - shown.length;
    if (omitted > 0) {
        list += `…y ${omitted} repuesto${omitted === 1 ? "" : "s"} más (te paso el detalle completo por acá apenas confirmes).\n`;
    }
    return list;
}

/**
 * Arma el mensaje completo según qué tan "recortado" deba ir cada parte.
 * @param {string} name
 * @param {string} comment
 * @param {{withPrices?: boolean, commentMaxChars?: number|null, maxItems?: number|null}} opts
 * @returns {string}
 */
function buildMessage(name, comment, { withPrices = true, commentMaxChars = null, maxItems = null } = {}) {
    let msg;
    if (state.selected.size === 0) {
        msg = `Buen día, mi nombre es ${name}. Necesito información sobre repuestos disponibles.`;
    } else {
        msg = `Buen día, mi nombre es ${name}. Necesito cotización de los siguientes repuestos:\n\n`;
        msg += buildItemsList(withPrices, maxItems);
    }

    const effectiveComment = commentMaxChars !== null ? truncate(comment, commentMaxChars) : comment;
    if (effectiveComment) msg += `\n${effectiveComment}`;
    msg += "\n\nQuedo atento a su respuesta. Gracias.";
    return msg;
}

/**
 * Construye el mensaje priorizando que la URL final entre dentro del límite
 * seguro. Va degradando en pasos, del menos al más agresivo, y se queda con
 * el primero que entre:
 *   1. Mensaje completo (precios por línea + comentario completo)
 *   2. Sin precios por línea (el precio se termina de cerrar por el chat igual)
 *   3. Además, comentario del cliente recortado a 150 caracteres
 *   4. Además, lista de items cortada a los primeros 10 (+ "y N más")
 * Nunca deja de mandar nada: si ni el último escalón entra (caso extremo),
 * se manda igual — mejor un mensaje truncado por WhatsApp que ningún pedido.
 * @param {string} name
 * @param {string} comment
 * @returns {string}
 */
function buildMessageWithinLimit(name, comment) {
    const steps = [
        { withPrices: true, commentMaxChars: null, maxItems: null },
        { withPrices: false, commentMaxChars: null, maxItems: null },
        { withPrices: false, commentMaxChars: 150, maxItems: null },
        { withPrices: false, commentMaxChars: 0, maxItems: 10 },
    ];

    let lastMsg = "";
    for (const step of steps) {
        lastMsg = buildMessage(name, comment, step);
        if (buildWhatsappUrl(lastMsg).length <= SAFE_URL_LENGTH) return lastMsg;
    }
    return lastMsg; // ninguno entró — devolvemos el más corto que armamos igual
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
    const msg = buildMessageWithinLimit(name, comment);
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

    // rAF throttle: `scroll` puede disparar decenas de veces por segundo, y
    // cada corrida hace 1 lectura de geometría (forced reflow) + 1 escritura
    // de estilo. Sin agrupar, la escritura de una corrida ensucia el layout
    // que la siguiente corrida vuelve a leer — "layout thrashing". Acotarlo
    // a como máximo 1 lectura+escritura por frame (~60/seg) elimina el
    // problema sin cambiar un solo píxel del resultado visual.
    let ticking = false;

    function updatePosition() {
        ticking = false;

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

    function requestUpdate() {
        if (ticking) return; // ya hay un frame agendado, no apilar otro
        ticking = true;
        requestAnimationFrame(updatePosition);
    }

    window.addEventListener("scroll", requestUpdate, { passive: true });
    window.addEventListener("resize", requestUpdate);
    updatePosition();
}