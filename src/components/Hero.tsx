import { HERO_BG_URL } from '../config/constants';
import { getOptimizedImageUrl } from '../utils/imagekit';

export function Hero() {
  const hero640 = getOptimizedImageUrl(HERO_BG_URL, { width: 640, quality: 72 });
  const hero1024 = getOptimizedImageUrl(HERO_BG_URL, { width: 1024, quality: 74 });
  const hero1600 = getOptimizedImageUrl(HERO_BG_URL, { width: 1600, quality: 75 });

  return (
    <section className="relative overflow-hidden bg-[#0a0a0c]">
      <img
        src={hero1600 || HERO_BG_URL}
        srcSet={
          hero640 && hero1024 && hero1600
            ? `${hero640} 640w, ${hero1024} 1024w, ${hero1600} 1600w`
            : undefined
        }
        sizes="100vw"
        alt=""
        aria-hidden="true"
        decoding="async"
        fetchPriority="high"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(135deg,rgba(10,10,12,0.88)_0%,rgba(220,38,38,0.28)_100%)]"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-24">
        <div className="max-w-2xl">
          <span className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/15 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-green-300 sm:mb-5">
            <span
              className="h-2 w-2 rounded-full bg-primary animate-pulse-soft"
              aria-hidden="true"
            />
            Envíos a todo el país
          </span>

          <h1 className="text-3xl font-bold leading-[1.12] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Repuestos <span className="text-red-500">originales</span> y alternativos para tu vehículo
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-200 sm:mt-5 sm:text-lg">
            Elegí los productos, compará calidades y consultá precio y disponibilidad al instante por
            WhatsApp. Envíos a todo Bolivia desde Santa Cruz.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2 sm:mt-7 sm:flex sm:flex-wrap sm:gap-3">
            <a
              href="#catalogo"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full bg-primary px-4 py-3 text-center text-sm font-bold text-zinc-950 transition hover:bg-primary-hover active:scale-[0.98] sm:px-7 sm:py-3.5 sm:text-[15px]"
            >
              Buscar repuestos
            </a>
            <a
              href="#como-funciona"
              className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-white/15 bg-white/5 px-4 py-3 text-center text-sm font-bold text-text transition hover:bg-white/10 active:scale-[0.98] sm:px-7 sm:py-3.5 sm:text-[15px]"
            >
              Cómo funciona
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
