/**
 * steps.js — Acordeón de la sección "¿Cómo funciona?".
 *
 * Este JS es el mismo en todos los tamaños de pantalla y no consulta el
 * ancho del viewport en ningún momento -- el efecto visual de "colapsar y
 * expandir" solo existe en mobile porque así lo define steps.css (en
 * desktop, .step-detail siempre está visible sin importar esta clase).
 * Mantener la lógica simple acá y dejar que el CSS decida dónde aplica es
 * más robusto que duplicar ese criterio en dos lugares.
 */

/**
 * Registra el comportamiento de acordeón: tocar el header de un paso lo
 * abre (o lo cierra si ya estaba abierto) y cierra los demás -- solo uno
 * visible a la vez, como cualquier acordeón estándar.
 */
export function bindStepsEvents() {
    const headers = document.querySelectorAll(".step-header");

    headers.forEach((header) => {
        header.addEventListener("click", () => {
            const wasOpen = header.getAttribute("aria-expanded") === "true";

            headers.forEach((otherHeader) => {
                otherHeader.setAttribute("aria-expanded", "false");
                otherHeader.closest(".step-card").classList.remove("is-open");
            });

            if (!wasOpen) {
                header.setAttribute("aria-expanded", "true");
                header.closest(".step-card").classList.add("is-open");
            }
        });
    });
}
