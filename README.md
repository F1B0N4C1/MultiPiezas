# MultiPiezas — Catálogo de repuestos

Catálogo online de repuestos para autos y motos en Santa Cruz, Bolivia.
Los clientes seleccionan productos, verifican el pedido y lo envían directamente por WhatsApp.

**URL:** https://multipiezas.netlify.app

---

## 🏗️ Arquitectura

```
Google Sheets (catálogo)
        ↓
   Google Sheets API
        ↓
Cliente (navegador) ← HTML + CSS + JS vanilla
        ↓
   WhatsApp Web
        ↓
   Número de negocio
```

**Stack:**
- **Frontend:** HTML5, CSS3 (sin frameworks), JavaScript vanilla (módulos ES6)
- **Datos:** Google Sheets (fuente única de verdad para productos)
- **Imágenes:** URLs externas (ImageKit o similar)
- **Hospedaje:** Netlify (auto-deploy desde GitHub)
- **Modelo:** 100% estático, 0 backend, 0 servidor

---

## 📁 Estructura del proyecto

```
MultiPiezas/
├── index.html                      Página principal (estructura HTML)
│
├── assets/
│   └── logo-multipiezas.svg        Logo del sitio (header)
│
├── favicon.png                     Favicon (fallback PNG junto a favicon.svg)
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
│   │   └── googleSheets.js         Fetch productos desde Google Sheets API
│   │
│   ├── state/
│   │   └── appState.js             Estado compartido (productos, filtros, carrito)
│   │
│   ├── features/
│   │   ├── cart.js                 Lógica de selección de productos
│   │   └── whatsapp.js             Construcción y envío de mensajes por WhatsApp
│   │
│   ├── ui/
│   │   ├── products.js             Renderizado de grilla de catálogo
│   │   ├── filters.js              Filtros por categoría y subcategoría
│   │   ├── search.js               Búsqueda de productos
│   │   ├── sort.js                 Selector de orden (nombre/precio)
│   │   ├── pagination.js           Controles anterior/siguiente del catálogo
│   │   └── modal.js                Modal de resumen del pedido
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
├── README.md                       Este archivo
└── .git/                           Historial de versiones (Git)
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
2. Haz clic derecho en `index.html` → "Open with Live Server"
3. Se abre automáticamente en `http://localhost:5500`

**Opción B — Abrir directamente**
1. Haz doble clic en `index.html`
2. Se abre en tu navegador por defecto

**Opción C — Servidor HTTP simple** (si prefieres otro puerto)
```bash
# Con Python 3
python3 -m http.server 8080
# Luego: http://localhost:8080

# Con Node.js (si tienes npx)
npx http-server -p 8080
```

---

## 🔧 Configuración

Todas las constantes del proyecto (`SHEET_ID`, `GOOGLE_API_KEY`, `WHATSAPP_NUMBER`, `SHEET_TAB`) viven directamente en `js/config/config.js`. El proyecto es 100% estático, sin build step, así que no hay variables de entorno: se edita ese archivo directamente.

| Constante | Qué es | Valor por defecto si falta |
|---|---|---|
| `SHEET_ID` | ID del Google Sheet (de la URL) | Requerido, sin fallback |
| `GOOGLE_API_KEY` | API key de Google Cloud (Sheets API v4) | Requerido, sin fallback |
| `WHATSAPP_NUMBER` | Número de WhatsApp del negocio, sin símbolos | Requerido, sin fallback |
| `SHEET_TAB` | Nombre de la pestaña del Sheet a leer | `"InventarioMP"` si se omite |

**Protección de la API Key:** está restringida por HTTP referrer en Google Cloud Console (solo acepta pedidos desde `multipiezas.netlify.app` y los orígenes de desarrollo local autorizados). Esa restricción es la protección real — no depende de ocultar el valor en el código.

---

## 📋 Cómo usar el catálogo

### Agregar/editar productos

Los productos viven en **Google Sheets**: https://docs.google.com/spreadsheets/d/1XnSq91BKGhaFLzOjVv_HM2m9wQtJlb48DEJDtYSSKcU

**Encabezados requeridos** (primera fila):
| id | name | cat | subcat | price | img | desc |
|----|------|-----|--------|-------|-----|------|
| Número único | Nombre del producto | `auto` o `moto` | Categoría secundaria | Precio (ej: "$50") | URL de imagen | Breve descripción |

**Ejemplo:**
| id | name | cat | subcat | price | img | desc |
|----|------|-----|--------|-------|-----|------|
| 1 | Filtro de aire | auto | Filtros | $25 | https://imagekit.io/... | Filtro estándar |
| 2 | Aceite 10W40 | moto | Aceites | $15 | https://imagekit.io/... | Sintético |

**Notas:**
- Agregar una fila nueva = aparece automáticamente en el catálogo
- Editar una celda = cambios visibles en ~30 minutos (caché local) o al instante si borrás el localStorage / abrís en modo incógnito
- Borrar una fila = producto desaparece del catálogo
- Las imágenes deben ser URLs públicas (ImageKit, imgur, etc.)

### Cambiar número de WhatsApp

En `js/config/config.js`:
```js
WHATSAPP_NUMBER: "59173617867",  // ← Cambiar este número (sin símbolos)
```

### Personalizar colores

En `css/variables.css`:
```css
:root {
    --bg: #131110;              /* Fondo general del sitio */
    --surface: #1c1a18;         /* Fondo de tarjetas y superficies */
    --primary: #25D366;         /* Verde: WhatsApp y acciones principales */
    --destructive: #dc2626;     /* Rojo: marca y acciones de eliminar */
    --text: #f5f5f5;            /* Texto principal */
    /* ... más variables (ver css/variables.css para la lista completa) */
}
```

### Personalizar textos

En `index.html`:
- **Hero:** Sección `<section class="hero">`
- **Pasos:** Sección `<section id="como-funciona">`
- **Footer:** Etiqueta `<footer>`

---

## 🚢 Deploy

### Deploys automáticos (ya configurado)

Cada vez que hagas `git push` a `main`:
1. GitHub notifica a Netlify
2. Netlify descarga el código
3. Genera el sitio estático
4. Lo publica en `https://multipiezas.netlify.app`

**Tiempo:** ~30 segundos

### Workflow de desarrollo

```bash
# 1. Crea una rama para tu feature
git checkout -b feature/nombre-feature

# 2. Haz cambios localmente y prueba

# 3. Commit y push
git add .
git commit -m "Descripción clara del cambio"
git push origin feature/nombre-feature

# 4. Abre un Pull Request en GitHub (opcional pero recomendado)

# 5. Una vez revisado, merge a main
git checkout main
git merge feature/nombre-feature
git push origin main

# 6. Netlify despliega automáticamente
```

---

## 🎯 Flujo de usuario

1. **Explorar:** Usuario abre el sitio, ve el catálogo por categoría
2. **Seleccionar:** Toca productos para agregarlos al carrito
3. **Revisar:** Abre modal con resumen de pedido
4. **Consultar:** Entra nombre, comentarios opcionales, envía por WhatsApp
5. **Recibir:** El negocio recibe el mensaje vía WhatsApp Web/App

---

## 📊 Rendimiento

- **Tamaño total:** ~200 KB (HTML + CSS + JS)
- **Imágenes:** URLs externas (no cuentan en el bundle)
- **Librerías externas:** 0 (vanilla JS puro)
- **Tiempo carga:** < 2s (en 4G)
- **PWA:** Instalable en móvil (via `manifest.json`)

---

## 🔒 Seguridad

- **API Key:** Restringida a Google Sheets API + referrer `multipiezas.netlify.app`
- **HTTPS:** Forzado en Netlify
- **CORS:** Google Sheets API permite lecturas públicas
- **Roadmap:** Migrar API Key a Netlify Functions (proxy backend)

---

## 📝 Notas para desarrolladores

- **Modularidad:** Cada carpeta en `js/` tiene responsabilidad única
- **Sin build:** No necesita webpack, Vite, etc. Corre tal cual en el navegador
- **Estado:** `appState.js` es la fuente única de verdad (productos, filtros, selección)
- **Circular imports:** los módulos con dependencia circular intencional (`ui/products.js` ↔ `features/cart.js`, `ui/modal.js` ↔ `features/cart.js`) documentan la justificación directamente en su propio encabezado de archivo (son seguras porque se resuelven en runtime, no durante la evaluación inicial de los módulos)

---

## 🤝 Contribuir

1. Clona el repo
2. Crea una rama (`git checkout -b feature/tu-feature`)
3. Haz cambios y prueba localmente
4. Commit con mensajes claros
5. Push y abre un PR

---

## 📞 Contacto

Para consultas sobre el negocio:
- WhatsApp: [+591 73617867](https://wa.me/59173617867)
- Sitio: https://multipiezas.netlify.app
