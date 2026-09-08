/**
 * modal.js — Modal de resumen del carrito.
 *
 * DEPENDENCIA CIRCULAR INTENCIONAL con features/cart.js:
 *   modal.js -> importa toggleProductSelection (botón "quitar" de cada fila)
 *   cart.js  -> importa openModal/closeModal (limpiar carrito, enviar por WhatsApp)
 * Segura por el mismo motivo que en ui/products.js: el uso real ocurre
 * dentro de handlers de eventos, no durante la evaluación del módulo.
 */
import { state } from "../state/appState.js";
import { dom, ICONS } from "../utils/dom.js";
import { findProductById } from "../utils/helpers.js";
import { formatBs } from "../utils/format.js";
import { getActiveTier } from "../utils/pricing.js";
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

    // --- Imagen del producto ---
    const img = document.createElement("img");
    img.src = p.img; // ← seguro: se asigna como atributo, no como HTML string
    img.width = 56;
    img.height = 56;
    img.alt = p.name; // ← seguro: textContent/atributo
    img.loading = "lazy";
    img.addEventListener("error", () => {
        img.style.display = "none";
    });
    row.appendChild(img);

    // --- Info del producto (nombre, descripción, precio) ---
    const info = document.createElement("div");
    info.className = "cart-row-info";

    const nameP = document.createElement("p");
    nameP.textContent = p.name; // ← seguro: textContent nunca interpreta HTML
    info.appendChild(nameP);

    const descP = document.createElement("p");
    descP.className = "desc";
    descP.textContent = p.desc; // ← seguro
    info.appendChild(descP);

    const priceP = document.createElement("p");
    priceP.className = "price";
    const tier = getActiveTier(p);
    priceP.textContent = tier ? `${tier.label} · ${formatBs(tier.amount)}` : "Consultar";
    info.appendChild(priceP);

    row.appendChild(info);

    // --- Botón de remover ---
    const removeBtn = document.createElement("button");
    removeBtn.className = "remove-btn";
    removeBtn.setAttribute("aria-label", `Quitar ${p.name}`);
    removeBtn.innerHTML = ICONS.remove.tag; // ← seguro: ICONS es local, no data del usuario
    removeBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        toggleProductSelection(p.id);
        openModal(); // repinta con el copy correcto (con o sin items), nunca cierra solo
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

/** Copys del modal (header + botón enviar) según si hay productos
 *  seleccionados. Única fuente de verdad: modal.js y cart.js leen de
 *  acá en vez de decidir el texto cada uno por su lado. */
const MODAL_COPY = {
    withItems: {
        title: "Tu pedido",
        subtitle: "Verificá las piezas y cotizá por WhatsApp",
        sendLabel: "Enviar pedido",
        confirmLabel: "✓ Pedido enviado",
    },
    empty: {
        title: "Consultá por WhatsApp",
        subtitle: "Tu carrito está vacío — dejá tu nombre y contanos qué buscas",
        sendLabel: "Enviar consulta",
        confirmLabel: "✓ Consulta enviada",
    },
};

/** Copy correspondiente al estado actual del carrito (con o sin selección). */
export function getModalCopy() {
    return state.selected.size === 0 ? MODAL_COPY.empty : MODAL_COPY.withItems;
}

/** Abre el modal del carrito. Sin selección, funciona como consulta
 *  general (sin lista de productos) — el nombre igual se pide siempre.
 *  Si ya estaba abierto (ej. lo volvió a llamar el botón "quitar" de una
 *  fila para repintar), NO vuelve a capturar el foco ni a saltar al botón
 *  cerrar — eso solo debe pasar una vez, en la transición cerrado→abierto. */
export function openModal() {
    const wasClosed = dom.modal.classList.contains("hidden");
    if (wasClosed) lastFocusedElement = document.activeElement;

    const copy = getModalCopy();
    dom.modalTitle.textContent = copy.title;
    dom.modalSubtitle.textContent = copy.subtitle;
    dom.sendWhatsappText.textContent = copy.sendLabel;
    renderCartItems();
    dom.modal.classList.remove("hidden");
    dom.modal.addEventListener("keydown", trapFocus);
    if (wasClosed) dom.closeModalBtn.focus();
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
