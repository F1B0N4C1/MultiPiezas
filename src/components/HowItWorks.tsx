import { useState } from 'react';
import { ChevronDown, Clock, CreditCard, MessageCircle, Truck } from 'lucide-react';

const STEPS = [
  {
    number: 1,
    title: 'Elegí los repuestos',
    detail: 'Buscá por nombre, código o categoría y tocá los productos que necesitás.',
  },
  {
    number: 2,
    title: 'Revisá el pedido',
    detail: 'Verificá las piezas seleccionadas, la calidad de cada una y agregá tu nombre.',
  },
  {
    number: 3,
    title: 'Cotizá por WhatsApp',
    detail: 'Te respondemos con precio, disponibilidad y opciones de envío a todo Bolivia.',
  },
] as const;

const TRUST_ITEMS = [
  {
    icon: Truck,
    title: 'Retiro y envíos',
    detail: 'Santa Cruz y flotas a todo Bolivia',
  },
  {
    icon: CreditCard,
    title: 'Pagos',
    detail: 'QR Simple, transferencia y efectivo',
  },
  {
    icon: Clock,
    title: 'Horarios',
    detail: 'Consultá atención por WhatsApp',
  },
  {
    icon: MessageCircle,
    title: 'Atención directa',
    detail: 'Respuesta rápida por WhatsApp',
  },
] as const;

export function HowItWorks() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section
      id="como-funciona"
      className="mt-6 border-y border-white/5 bg-zinc-900/40 md:mt-14"
    >
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 md:py-14">
        <h2 className="mb-6 text-center text-3xl font-bold text-text sm:text-4xl md:mb-10">
          ¿Cómo funciona?
        </h2>

        {/* Mobile (<768px): acordeón de 1 columna con transición suave */}
        <div className="space-y-3 md:hidden">
          {STEPS.map((step, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={step.number}
                className={`overflow-hidden rounded-2xl border bg-surface transition ${
                  isOpen ? 'border-white/25' : 'border-border'
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`step-panel-${step.number}`}
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="flex w-full items-center gap-3.5 px-4 py-3.5 text-left focus-visible:outline-offset-[-2px]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-lg font-bold text-text">
                    {step.number}
                  </span>
                  <span className="flex-1 text-base font-bold text-text">{step.title}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-text-muted transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-text' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                <div
                  id={`step-panel-${step.number}`}
                  className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                    isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
                  }`}
                >
                  <div className="overflow-hidden">
                    <p className="px-4 pb-4 pl-[4.35rem] text-sm leading-relaxed text-text-muted">
                      {step.detail}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop (>=768px): tarjetas estáticas de 3 columnas (sin botones falsos) */}
        <div className="hidden gap-6 md:grid md:grid-cols-3">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-border bg-surface p-6 transition hover:-translate-y-1 hover:border-white/25 hover:shadow-xl hover:shadow-black/30"
            >
              <div className="mb-3 flex items-center gap-3.5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/10 text-2xl font-bold text-text">
                  {step.number}
                </span>
                <h3 className="text-lg font-bold text-text">{step.title}</h3>
              </div>
              <p className="text-sm leading-relaxed text-text-muted">{step.detail}</p>
            </div>
          ))}
        </div>

        {/* Tira de confianza local (Santa Cruz / Bolivia) */}
        <div className="mt-8 grid grid-cols-2 gap-3 border-t border-white/10 pt-8 md:mt-10 md:grid-cols-4 md:gap-4">
          {TRUST_ITEMS.map(({ icon: Icon, title, detail }) => (
            <div
              key={title}
              className="flex items-start gap-2.5 rounded-xl border border-white/5 bg-surface/60 p-3 sm:p-3.5"
            >
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/5 text-text-muted">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-text sm:text-sm">{title}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-text-dim sm:text-xs">{detail}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
