interface WhatsappFloatProps {
  cartCount?: number;
  onClick: () => void;
}

function WhatsappIcon({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.6 5.95L0 24l6.33-1.66a11.85 11.85 0 0 0 5.73 1.46h.01c6.55 0 11.89-5.34 11.89-11.9 0-3.18-1.24-6.17-3.44-8.42ZM12.07 21.8h-.01a9.87 9.87 0 0 1-5.03-1.38l-.36-.21-3.76.98 1-3.66-.24-.38a9.86 9.86 0 0 1-1.51-5.25c0-5.45 4.44-9.89 9.9-9.89 2.64 0 5.12 1.03 6.99 2.9a9.82 9.82 0 0 1 2.9 7c0 5.45-4.44 9.89-9.88 9.89Zm5.42-7.41c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.16-.17.2-.35.22-.64.08-.3-.15-1.25-.46-2.38-1.47-.88-.78-1.47-1.75-1.64-2.05-.17-.3-.02-.46.13-.6.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.88 1.22 3.08.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.42.25-.7.25-1.3.17-1.42-.07-.12-.27-.2-.57-.35Z" />
    </svg>
  );
}

export function WhatsappFloat({ cartCount = 0, onClick }: WhatsappFloatProps) {
  return (
    <div className="fixed bottom-[max(1.5rem,env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))] z-40 sm:bottom-8 sm:right-6">
      <button
        type="button"
        onClick={onClick}
        aria-label={
          cartCount > 0
            ? `Consultar por WhatsApp (${cartCount} seleccionados)`
            : 'Consultar por WhatsApp'
        }
        className="group relative flex h-12 w-12 items-center justify-center gap-0 overflow-hidden whitespace-nowrap rounded-full bg-primary text-white shadow-[0_8px_24px_rgba(0,0,0,0.45),0_2px_10px_rgba(37,211,102,0.35)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-hover focus-visible:outline-white sm:h-13 sm:w-13 [@media(hover:hover)]:hover:w-auto [@media(hover:hover)]:hover:gap-2 [@media(hover:hover)]:hover:px-5 [@media(hover:hover)]:focus-visible:w-auto [@media(hover:hover)]:focus-visible:gap-2 [@media(hover:hover)]:focus-visible:px-5"
      >
        <WhatsappIcon className="h-[30px] w-[30px] shrink-0 text-white" />
        <span className="max-w-0 text-sm font-bold text-zinc-950 opacity-0 transition-all duration-200 [@media(hover:hover)]:group-hover:max-w-[200px] [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:max-w-[200px] [@media(hover:hover)]:group-focus-visible:opacity-100">
          Consultar por WhatsApp
        </span>
      </button>

      {cartCount > 0 && (
        <span
          aria-live="polite"
          className="pointer-events-none absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-bg bg-zinc-950 px-1 text-[11px] font-bold tabular-nums text-primary"
        >
          {cartCount}
        </span>
      )}
    </div>
  );
}
