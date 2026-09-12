# MultiPiezas — Catálogo de repuestos

Catálogo online de repuestos para autos y motos en Santa Cruz, Bolivia.
Los clientes seleccionan productos, verifican el pedido y lo envían directamente por WhatsApp.

**URL:** https://multipiezas.netlify.app

---

## 🏗️ Arquitectura

```
Google Sheets (CMS)
        ↓
   Google Sheets API (v4)
        ↓
Cliente (Navegador) ← HTML5 + CSS3 + JS Vanilla (ES6 Modules)
        ↓
   WhatsApp API (wa.me)
        ↓
   Número de negocio
```

**Stack Técnico:**
- **Frontend:** HTML5, CSS3 (Custom Properties), JavaScript vanilla (módulos ES6).
- **Datos:** Google Sheets como fuente única de verdad.
- **SEO:** Datos estructurados JSON-LD (schema.org) generados dinámicamente.
- **Hospedaje:** Netlify (CI/CD desde GitHub).
- **Modelo:** 100% estático, 0 backend, 0 servidor.

---

## ⚙️ Optimizaciones Técnicas

A diferencia de un catálogo simple, MultiPiezas implementa varias estrategias de ingeniería para mejorar la UX y el rendimiento:

### ⚡ Rendimiento y UX
- **DOM Diffing (Renderizado Eficiente):** En `products.js`, el catálogo no se borra y recrea en cada filtro. El sistema compara los IDs de los productos y solo mueve, agrega o elimina los nodos necesarios, evitando saltos visuales y manteniendo el foco del teclado.
- **Estrategia de Caché (Hybrid Offline):** Implementa un caché en `localStorage` con un **TTL (Time To Live) de 30 minutos**. Si la API de Google falla o el usuario está offline, la app entra en "modo degradado", mostrando los datos guardados y avisando al usuario.
- **Debounce de Búsqueda:** El input de búsqueda utiliza un debounce de 150ms para evitar disparar renders costosos en cada pulsación de tecla.
- **Ordenación Inteligente:** Los productos sin precio ("Consultar") se procesan como `-Infinity` internamente, permitiendo que aparezcan primero en orden ascendente y último en descendente sin lógica condicional extra.

### ♿ Accesibilidad y SEO
- **Focus Trap:** El modal de resumen implementa una trampa de foco, asegurando que la navegación con `Tab` permanezca dentro del diálogo mientras esté abierto.
- **Soporte de Teclado:** Todas las tarjetas de productos son accesibles vía teclado (`Enter`/`Espacio`).
- **SEO Semántico:** Generación automática de un objeto `LocalBusiness` en formato JSON-LD, facilitando que Google indexe el negocio y sus ofertas.

---

## 📁 Estructura del proyecto

```
MultiPiezas/
├── index.html                      Página principal (estructura HTML)
│
├── assets/
│   └── logo-multipiezas.svg        Logo del sitio (header)
│
├── css/                            Estilos (modular)
│   ├── variables.css               Variables de color, tipografía, etc.
│   ├── base.css                    Estilos base (reset, body, etc.)
│   ├── layout.css                  Grid, flexbox, contenedor
│   ├── responsive.css              Media queries
│   └── components/
│       ├── header.css              Encabezado y navegación
│       ├── hero.css                Sección hero
│       ├── catalog.css             Sección de catálogo
│       ├── category-filter.css     Panel de filtro por categoría/subcategoría
│       ├── cards.css               Tarjetas de productos
│       ├── pagination.css          Controles anterior/siguiente del catálogo
│       ├── steps.css               Sección "Cómo funciona"
│       ├── modal.css               Modal de carrito
│       ├── footer.css              Pie de página
│       └── whatsapp.css            Botón flotante WhatsApp
│
├── js/                             Lógica de aplicación (modular)
│   ├── main.js                     Punto de entrada (carga Sheets, inicia UI)
│   │
│   ├── config/
│   │   └── config.js               Constantes: SHEET_ID, API_KEY, WHATSAPP_NUMBER, SHEET_TAB
│   │
│   ├── services/
│   │   └── googleSheets.js         Fetch productos desde Google Sheets API (con Retry Logic)
│   │
│   ├── state/
│   │   └── appState.js             Estado compartido y persistencia en localStorage
│   │
│   ├── features/
│   │   ├── cart.js                 Lógica de selección de productos
│   │   └── whatsapp.js             Construcción y envío de mensajes por WhatsApp
│   │
│   ├── ui/
│   │   ├── products.js             Renderizado optimizado de grilla de catálogo
│   │   ├── filters.js              Filtros por categoría y subcategoría
│   │   ├── search.js               Búsqueda de productos (con debounce)
│   │   ├── sort.js                 Selector de orden (nombre/precio)
│   │   ├── pagination.js           Controles anterior/siguiente del catálogo
│   │   └── modal.js                Modal de resumen (con focus trap)
│   │
│   └── utils/
│       ├── dom.js                  Selectores y referencias al DOM
│       ├── format.js               Normalización de texto y precios
│       ├── schema.js               Generador de JSON-LD (SEO)
│       └── helpers.js              Funciones utilitarias
│
├── manifest.json                   Configuración PWA (instalable en móvil)
├── favicon.svg                     Icono del sitio
│
├── .gitignore                      Archivos a no commitear
└── README.md                       Este archivo
```

---

## 🚀 Desarrollo local

### Requisitos
- Navegador moderno (Chrome, Firefox, Safari, Edge)
- Editor de código (VS Code recomendado)
- Git (para clonar el repo)

### Clonar y abrir

```bash
git clone https://github.com/MCC-Coder/MultiPiezas.git
cd MultiPiezas
```

Luego, elige una opción:

**Opción A — Live Server (recomendado en VS Code)**
1. Instala extensión "Live Server" en VS Code
2. Haz clic derecho en `index.html` $\rightarrow$ "Open with Live Server"
3. Se abre automáticamente en `http://localhost:5500`

**Opción B — Abrir directamente**
1. Haz doble clic en `index.html`
2. Se abre en tu navegador por defecto

**Opción C — Servidor HTTP simple**
```bash
# Con Python 3
python3 -m http.server 8080
# Luego: http://localhost:8080

# Con Node.js (si tienes npx)
npx http-server -p 8080
```

---

## 🔧 Configuración

Todas las constantes del proyecto viven en `js/config/config.js`. El proyecto es 100% estático, se edita ese archivo directamente.

| Constante | Qué es | Valor por defecto si falta |
|---|---|---|
| `SHEET_ID` | ID del Google Sheet (de la URL) | Requerido, sin fallback |
| `GOOGLE_API_KEY` | API key de Google Cloud (Sheets API v4) | Requerido, sin fallback |
| `WHATSAPP_NUMBER` | Número de WhatsApp del negocio, sin símbolos | Requerido, sin fallback |
| `SHEET_TAB` | Nombre de la pestaña del Sheet a leer | `"InventarioMP"` si se omite |

**Protección de la API Key:** está restringida por HTTP referrer en Google Cloud Console (solo acepta pedidos desde `multipiezas.netlify.app` y los orígenes de desarrollo local autorizados).

---

## 📋 Gestión del Catálogo (Google Sheets)

Los productos viven en un **Google Sheet**: [Abrir Hoja de Cálculo](https://docs.google.com/spreadsheets/d/1XnSq91BKGhaFLzOjVv_HM2m9wQtJlb48DEJDtYSSKcU)

**Encabezados requeridos** (primera fila):
| id | name | cat | subcat | genuino | japones | alternativo | img | desc |
|----|------|-----|--------|---------|---------|--------------|-----|------|
| Número único | Nombre del producto | `auto` o `moto` | Categoría secundaria | Precio Genuino (número, sin símbolos, ej: `18500`) | Precio Japonés | Precio Alternativo | URL de imagen | Breve descripción |

Las 3 columnas de precio son independientes: una fila puede tener solo `genuino`, o las 3, según qué calidades existan para ese repuesto. Una celda vacía simplemente no aparece como opción en el selector de precio del sitio (ver `js/utils/pricing.js`).

**Notas de actualización:**
- **Instantáneo:** Agregar o editar una fila refleja el cambio en el sitio.
- **Caché:** Debido al TTL de 30 min, los cambios pueden tardar en verse en el mismo navegador. Para forzar la actualización: borrar localStorage o abrir en modo incógnito.
- **Imágenes:** Deben ser URLs públicas (ImageKit, imgur, etc.).

---

## 🚢 Deploy

### Deploys automáticos
Cada vez que hagas `git push` a `main`, Netlify despliega el sitio automáticamente en `https://multipiezas.netlify.app`.

### Workflow sugerido
```bash
# 1. Crear rama
git checkout -b feature/nueva-funcionalidad
# 2. Cambios, commits y push
git add .
git commit -m "feat: descripción del cambio"
git push origin feature/nueva-funcionalidad
# 3. Merge a main via PR en GitHub
# 4. Netlify despliega automáticamente
```

---

## 📊 Rendimiento y Seguridad

- **Peso:** ~200 KB totales (HTML + CSS + JS).
- **Librerías:** 0 dependencias externas (JS vanilla puro).
- **Velocidad:** < 2s de carga en condiciones normales.
- **Seguridad:** HTTPS forzado por Netlify y restricción de Referrer en API Key.
- **PWA:** Instalable en dispositivos móviles vía `manifest.json`.

---

## 📝 Notas para desarrolladores

- **Modularidad:** Cada carpeta en `js/` tiene responsabilidad única.
- **Sin Build Step:** No requiere Webpack, Vite o Babel. Corre nativamente en navegadores modernos.
- **Estado:** `appState.js` es la fuente única de verdad. Cualquier cambio en la selección debe disparar `notifySelectionChanged()` en `cart.js`.
- **Dependencias Circulares:** Existen importaciones circulares intencionales entre `ui/products.js` $\leftrightarrow$ `features/cart.js` y `ui/modal.js` $\leftrightarrow$ `features/cart.js`. Están documentadas en los archivos y son seguras ya que se resuelven en runtime durante eventos, no en la evaluación inicial.
