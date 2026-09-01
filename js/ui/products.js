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
import { normalizeText, parsePrice } from "../utils/format.js";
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

/** Comparadores disponibles para el selector de orden (ver #sortSelect). */
const SORTERS = {
    "name-asc": (a, b) => a.name.localeCompare(b.name, "es"),
    "name-desc": (a, b) => b.name.localeCompare(a.name, "es"),
    "price-asc": (a, b) => parsePrice(a.price) - parsePrice(b.price),
    "price-desc": (a, b) => parsePrice(b.price) - parsePrice(a.price),
};

/**
 * Actualiza el indicador "Página X de Y" y habilita/deshabilita los
 * botones prev/next. Oculta el bloque entero si todo entra en una página
 * (no tiene sentido mostrar paginación para 1 sola página).
 * @param {number} totalItems - cantidad de productos tras filtrar/ordenar
 */
function updatePaginationControls(totalItems) {
    const totalPages = Math.max(1, Math.ceil(totalItems / state.pageSize));

    if (totalPages <= 1) {
        dom.pagination.classList.add("hidden");
        return;
    }

    dom.pagination.classList.remove("hidden");
    dom.pageIndicator.textContent = `Página ${state.currentPage} de ${totalPages}`;
    dom.prevPageBtn.disabled = state.currentPage <= 1;
    dom.nextPageBtn.disabled = state.currentPage >= totalPages;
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
        dom.pagination.classList.add("hidden");
        return;
    }

    dom.noResults.classList.add("hidden");
    dom.grid.style.display = "";

    // Orden (antes de paginar: hay que ordenar el conjunto completo
    // filtrado, no solo la página visible).
    if (SORTERS[state.sortBy]) {
        filtered.sort(SORTERS[state.sortBy]);
    }

    // Paginación: se corta DESPUÉS de ordenar. Clámpeo currentPage por las
    // dudas (ej. un filtro dejó menos páginas de las que había antes) —
    // los resets "a propósito" a página 1 viven en filters.js/search.js/sort.js,
    // esto es solo una red de seguridad para no quedar en una página vacía.
    const totalPages = Math.max(1, Math.ceil(filtered.length / state.pageSize));
    if (state.currentPage > totalPages) state.currentPage = totalPages;
    const start = (state.currentPage - 1) * state.pageSize;
    const pageItems = filtered.slice(start, start + state.pageSize);

    // 1. LIMPIAR skeleton cards (solo aplica en el primer render)
    dom.grid.querySelectorAll(".skeleton-card").forEach((card) => card.remove());

    // IDs de productos que deberían estar visibles (solo los de esta página)
    const targetIds = new Set(pageItems.map((p) => p.id));
    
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

    // 3 y 4 combinados: recorremos pageItems en el ORDEN FINAL deseado.
    // appendChild sobre un nodo que ya está en el DOM lo MUEVE a esa posición
    // en vez de duplicarlo — así, aunque una tarjeta ya existiera de un
    // render anterior, el grid termina en el orden correcto del sort actual
    // sin tener que recrear tarjetas que no cambiaron. Antes del selector de
    // orden esto no hacía falta (un filtro nunca reordenaba lo visible),
    // pero ahora sí: sin este paso, las tarjetas que sobreviven a un cambio
    // de orden se quedan en su posición vieja.
    pageItems.forEach((p, index) => {
        let card = currentCards.get(p.id);
        if (card) {
            const isSelected = state.selected.has(p.id);
            const wasSelected = card.classList.contains("selected");

            if (isSelected !== wasSelected) {
                card.classList.toggle("selected", isSelected);
                card.setAttribute("aria-pressed", String(isSelected));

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
        } else {
            card = createProductCard(p, state.selected.has(p.id));
        }
        // Solo reposicionar si no está ya en el lugar que le corresponde:
        // appendChild sobre un nodo ya presente en el DOM lo saca y lo
        // reinserta, lo cual, si ese nodo tenía el foco de teclado (ej. la
        // card recién clickeada para seleccionar/deseleccionar), dispara un
        // salto de scroll no deseado. Si el orden no cambió (caso común:
        // simple selección, sin tocar el selector de orden), no tocamos el
        // nodo y el foco/scroll quedan intactos.
        if (dom.grid.children[index] !== card) {
            dom.grid.appendChild(card);
        }
    });

    updatePaginationControls(filtered.length);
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
