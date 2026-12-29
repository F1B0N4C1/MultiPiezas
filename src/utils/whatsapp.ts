import { SAFE_WA_URL_LENGTH, WHATSAPP_NUMBER } from '../config/constants';
import type { PriceTierKey, Product } from '../types/product';
import { formatBs } from './format';
import { getActiveTier } from './pricing';

export function buildWhatsappUrl(text: string, phone: string = WHATSAPP_NUMBER): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function truncateText(text: string, maxChars: number): string {
  if (!text || maxChars <= 0) return '';
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars).trimEnd()}…`;
}

interface BuildOpts {
  withPrices: boolean;
  commentMaxChars: number | null;
  maxItems: number | null;
}

function buildItemsList(
  items: Product[],
  selectedTier: Record<string, PriceTierKey>,
  withPrices: boolean,
  maxItems: number | null
): string {
  const shown = maxItems !== null ? items.slice(0, maxItems) : items;
  let list = '';

  shown.forEach((p, idx) => {
    const codeSuffix = p.codigo ? ` (${p.codigo})` : '';
    if (withPrices) {
      const tier = getActiveTier(p, selectedTier);
      const priceText = tier ? `${tier.label} ${formatBs(tier.amount)}` : 'Consultar precio';
      list += `${idx + 1}. ${p.name}${codeSuffix} — ${priceText}\n`;
    } else {
      list += `${idx + 1}. ${p.name}${codeSuffix}\n`;
    }
  });

  const omitted = items.length - shown.length;
  if (omitted > 0) {
    list += `…y ${omitted} repuesto${omitted === 1 ? '' : 's'} más (te paso el detalle completo apenas confirmes).\n`;
  }
  return list;
}

function buildMessage(
  name: string,
  comment: string,
  items: Product[],
  selectedTier: Record<string, PriceTierKey>,
  opts: BuildOpts
): string {
  let msg = '';
  if (items.length === 0) {
    msg = `Buen día, mi nombre es ${name}. Necesito información sobre repuestos disponibles.`;
  } else {
    msg = `Buen día, mi nombre es ${name}. Necesito cotización de los siguientes repuestos:\n\n`;
    msg += buildItemsList(items, selectedTier, opts.withPrices, opts.maxItems);
  }

  const effectiveComment =
    opts.commentMaxChars !== null ? truncateText(comment.trim(), opts.commentMaxChars) : comment.trim();
  if (effectiveComment) {
    msg += `\n${effectiveComment}`;
  }
  msg += '\n\nQuedo atento a su respuesta. Gracias.';
  return msg;
}

/**
 * Construye el mensaje de WhatsApp degradando progresivamente para no superar SAFE_WA_URL_LENGTH.
 * Corrige el bug previo donde commentMaxChars: 0 insertaba una elipsis suelta "…".
 */
export function buildMessageWithinLimit(
  name: string,
  comment: string,
  items: Product[],
  selectedTier: Record<string, PriceTierKey>
): string {
  const steps: BuildOpts[] = [
    { withPrices: true, commentMaxChars: null, maxItems: null },
    { withPrices: false, commentMaxChars: null, maxItems: null },
    { withPrices: false, commentMaxChars: 150, maxItems: null },
    { withPrices: false, commentMaxChars: 0, maxItems: 10 },
  ];

  let lastMsg = '';
  for (const step of steps) {
    lastMsg = buildMessage(name.trim(), comment, items, selectedTier, step);
    if (buildWhatsappUrl(lastMsg).length <= SAFE_WA_URL_LENGTH) {
      return lastMsg;
    }
  }
  return lastMsg;
}

export function openWhatsappMessage(
  name: string,
  comment: string,
  items: Product[],
  selectedTier: Record<string, PriceTierKey>
): void {
  const msg = buildMessageWithinLimit(name, comment, items, selectedTier);
  window.open(buildWhatsappUrl(msg), '_blank', 'noopener,noreferrer');
}
