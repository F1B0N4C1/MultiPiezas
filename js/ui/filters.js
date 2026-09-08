/**
 * filters.js — Panel de filtro por categoría/subcategoría del catálogo.
 *
 * Un botón "Categorías" abre un panel (#categoriesPanel): en desktop se ve
 * como un dropdown de dos columnas (categorías | subcategorías, ambas
 * visibles a la vez); en mobile, como un bottom sheet con navegación en
 * 2 pasos. El layout responsive vive en category-filter.css — este archivo
 * solo arma los datos y la interacción; no le importa cuál layout está activo.
 */
import { state } from "../state/appState.js";
import { dom } from "../utils/dom.js";
import { renderProducts } from "./products.js";

const CAT_LABELS = { auto: "🚗 Autos", moto: "🏍️ Motos" };
const CAT_LABELS_PLAIN = { auto: "Autos", moto: "Motos" }; // versión compacta para el botón (sin emoji)

let isPanelOpen = false;

/**
 * Construye el panel completo a partir de los productos cargados y
 * registra los listeners de apertura/cierre. Se llama una sola vez,
 * después de la primera carga de productos (ver main.js).
 */
export function buildCategoryFilters() {
    renderCategoryList();
    renderSubcategoryList(state.currentCat);
    updateToggleLabel();
    goToCategoryStep(); // estado inicial del panel: siempre arranca en el paso 1
    bindPanelEvents();
}

/** Pinta la lista de nivel 1: Todos / Autos / Motos, con contador. */
function renderCategoryList() {
    const cats = new Map();
    state.products.forEach((p) => cats.set(p.cat, (cats.get(p.cat) || 0) + 1));

    dom.categoryList.innerHTML = "";
    dom.categoryList.appendChild(
        createCategoryItem("todos", "Todos", state.currentCat === "todos")
    );
    for (const [cat, count] of cats) {
        dom.categoryList.appendChild(
            createCategoryItem(cat, `${CAT_LABELS[cat] || cat} (${count})`, state.currentCat === cat)
        );
    }
}

/**
 * Crea un botón de categoría (nivel 1). Al elegir "Todos", filtra y cierra
 * directo. Al elegir Autos/Motos, filtra igual (feedback inmediato) y,
 * si esa categoría tiene más de una subcategoría, avanza al paso 2 para
 * refinar; si no, cierra directo (no tiene sentido mostrar un paso vacío).
 */
function createCategoryItem(value, label, isActive) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `category-item${isActive ? " active" : ""}`;
    btn.dataset.filter = value;
    btn.textContent = label;
    btn.setAttribute("aria-pressed", isActive ? "true" : "false");

    btn.addEventListener("click", () => {
        dom.categoryList.querySelectorAll(".category-item").forEach((b) => {
            b.classList.remove("active");
            b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");

        state.currentCat = value;
        state.currentSubcat = "todos";
        state.currentPage = 1;
        updateToggleLabel();
        renderProducts();

        if (value === "todos") {
            renderSubcategoryList(value); // limpia la columna de subcategorías (sin esto, quedaba pegada la de la categoría anterior)
            closePanel();
            return;
        }

        const hasSubcats = renderSubcategoryList(value);
        if (hasSubcats) {
            goToSubcategoryStep(label.replace(/\s\(\d+\)$/, ""));
        } else {
            closePanel();
        }
    });
    return btn;
}

/**
 * Pinta la lista de nivel 2: subcategorías de la categoría dada.
 * Se oculta (sin subcategorías que elegir) si hay 0 o 1 disponibles —
 * mismo criterio que tenía el filtro de pills anterior.
 * @returns {boolean} true si se pintaron subcategorías reales para elegir
 */
function renderSubcategoryList(cat) {
    const subcats = new Map();
    state.products.forEach((p) => {
        if (cat === "todos" || p.cat === cat) {
            subcats.set(p.subcat, (subcats.get(p.subcat) || 0) + 1);
        }
    });

    dom.subcategoryList.innerHTML = "";

    if (cat === "todos" || subcats.size <= 1) {
        return false;
    }

    dom.subcategoryList.appendChild(
        createSubcategoryItem("todos", "Todas las subcategorías", state.currentSubcat === "todos")
    );
    [...subcats.entries()]
        .sort((a, b) => b[1] - a[1])
        .forEach(([subcat, count]) => {
            dom.subcategoryList.appendChild(
                createSubcategoryItem(subcat, `${subcat} (${count})`, state.currentSubcat === subcat)
            );
        });

    if (state.currentSubcat !== "todos" && !subcats.has(state.currentSubcat)) {
        state.currentSubcat = "todos";
    }
    return true;
}

/** Crea un botón de subcategoría (nivel 2). Elegir una filtra y cierra el panel. */
function createSubcategoryItem(value, label, isActive) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `subcategory-item${isActive ? " active" : ""}`;
    btn.dataset.filter = value;
    btn.textContent = label;
    btn.setAttribute("aria-pressed", isActive ? "true" : "false");

    btn.addEventListener("click", () => {
        state.currentSubcat = value;
        state.currentPage = 1;
        updateToggleLabel();
        renderProducts();
        closePanel();
    });
    return btn;
}

/** Actualiza el texto del botón "Categorías" para reflejar el filtro activo. */
function updateToggleLabel() {
    if (state.currentCat === "todos") {
        dom.categoriesToggleLabel.textContent = "Categorías";
        return;
    }
    const catLabel = CAT_LABELS_PLAIN[state.currentCat] || state.currentCat;
    dom.categoriesToggleLabel.textContent =
        state.currentSubcat === "todos" ? catLabel : `${catLabel}: ${state.currentSubcat}`;
}

/* ---------- Navegación del panel (mobile: 2 pasos vía data-step) ---------- */

function goToSubcategoryStep(categoryLabel) {
    dom.categoriesPanel.dataset.step = "subcategories";
    dom.categoriesBack.classList.remove("hidden");
    dom.categoriesBackLabel.textContent = categoryLabel;
}

function goToCategoryStep() {
    dom.categoriesPanel.dataset.step = "categories";
    dom.categoriesBack.classList.add("hidden");
}

/* ---------- Abrir / cerrar panel ---------- */

function openPanel() {
    isPanelOpen = true;
    dom.categoriesPanel.classList.remove("hidden");
    dom.categoriesOverlay.classList.remove("hidden");
    dom.categoriesToggle.setAttribute("aria-expanded", "true");
    document.body.classList.add("categories-panel-open");
    document.body.style.overflow = "hidden"; // evita scroll de fondo (clave en el bottom sheet mobile)
}

function closePanel() {
    isPanelOpen = false;
    dom.categoriesPanel.classList.add("hidden");
    dom.categoriesOverlay.classList.add("hidden");
    dom.categoriesToggle.setAttribute("aria-expanded", "false");
    document.body.classList.remove("categories-panel-open");
    document.body.style.overflow = "";
    goToCategoryStep(); // resetea al paso 1 para la próxima apertura
}

function bindPanelEvents() {
    dom.categoriesToggle.addEventListener("click", () => {
        if (isPanelOpen) {
            closePanel();
        } else {
            openPanel();
        }
    });
    dom.closeCategoriesPanel.addEventListener("click", closePanel);
    dom.categoriesOverlay.addEventListener("click", closePanel);
    dom.categoriesBack.addEventListener("click", goToCategoryStep);
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && isPanelOpen) closePanel();
    });
}
