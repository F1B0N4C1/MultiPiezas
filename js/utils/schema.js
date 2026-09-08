/**
 * schema.js — Generador de structured data (JSON-LD) para SEO.
 * 
 * Crea un schema.org/LocalBusiness con ofertas de productos.
 * Se inyecta en el <head> como <script type="application/ld+json">.
 */
import { cheapestPrice } from "./pricing.js";

export function generateSchema(products = []) {
    const baseSchema = {
        "@context": "https://schema.org",
        "@type": "LocalBusiness",
        "name": "MultiPiezas",
        "description": "Repuestos originales y alternativos para autos y motos en Santa Cruz, Bolivia. Consultá disponibilidad y precio por WhatsApp.",
        "image": "https://ik.imagekit.io/ajcp/hero-bg.webp?updatedAt=1785221816259",
        "url": "https://multipiezas.netlify.app",
        "telephone": "+59173617867",
        "address": {
            "@type": "PostalAddress",
            "addressLocality": "Santa Cruz",
            "addressCountry": "BO"
        },
        "areaServed": {
            "@type": "Country",
            "name": "Bolivia"
        },
        "contactPoint": {
            "@type": "ContactPoint",
            "contactType": "Customer Service",
            "availableLanguage": "Spanish"
        }
    };

    // Si hay productos, agregar ofertas (primeros 10 para no inflar el JSON)
    if (products && products.length > 0) {
        baseSchema.offers = products.slice(0, 10).map((product) => {
            const cheapest = cheapestPrice(product.prices);
            return {
                "@type": "Offer",
                "name": product.name,
                "description": product.desc || "",
                "image": product.img || "https://ik.imagekit.io/ajcp/hero-bg.webp",
                "price": cheapest ? String(cheapest.amount) : "0",
                "priceCurrency": "BOB",
                "availability": "https://schema.org/InStock",
                "category": product.cat === "auto" ? "Auto Repuestos" : "Moto Repuestos"
            };
        });
    }

    return baseSchema;
}

/**
 * Inyecta el schema JSON-LD en el <head> del documento.
 * Se ejecuta en main.js después de cargar los productos.
 */
export function injectSchema(schema) {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(schema);
    document.head.appendChild(script);
}
