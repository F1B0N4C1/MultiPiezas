# MultiPiezas — Catálogo de repuestos (v3)

Catálogo online de repuestos para autos y motos en Santa Cruz, Bolivia, con cotización directa por WhatsApp y panel de administración privado con seguimiento de costos por calidad.

---

## Arquitectura

```
Cliente (Navegador) — React + TypeScript + Vite + Tailwind CSS v4
   ├── /        → Catálogo público (lectura de productos activos)
   │               └── WhatsApp API (wa.me) para cotizaciones
   └── /admin   → Panel privado (Google Sign-In, solo administrador)
                   ├── Gestión de repuestos (/products)
                   ├── Costos privados por calidad (/productCosts)
                   └── Importación masiva desde CSV (Google Sheets)

Backend serverless: Firebase
   ├── Firebase Hosting       (CDN global + SSL + SPA rewrites)
   ├── Cloud Firestore        (base de datos nombrada: (default))
   ├── Firebase Auth          (Google Sign-In para /admin)
   └── Firestore Rules        (acceso mínimo privilegio)

Imágenes: ImageKit.io (optimización al vuelo con ?tr=w-...,q-...,f-auto)
```

---

## Modelo de datos en Firestore

Para evitar exponer costos de adquisición al navegador de los clientes (en Firestore las reglas aplican por documento completo, no por campo), los datos se dividen en dos colecciones vinculadas por el mismo ID:

### 1. `/products/{productId}` (pública solo para `active == true`)
- `legacyId` *(opcional)*: ID numérico del catálogo original de Google Sheets.
- `name`: Nombre del repuesto (1–160 caracteres).
- `codigo`: Código OEM o de fabricante (0–80 caracteres).
- `cat`: Categoría principal (`auto`, `moto`, etc.).
- `subcat`: Subcategoría (`Motor`, `Frenos`, `Caja`, `Faroles`, etc.).
- `prices`: Mapa de precios de venta en Bs. por calidad (`genuino`, `japones`, `alternativo`).
- `img`: URL pública HTTP(S) de ImageKit o vacío.
- `desc`: Descripción / compatibilidad vehicular.
- `active`: `true` si es visible en la tienda, `false` si está pausado.
- `createdAt`, `updatedAt`: Timestamps del servidor (`createdAt` inmutable).

### 2. `/productCosts/{productId}` (estrictamente solo administrador)
- `productId`: ID coincidente con `/products/{productId}` (inmutable).
- `costs`: Mapa de costos privados de adquisición en Bs. por calidad (`genuino`, `japones`, `alternativo`).
- `notes`: Notas privadas de proveedor.
- `createdAt`, `updatedAt`: Timestamps del servidor (`createdAt` inmutable).

> **Seguridad:** Ningún usuario sin iniciar sesión ni otra cuenta de Google distinta al administrador autorizado (`cuellar.cuellar.miguel@gmail.com`, con `email_verified == true`) puede leer `productCosts`, ver productos pausados ni modificar datos.

---

## Estructura del proyecto

```
MultiPiezas/
├── index.html                        Punto de entrada HTML
├── firebase.json                     Configuración de Firebase Hosting y Firestore Rules
├── firebase-blueprint.json           Esquema de colecciones Firestore
├── firebase-applet-config.example.json Plantilla de configuración web de Firebase
├── firestore.rules                   Reglas de seguridad (mínimo privilegio)
├── eslint.config.js                  Linting de reglas de seguridad
├── public/
│   ├── logo-multipiezas.svg          Logo SVG recortado (sin desborde en header)
│   ├── favicon.svg                   Ícono SVG
│   ├── icon-192.png / icon-512.png   Íconos PWA optimizados
│   ├── manifest.json                 Manifiesto PWA
│   ├── robots.txt                    Bloquea indexación de /admin
│   └── sitemap.xml                   Sitemap del sitio
├── scripts/
│   └── import-sheet.mjs              Script CLI de migración desde CSV de Google Sheets
└── src/
    ├── config/constants.ts           WhatsApp, admin email, calidades y caché
    ├── types/product.ts              Tipos TypeScript estrictos
    ├── lib/
    │   ├── firebase.ts               Inicialización segura del SDK de Firebase
    │   └── firestoreErrors.ts        Manejo estructurado de errores de permisos
    ├── services/productsService.ts   Lecturas, escrituras atómicas (writeBatch) e importación
    ├── context/AuthContext.tsx       Google Sign-In (signInWithPopup + fallback)
    ├── hooks/
    │   ├── useCatalog.ts             Caché independiente con TTL de 30 min (stale-while-revalidate)
    │   └── useCart.ts                Carrito persistente desacoplado del caché de productos
    ├── utils/
    │   ├── format.ts                 Normalización, formato Bs. y parseo decimal/miles
    │   ├── pricing.ts                Tier activo y cálculo de margen por calidad
    │   ├── imagekit.ts               Limpieza y optimización de URLs de ImageKit
    │   ├── whatsapp.ts               Constructor de mensajes respetando límite seguro
    │   ├── csvParser.ts              Parser RFC-4180 para CSVs de Google Sheets
    │   ├── schema.ts                 JSON-LD AutoPartsStore para SEO
    │   └── __tests__/                Pruebas unitarias (Vitest)
    ├── components/                   Componentes públicos de la tienda y modal de carrito
    │   └── admin/                    Formularios de producto/costos e importador CSV
    └── pages/
        ├── CatalogPage.tsx           Tienda pública (/)
        └── AdminPage.tsx             Panel de administración lazy-loaded (/admin)
```

---

## Desarrollo local

Requisitos: Node.js 22+ y `npm` o `bun`.

```bash
# 1. Instalar dependencias
bun install   # o: npm install

# 2. firebase-applet-config.json ya incluye la configuración web pública (no secreta).
#    Si conectás otro proyecto de Firebase, partí de firebase-applet-config.example.json.

# 3. Levantar servidor de desarrollo
bun run dev   # o: npm run dev

# 4. Ejecutar pruebas unitarias, linting y validación de reglas
bun run test
bun run lint
bun run lint:rules

# 5. Compilar para producción (dist/)
bun run build
```

---

## Migración de datos desde Google Sheets (`InventarioMP`)

1. Exportá tu hoja como `.csv`.
2. Podés validar la limpieza de filas desde la terminal:
   ```bash
   node scripts/import-sheet.mjs ruta/al/archivo.csv --dry-run
   ```
3. Para cargar los productos en Firestore, iniciá sesión en `/admin`, hacé clic en **Importar CSV**, revisá la vista previa y confirmá. El importador es idempotente (`legacy-N`), omite filas vacías, limpia URLs inválidas como `.` y acepta columnas opcionales `cost_genuino`, `cost_japones`, `cost_alternativo` y `cost_notes`.

---

## Despliegue en Firebase Hosting

1. Configurá `firebase-applet-config.json` con los datos de tu proyecto y `.firebaserc` con tu `projectId`.
2. Desplegá las reglas de Firestore con `gcloud`:
   ```bash
   gcloud alpha firebase security-rules release "cloud.firestore/(default)" \
     --source=firestore.rules --project="TU_PROJECT_ID" --quiet
   ```
3. Compilá y desplegá el frontend estático (`dist/`) en Firebase Hosting:
   ```bash
   bun run build
   npx -y firebase-tools@latest login
   npx -y firebase-tools@latest deploy --only hosting
   ```
4. Actualizá `public/robots.txt` y `public/sitemap.xml` con tu URL final `.web.app` y asegurate de que ese dominio esté autorizado en **Firebase Auth → Authorized domains**.
