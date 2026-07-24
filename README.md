# MultiPiezas — Catálogo de repuestos

Catálogo online de repuestos para autos y motos en Santa Cruz, Bolivia.
Los clientes eligen productos y envían el pedido directamente por WhatsApp.

## Estructura del proyecto

```
├── index.html      Página principal
├── styles.css      Estilos (CSS puro, sin frameworks)
├── app.js          Lógica de la aplicación
├── products.js     Datos del catálogo (editar para agregar/quitar productos)
├── favicon.svg     Ícono del sitio
├── images/         Imágenes de productos y hero (formato WebP)
└── README.md       Este archivo
```

## Desarrollo local

No necesita servidor ni dependencias. Abrir `index.html` en el navegador.

Para servidor local (opcional):

```bash
python3 -m http.server 8080
# Abrir http://localhost:8080
```

## Deploy en Netlify

**Opción A — Drag & drop:**
1. Ir a [app.netlify.com/drop](https://app.netlify.com/drop)
2. Arrastrar toda la carpeta del proyecto
3. Listo

**Opción B — Conectado a Git:**
1. Subir el repo a GitHub/GitLab
2. En Netlify: "New site from Git"
3. Build settings: vacío (sitio estático)

## Personalización

| Qué cambiar | Dónde |
|---|---|
| Productos del catálogo | `products.js` — editar el array `products` |
| Número de WhatsApp | `app.js` — variable `WHATSAPP_NUMBER` |
| Colores del sitio | `styles.css` — variables en `:root` |
| Imágenes de productos | `images/` — reemplazar archivos `.webp` |
| Textos del hero y footer | `index.html` — secciones correspondientes |

## Rendimiento

- **~500 KB** total (HTML + CSS + JS + imágenes)
- Imágenes en formato WebP (~96% más livianas que PNG)
- Sin frameworks ni librerías externas
- CSS y JS cacheables como archivos independientes

## Contacto

Para consultas sobre el negocio: WhatsApp [+591 73617867](https://wa.me/59173617867)
