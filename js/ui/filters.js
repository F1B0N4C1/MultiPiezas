/**
 * filters.js — Filtros de categoría y subcategoría del catálogo.
 */
import { state } from "../state/appState.js";
import { dom } from "../utils/dom.js";
import { renderProducts } from "./products.js";

const CAT_LABELS = { auto: "🚗 Autos", moto: "🏍️ Motos" };

/**
 * Construye los filtros de categoría (auto/moto/todos) a partir
 * de los productos cargados, y dispara la construcción de subcategorías.
 */
export function buildCategoryFilters() {
    const cats = new Map();
    state.products.forEach((p) => cats.set(p.cat, (cats.get(p.cat) || 0) + 1));

    dom.catContainer.innerHTML = "";
    dom.catContainer.appendChild(createFilterButton("todos", "Todos", "pill active", true));

    for (const [cat, count] of cats) {
        dom.catContainer.appendChild(
            createFilterButton(cat, `${CAT_LABELS[cat] || cat} (${count})`, "pill", false)
        );
    }
    buildSubcategoryFilters();
}

/**
 * Construye los filtros de subcategoría según la categoría activa.
 * Se oculta automáticamente si hay 0 o 1 subcategoría disponible.
 */
function buildSubcategoryFilters() {
    const subcats = new Map();
    state.products.forEach((p) => {
        if (state.currentCat === "todos" || p.cat === state.currentCat) {
            subcats.set(p.subcat, (subcats.get(p.subcat) || 0) + 1);
        }
    });

    dom.subcatContainer.innerHTML = "";
    if (subcats.size <= 1) {
        dom.subcatContainer.classList.add("hidden");
        state.currentSubcat = "todos";
        return;
    }

    dom.subcatContainer.classList.remove("hidden");
    dom.subcatContainer.appendChild(
        createFilterButton("todos", "Todas las categorías", "pill-sub active", false, true)
    );

    [...subcats.entries()]
        .sort((a, b) => b[1] - a[1])
        .forEach(([subcat, count]) => {
            dom.subcatContainer.appendChild(
                createFilterButton(subcat, `${subcat} (${count})`, "pill-sub", false, true)
            );
        });

    if (state.currentSubcat !== "todos" && !subcats.has(state.currentSubcat)) {
        state.currentSubcat = "todos";
    }
}

/**
 * Crea un botón de filtro (categoría o subcategoría) con su handler de click.
 * @param {string} value - valor del filtro ("todos", "auto", nombre de subcat, etc.)
 * @param {string} label - texto visible del botón
 * @param {string} className - clases CSS iniciales
 * @param {boolean} isActive - si arranca marcado como activo
 * @param {boolean} [isSub=false] - true si es un filtro de subcategoría
 * @returns {HTMLButtonElement}
 */
function createFilterButton(value, label, className, isActive, isSub = false) {
    const btn = document.createElement("button");
    btn.className = className;
    btn.dataset.filter = value;
    btn.textContent = label;
    btn.setAttribute("aria-pressed", isActive ? "true" : "false");
    if (isActive) btn.classList.add("active");

    btn.addEventListener("click", () => {
        const container = isSub ? dom.subcatContainer : dom.catContainer;
        container.querySelectorAll(".pill, .pill-sub").forEach((b) => {
            b.classList.remove("active");
            b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");

        if (isSub) {
            state.currentSubcat = value;
        } else {
            state.currentCat = value;
            state.currentSubcat = "todos";
            buildSubcategoryFilters();
        }
        state.currentPage = 1; // nuevo filtro => volvemos a la primera página
        renderProducts();
    });
    return btn;
}
