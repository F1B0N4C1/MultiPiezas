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
import { state, saveToLocalStorage } from "../state/appState.js";
import { dom, ICONS } from "../utils/dom.js";
import { normalizeText, formatBs } from "../utils/format.js";
import { cheapestPrice, getActiveTier } from "../utils/pricing.js";
import { toggleProductSelection } from "../features/cart.js";

/* ---------- Selector de calidad/precio (dropdown en portal compartido) ---------- */

/** Id del producto cuyo dropdown de precio está abierto, o null si ninguno. */
let openPriceProductId = null;

/** Cierra el dropdown de precio abierto (si hay alguno). */
function closePriceDropdown() {
    openPriceProductId = null;
    dom.priceDropdownPortal.classList.add("hidden");
    dom.grid.querySelectorAll('.price-toggle[aria-expanded="true"]').forEach((btn) => {
        btn.setAttribute("aria-expanded", "false");
    });
}

/**
 * Ubica el portal justo debajo del botón que lo abrió, usando coordenadas
 * de viewport (position: fixed). Se recalcula cada vez que se abre porque
 * el usuario pudo haber scrolleado entre una apertura y otra.
 * @param {HTMLElement} toggle
 */
function positionPriceDropdown(toggle) {
    const rect = toggle.getBoundingClientRect();
    const dd = dom.priceDropdownPortal;
    const minWidth = Math.max(rect.width, 190);
    dd.style.minWidth = `${minWidth}px`;
    // Clamp horizontal: que no se salga por la derecha del viewport.
    const left = Math.min(rect.left, window.innerWidth - minWidth - 8);
    dd.style.left = `${Math.max(8, left)}px`;
    dd.style.top = `${rect.bottom + 6}px`;
}

/**
 * Actualiza el texto/estructura del botón toggle de una card según el
 * tier activo actual (elegido por el usuario, o el más barato por defecto).
 * @param {HTMLButtonElement} toggle
 * @param {object} p
 */
function renderPriceToggleLabel(toggle, p) {
    const tier = getActiveTier(p);
    const hasChosen = state.selectedTier.has(p.id);

    toggle.innerHTML = "";

    // Agrupamos prefijo/tier + monto en un solo hijo flex ("info") para que
    // el toggle pueda usar justify-content:space-between con exactamente 2
    // bloques (info | chevron) en vez de repartir el espacio entre 3 spans
    // sueltos, que quedaría desparejo.
    const info = document.createElement("span");
    info.className = "price-toggle-info";

    if (!hasChosen) {
        const prefix = document.createElement("span");
        prefix.className = "price-toggle-prefix";
        prefix.textContent = "Desde";
        info.appendChild(prefix);
    } else {
        const label = document.createElement("span");
        label.className = "price-toggle-tierlabel";
        label.textContent = tier.label;
        info.appendChild(label);
    }

    const amount = document.createElement("span");
    amount.className = "price-toggle-amount";
    amount.textContent = tier ? formatBs(tier.amount) : "Consultar";
    info.appendChild(amount);

    toggle.appendChild(info);

    if (p.prices.length > 1) {
        const chevron = document.createElement("span");
        chevron.className = "price-toggle-chevron";
        chevron.innerHTML = ICONS.chevronDown.tag;
        toggle.appendChild(chevron);
    }
}

/** Pinta las opciones del dropdown (portal) para el producto dado. */
function renderPriceDropdown(p, toggle) {
    const dd = dom.priceDropdownPortal;
    dd.innerHTML = "";
    const chosenKey = state.selectedTier.get(p.id);

    [...p.prices]
        .sort((a, b) => b.amount - a.amount) // más caro (mejor calidad) arriba
        .forEach((tier) => {
            const opt = document.createElement("button");
            opt.type = "button";
            opt.className = `price-option${tier.key === chosenKey ? " active" : ""}`;
            opt.setAttribute("role", "option");

            const dot = document.createElement("span");
            dot.className = "price-dot";
            dot.style.background = tier.color;
            opt.appendChild(dot);

            const label = document.createElement("span");
            label.className = "price-option-label";
            label.textContent = tier.label;
            opt.appendChild(label);

            const amount = document.createElement("span");
            amount.className = "price-option-amount";
            amount.textContent = formatBs(tier.amount);
            opt.appendChild(amount);

            opt.addEventListener("click", (e) => {
                e.stopPropagation(); // no propagar al click de la card (selección)
                state.selectedTier.set(p.id, tier.key);
                saveToLocalStorage();
                renderPriceToggleLabel(toggle, p);
                closePriceDropdown();
            });

            dd.appendChild(opt);
        });

    positionPriceDropdown(toggle);
    dd.classList.remove("hidden");
}

/** Abre (o cierra, si ya estaba abierto para este producto) el dropdown. */
function togglePriceDropdown(p, toggle) {
    const alreadyOpenForThis = openPriceProductId === p.id;
    closePriceDropdown();
    if (alreadyOpenForThis) return;

    openPriceProductId = p.id;
    toggle.setAttribute("aria-expanded", "true");
    renderPriceDropdown(p, toggle);
}

// Cierra el dropdown ante click afuera, scroll de la página o Escape.
// Se registra una única vez al cargar el módulo (hay un solo portal).
document.addEventListener("click", (e) => {
    if (openPriceProductId !== null && !dom.priceDropdownPortal.contains(e.target)) {
        closePriceDropdown();
    }
});
window.addEventListener(
    "scroll",
    () => {
        if (openPriceProductId !== null) closePriceDropdown();
    },
    { passive: true, capture: true }
);
document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && openPriceProductId !== null) closePriceDropdown();
});

/**
 * Crea el selector de precio de una card: botón "Desde $X" que, si el
 * producto tiene más de una calidad cargada, abre un dropdown para elegir.
 * Con 0 o 1 precio cargado no tiene sentido un selector interactivo (mismo
 * criterio que ya usamos para categorías/subcategorías con ≤1 opción).
 * @param {object} p
 * @returns {HTMLDivElement}
 */
function createPriceSelect(p) {
    const wrap = document.createElement("div");
    wrap.className = "price-select";

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "price-toggle";
    toggle.setAttribute("aria-haspopup", "listbox");
    toggle.setAttribute("aria-expanded", "false");
    // Snapshot de p.prices en el momento de pintar: permite que el diffing
    // de renderProducts() detecte si el Sheet cambió los precios de este
    // producto entre un render y otro, sin tener que comparar objetos.
    toggle.dataset.pricesSnapshot = JSON.stringify(p.prices);

    if (p.prices.length === 0) {
        toggle.disabled = true;
        toggle.textContent = "Consultar";
        wrap.appendChild(toggle);
        return wrap;
    }

    renderPriceToggleLabel(toggle, p);

    if (p.prices.length === 1) {
        toggle.disabled = true; // una sola calidad: nada que elegir
        wrap.appendChild(toggle);
        return wrap;
    }

    toggle.addEventListener("click", (e) => {
        e.stopPropagation(); // no propagar al click de la card (selección)
        togglePriceDropdown(p, toggle);
    });

    wrap.appendChild(toggle);
    return wrap;
}

/**
 * Reconstruye el selector de precio de una card YA existente en el DOM,
 * para cuando p.prices cambió desde el último render (ver renderProducts).
 * No alcanza con actualizar el texto del toggle: la cantidad de precios
 * puede cruzar el umbral 0/1/>1, lo que cambia si el botón está
 * deshabilitado, si tiene chevron, y si tiene listener de dropdown — por
 * eso se recrea el bloque .price-select entero en vez de parchear el label.
 * @param {HTMLElement} card
 * @param {object} p
 */
function refreshPriceSelect(card, p) {
    // Si el dropdown de este producto está abierto justo cuando llega un
    // refresh en segundo plano, cerrarlo: el toggle que referencia va a
    // quedar obsoleto (se reemplaza el nodo).
    if (openPriceProductId === p.id) closePriceDropdown();

    const footer = card.querySelector(".card-footer");
    const oldSelect = footer.querySelector(".price-select");
    const newSelect = createPriceSelect(p);
    if (oldSelect) {
        footer.replaceChild(newSelect, oldSelect);
    } else {
        footer.appendChild(newSelect);
    }
}

/**
 * Sincroniza la clase "selected", aria-pressed y el check-dot de una card
 * YA existente en el DOM con el estado de selección actual. No filtra, no
 * ordena, no pagina — úsala cuando lo único que cambió es la selección de
 * ESA card puntual (ver toggleProductSelection en features/cart.js).
 * @param {HTMLElement} card
 * @param {boolean} isSelected
 */
export function syncCardSelectionVisual(card, isSelected) {
    card.classList.toggle("selected", isSelected);
    card.setAttribute("aria-pressed", String(isSelected));
    const checkDot = card.querySelector(".check-dot");
    checkDot.textContent = "";
    if (isSelected) checkDot.insertAdjacentHTML("beforeend", ICONS.check.tag);
}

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

    // --- CARD-MEDIA: imagen + badge + check dot ---
    const cardMedia = document.createElement("div");
    cardMedia.className = "card-media";

    // Imagen o placeholder
    if (p.img) {
        const img = document.createElement("img");
        img.src = p.img;
        img.alt = p.name;
        img.width = 400;
        img.height = 400;
        img.loading = "lazy";
        img.addEventListener("error", () => {
            img.style.display = "none";
            const placeholder = cardMedia.querySelector(".img-placeholder");
            if (placeholder) placeholder.style.display = "flex";
        });
        cardMedia.appendChild(img);
    }

    // Placeholder (visible si no hay imagen o si falla la carga)
    const placeholder = document.createElement("div");
    placeholder.className = "img-placeholder";
    placeholder.style.display = p.img ? "none" : "";
    placeholder.textContent = p.name.charAt(0);
    cardMedia.appendChild(placeholder);

    // Badge de categoría (Auto/Moto)
    const badge = document.createElement("span");
    badge.className = `cat-badge ${p.cat}`;
    badge.textContent = p.cat === "auto" ? "Auto" : "Moto";
    cardMedia.appendChild(badge);

    // Check dot (ícono de selección)
    const checkDot = document.createElement("div");
    checkDot.className = "check-dot";
    if (isSelected) {
        checkDot.innerHTML = ICONS.check.tag; // ← seguro: ICONS es local, no data del usuario
    }
    cardMedia.appendChild(checkDot);

    card.appendChild(cardMedia);

    // --- CARD-BODY: nombre, descripción, precio, status ---
    const cardBody = document.createElement("div");
    cardBody.className = "card-body";

    const title = document.createElement("h4");
    title.textContent = p.name; // ← seguro: textContent nunca interpreta HTML
    cardBody.appendChild(title);

    const desc = document.createElement("p");
    desc.className = "desc";
    desc.textContent = p.desc; // ← seguro
    cardBody.appendChild(desc);

    const footer = document.createElement("div");
    footer.className = "card-footer";

    footer.appendChild(createPriceSelect(p));

    cardBody.appendChild(footer);
    card.appendChild(cardBody);

    // --- EVENT LISTENERS ---
    card.addEventListener("click", () => toggleProductSelection(p.id));
    card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            toggleProductSelection(p.id);
        }
    });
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
 * Monto numérico a usar para ordenar por precio: el del tier más barato.
 * -Infinity si no hay ningún precio cargado, a propósito: en orden
 * ascendente esos productos quedan primero, y en descendente quedan
 * últimos — sin necesidad de un caso especial en el comparador.
 * @param {object} p
 * @returns {number}
 */
function sortableAmount(p) {
    const cheapest = cheapestPrice(p.prices);
    return cheapest ? cheapest.amount : -Infinity;
}

/** Comparadores disponibles para el selector de orden (ver #sortSelect). */
const SORTERS = {
    "name-asc": (a, b) => a.name.localeCompare(b.name, "es"),
    "name-desc": (a, b) => b.name.localeCompare(a.name, "es"),
    "price-asc": (a, b) => sortableAmount(a) - sortableAmount(b),
    "price-desc": (a, b) => sortableAmount(b) - sortableAmount(a),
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
                syncCardSelectionVisual(card, isSelected);
            }

            // Detectar si el Sheet cambió los precios de este producto desde
            // el último render (ej: refresh en segundo plano de SWR). Sin esto,
            // una card ya pintada nunca se entera de que sus precios cambiaron.
            const toggle = card.querySelector(".price-toggle");
            const pricesSnapshot = JSON.stringify(p.prices);
            if (toggle && toggle.dataset.pricesSnapshot !== pricesSnapshot) {
                refreshPriceSelect(card, p);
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
