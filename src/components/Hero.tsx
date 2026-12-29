import { HERO_BG_URL } from '../config/constants';

export function Hero() {
  return (
    <section
      className="relative overflow-hidden bg-cover bg-center"
      style={{
        backgroundImage: `linear-gradient(135deg, rgba(10,10,12,0.88) 0%, rgba(220,38,38,0.28) 100%), url('${HERO_BG_URL}')`,
      }}
    >
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
        <div className="max-w-2xl">
          <span className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/15 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-green-300">
            <span
              className="h-2 w-2 rounded-full bg-primary animate-pulse-soft"
              aria-hidden="true"
            />
            Envíos a todo el país
          </span>

          <h1 className="text-4xl font-bold leading-[1.12] tracking-tight text-white sm:text-5xl lg:text-6xl">
            Repuestos <span className="text-red-500">originales</span> y alternativos para tu vehículo
          </h1>

          <p className="mt-5 max-w-xl text-base leading-relaxed text-zinc-200 sm:text-lg">
            Elegí los productos, compará calidades y consultá precio y disponibilidad al instante por
            WhatsApp. Envíos a todo Bolivia desde Santa Cruz.
          </p>

          <div className="mt-7 flex flex-wrap gap-3">
            <a
              href="#catalogo"
              className="inline-flex items-center justify-center rounded-full bg-primary px-7 py-3.5 text-[15px] font-bold text-zinc-950 transition hover:bg-primary-hover active:scale-[0.98]"
            >
              Buscar repuestos
            </a>
            <a
              href="#como-funciona"
              className="inline-flex items-center justify-center rounded-full border border-white/15 bg-white/5 px-7 py-3.5 text-[15px] font-bold text-text transition hover:bg-white/10 active:scale-[0.98]"
            >
              Cómo funciona
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
