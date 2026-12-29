import { MessageCircle } from 'lucide-react';

interface WhatsappFloatProps {
  onClick: () => void;
}

export function WhatsappFloat({ onClick }: WhatsappFloatProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Consultar por WhatsApp"
      className="group fixed bottom-6 right-5 z-40 flex h-[52px] w-[52px] items-center justify-center gap-0 overflow-hidden whitespace-nowrap rounded-full bg-primary text-zinc-950 shadow-lg shadow-primary/35 transition-all duration-200 hover:bg-primary-hover sm:bottom-8 sm:right-6 [@media(hover:hover)]:hover:w-auto [@media(hover:hover)]:hover:gap-2 [@media(hover:hover)]:hover:px-5 [@media(hover:hover)]:focus-visible:w-auto [@media(hover:hover)]:focus-visible:gap-2 [@media(hover:hover)]:focus-visible:px-5"
    >
      <MessageCircle className="h-7 w-7 shrink-0 fill-current" aria-hidden="true" />
      <span className="max-w-0 text-sm font-bold opacity-0 transition-all duration-200 [@media(hover:hover)]:group-hover:max-w-[200px] [@media(hover:hover)]:group-hover:opacity-100 [@media(hover:hover)]:group-focus-visible:max-w-[200px] [@media(hover:hover)]:group-focus-visible:opacity-100">
        Consultar por WhatsApp
      </span>
    </button>
  );
}
