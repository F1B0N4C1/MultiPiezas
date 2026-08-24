/**
 * products.js — Renderizado de la grilla de productos (catálogo).
 *
 * DEPENDENCIA CIRCULAR INTENCIONAL con features/cart.js:
 *   products.js  -> importa toggleProductSelection (para el click de la card)
 *   cart.js      -> importa renderProducts (para repintar tras seleccionar)
 * Es segura porque ninguna de las dos funciones se ejecuta en el momento
 * de evaluar el módulo: ambas se invocan más tarde, dentro de handlers de
 * eventos, cuando el grafo de módulos ya terminó de cargar.
 */
import { state } from "../state/appState.js";
import { dom, ICONS } from "../utils/dom.js";
import { normalizeText } from "../utils/format.js";
import { toggleProductSelection } from "../features/cart.js";

/**
 * Crea la tarjeta (card) de un producto para la grilla del catálogo.
 * @param {object} p - producto
 * @param {boolean} isSelected
 * @returns {HTMLDivElement}
 */
function createProductCard(p, isSelected) {
    const card = document.createElement("div");
    card.className = `card card-enter${isSelected ? " selected" : ""}`;
    card.dataset.id = p.id;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-pressed", isSelected ? "true" : "false");

    const imgHtml = p.img
        ? `<img src="${p.img}" alt="${p.name}" width="400" height="400" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">`
        : "";
    const placeholderHtml = `<div class="img-placeholder" style="${p.img ? "display:none;" : ""}">${p.name.charAt(0)}</div>`;

    card.innerHTML = `
        <div class="card-media">
            ${imgHtml}
            ${placeholderHtml}
            <span class="cat-badge ${p.cat}">${p.cat === "auto" ? "Auto" : "Moto"}</span>
            <div class="check-dot">${isSelected ? ICONS.check.tag : ""}</div>
        </div>
        <div class="card-body">
            <h4>${p.name}</h4>
            <p class="desc">${p.desc}</p>
            <div class="card-footer">
                <span class="price">${p.price}</span>
                <span class="status">${isSelected ? "Seleccionado ✓" : "Tocar para agregar"}</span>
            </div>
        </div>`;

    card.addEventListener("click", () => toggleProductSelection(p.id));
    card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleProductSelection(p.id);
        }
    });
    // Saca la clase de entrada apenas termina de animar, para que ningún
    // cambio posterior (seleccionar/deseleccionar) pueda volver a activarla.
    card.addEventListener(
        "animationend",
        (e) => {
            if (e.target === card && e.animationName === "scaleIn") card.classList.remove("card-enter");
        },
        { once: true }
    );
    return card;
}

/**
 * Filtra los productos según categoría, subcategoría y búsqueda activas,
 * y vuelve a pintar la grilla del catálogo.
 * 
 * OPTIMIZACIÓN: Usa diffing para evitar recarga visual completa.
 * - Limpia skeleton cards primero (clase "skeleton-card")
 * - Mantiene tarjetas reales existentes que siguen siendo visibles
 * - Solo actualiza estado de selección (clase + aria-pressed)
 * - Solo crea nuevas tarjetas si entran en el filtro
 * - Solo elimina tarjetas si salen del filtro
 */
export function renderProducts() {
    const query = normalizeText(state.searchQuery);

    const filtered = state.products.filter((p) => {
        const matchCat = state.currentCat === "todos" || p.cat === state.currentCat;
        const matchSubcat = state.currentSubcat === "todos" || p.subcat === state.currentSubcat;
        const matchSearch =
            !query ||
            normalizeText(p.name).includes(query) ||
            normalizeText(p.desc).includes(query) ||
            normalizeText(p.subcat).includes(query);
        return matchCat && matchSubcat && matchSearch;
    });

    if (filtered.length === 0) {
        dom.noResults.classList.remove("hidden");
        dom.grid.style.display = "none";
        return;
    }

    dom.noResults.classList.add("hidden");
    dom.grid.style.display = "";

    // 1. LIMPIAR skeleton cards (solo aplica en el primer render)
    dom.grid.querySelectorAll(".skeleton-card").forEach((card) => card.remove());

    // IDs de productos que deberían estar visibles
    const targetIds = new Set(filtered.map((p) => p.id));
    
    // IDs de tarjetas reales que ya existen en el DOM (sin contar skeletons)
    const currentCards = new Map();
    dom.grid.querySelectorAll(".card:not(.skeleton-card)").forEach((card) => {
        const id = parseInt(card.dataset.id, 10);
        currentCards.set(id, card);
    });

    // 2. Remover tarjetas que ya no están en el filtro
    currentCards.forEach((card, id) => {
        if (!targetIds.has(id)) {
            card.remove();
        }
    });

    // 3. Actualizar tarjetas existentes (estado de selección)
    currentCards.forEach((card, id) => {
        if (targetIds.has(id)) {
            const isSelected = state.selected.has(id);
            const wasSelected = card.classList.contains("selected");
            
            if (isSelected !== wasSelected) {
                card.classList.toggle("selected", isSelected);
                card.setAttribute("aria-pressed", String(isSelected));
                
                // Actualizar check y status SIN redibujado innecesario
                // Usar replaceChildren en lugar de innerHTML para evitar el efecto de recarga
                const checkDot = card.querySelector(".check-dot");
                if (isSelected) {
                    checkDot.replaceChildren();
                    checkDot.insertAdjacentHTML("beforeend", ICONS.check.tag);
                } else {
                    checkDot.textContent = "";
                }
                
                const status = card.querySelector(".status");
                status.textContent = isSelected ? "Seleccionado ✓" : "Tocar para agregar";
            }
        }
    });

    // 4. Agregar tarjetas nuevas que no existen
    const fragment = document.createDocumentFragment();
    filtered.forEach((p) => {
        if (!currentCards.has(p.id)) {
            fragment.appendChild(createProductCard(p, state.selected.has(p.id)));
        }
    });
    dom.grid.appendChild(fragment);
}

/**
 * Renderiza tarjetas 'skeleton' con animación de pulso mientras se descargan
 * los datos reales de los repuestos desde Google Sheets.
 * @param {number} count - Cantidad de tarjetas skeleton a mostrar (por defecto 6)
 */
export function renderSkeleton(count = 6) {
    dom.grid.innerHTML = "";
    dom.grid.style.display = "";
    dom.noResults.classList.add("hidden");

    const fragment = document.createDocumentFragment();
    for (let i = 0; i < count; i++) {
        const card = document.createElement("div");
        card.className = "card skeleton-card";
        card.innerHTML = `
            <div class="card-media skeleton-pulse"></div>
            <div class="card-body">
                <div class="skeleton-line skeleton-title skeleton-pulse"></div>
                <div class="skeleton-line skeleton-desc skeleton-pulse"></div>
                <div class="skeleton-line skeleton-price skeleton-pulse"></div>
            </div>`;
        fragment.appendChild(card);
    }
    dom.grid.appendChild(fragment);
}
