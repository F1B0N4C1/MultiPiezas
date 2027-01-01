import { SAFE_WA_URL_LENGTH, WHATSAPP_NUMBER } from '../config/constants';
import type { PriceTierKey, Product } from '../types/product';
import { formatBs } from './format';
import { getActiveTier } from './pricing';

export const CLIENT_NAME_MAX_LENGTH = 80;
export const CLIENT_COMMENT_MAX_LENGTH = 500;

export function buildWhatsappUrl(text: string, phone: string = WHATSAPP_NUMBER): string {
  return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
}

export function truncateText(text: string, maxChars: number): string {
  if (!text || maxChars <= 0) return '';
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars).trimEnd()}…`;
}

function getSafeQty(productId: string, quantities?: Record<string, number>): number {
  const raw = quantities?.[productId];
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 1;
  return Math.max(1, Math.floor(raw));
}

/**
 * Recorta un texto para que al codificarse con encodeURIComponent no exceda maxEncodedLen.
 * Evita dejar sustitutos UTF-16 partidos.
 */
function sliceToEncodedLength(text: string, maxEncodedLen: number): string {
  if (maxEncodedLen <= 0 || !text) return '';
  if (encodeURIComponent(text).length <= maxEncodedLen) return text;

  const chars = Array.from(text);
  let low = 0;
  let high = chars.length;
  let best = '';

  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const candidate = chars.slice(0, mid).join('').trimEnd();
    if (encodeURIComponent(candidate).length <= maxEncodedLen) {
      best = candidate;
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  return best;
}

interface BuildOpts {
  withPrices: boolean;
  commentMaxChars: number | null;
  maxItems: number | null;
  nameMaxChars: number | null;
  itemNameMaxChars: number | null;
  codeMaxChars: number | null;
}

function buildItemsList(
  items: Product[],
  selectedTier: Record<string, PriceTierKey>,
  quantities: Record<string, number> | undefined,
  opts: BuildOpts
): string {
  const shown = opts.maxItems !== null ? items.slice(0, opts.maxItems) : items;
  let list = '';

  shown.forEach((p, idx) => {
    const qty = getSafeQty(p.id, quantities);
    const qtyPrefix = qty > 1 ? `${qty}× ` : '';
    const displayName =
      opts.itemNameMaxChars !== null ? truncateText(p.name, opts.itemNameMaxChars) : p.name;
    const rawCode = p.codigo ? p.codigo.trim() : '';
    const displayCode =
      rawCode && opts.codeMaxChars !== 0
        ? opts.codeMaxChars !== null
          ? truncateText(rawCode, opts.codeMaxChars)
          : rawCode
        : '';
    const codeSuffix = displayCode ? ` (${displayCode})` : '';

    if (opts.withPrices) {
      const tier = getActiveTier(p, selectedTier);
      const priceText = tier
        ? qty > 1
          ? `${tier.label} ${formatBs(tier.amount)} (${formatBs(Math.round(tier.amount * qty * 100) / 100)})`
          : `${tier.label} ${formatBs(tier.amount)}`
        : 'Consultar precio';
      list += `${idx + 1}. ${qtyPrefix}${displayName}${codeSuffix} — ${priceText}\n`;
    } else {
      list += `${idx + 1}. ${qtyPrefix}${displayName}${codeSuffix}\n`;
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
  quantities: Record<string, number> | undefined,
  opts: BuildOpts
): string {
  const trimmedName = name.trim();
  const safeName =
    trimmedName && opts.nameMaxChars !== null
      ? truncateText(trimmedName, opts.nameMaxChars)
      : trimmedName;

  const greeting = safeName ? `Buen día, mi nombre es ${safeName}. ` : 'Buen día, ';
  const lead = items.length === 0 ? 'necesito información sobre repuestos disponibles.' : 'necesito cotización de los siguientes repuestos:\n\n';
  let msg = safeName
    ? `${greeting}${lead.charAt(0).toUpperCase()}${lead.slice(1)}`
    : `${greeting}${lead}`;

  if (items.length > 0) {
    msg += buildItemsList(items, selectedTier, quantities, opts);
  }

  const effectiveComment =
    opts.commentMaxChars !== null
      ? truncateText(comment.trim(), opts.commentMaxChars)
      : comment.trim();
  if (effectiveComment) {
    msg += `\n${effectiveComment}`;
  }
  msg += '\n\nQuedo atento a su respuesta. Gracias.';
  return msg;
}

export interface WhatsappMessageMeta {
  message: string;
  pricesOmittedForLength: boolean;
}

/**
 * Construye el mensaje de WhatsApp degradando progresivamente para garantizar
 * siempre buildWhatsappUrl(msg).length <= SAFE_WA_URL_LENGTH (incluso con cantidades, tildes y símbolos).
 */
export function buildMessageWithMeta(
  name: string,
  comment: string,
  items: Product[],
  selectedTier: Record<string, PriceTierKey>,
  quantities?: Record<string, number>
): WhatsappMessageMeta {
  const cleanName = name.trim();
  const steps: BuildOpts[] = [
    { withPrices: true, commentMaxChars: null, maxItems: null, nameMaxChars: null, itemNameMaxChars: null, codeMaxChars: null },
    { withPrices: false, commentMaxChars: null, maxItems: null, nameMaxChars: null, itemNameMaxChars: null, codeMaxChars: null },
    { withPrices: false, commentMaxChars: 150, maxItems: null, nameMaxChars: null, itemNameMaxChars: null, codeMaxChars: null },
    { withPrices: false, commentMaxChars: 0, maxItems: 10, nameMaxChars: null, itemNameMaxChars: null, codeMaxChars: null },
    { withPrices: false, commentMaxChars: 0, maxItems: 10, nameMaxChars: 60, itemNameMaxChars: 50, codeMaxChars: 24 },
    { withPrices: false, commentMaxChars: 0, maxItems: 6, nameMaxChars: 50, itemNameMaxChars: 40, codeMaxChars: 20 },
    { withPrices: false, commentMaxChars: 0, maxItems: 3, nameMaxChars: 40, itemNameMaxChars: 35, codeMaxChars: 0 },
    { withPrices: false, commentMaxChars: 0, maxItems: 1, nameMaxChars: 30, itemNameMaxChars: 30, codeMaxChars: 0 },
  ];

  let lastMsg = '';
  for (const step of steps) {
    lastMsg = buildMessage(cleanName, comment, items, selectedTier, quantities, step);
    if (buildWhatsappUrl(lastMsg).length <= SAFE_WA_URL_LENGTH) {
      return {
        message: lastMsg,
        pricesOmittedForLength: items.length > 0 && !step.withPrices,
      };
    }
  }

  // Garantía dura final ante nombres/títulos extremos con percent-encoding pesado.
  const prefix = `https://wa.me/${WHATSAPP_NUMBER}?text=`;
  const maxEncoded = Math.max(0, SAFE_WA_URL_LENGTH - prefix.length);
  const ellipsis = '…';
  const maxContentEncoded = Math.max(0, maxEncoded - encodeURIComponent(ellipsis).length);
  const hardTrimmed = sliceToEncodedLength(lastMsg, maxContentEncoded);
  return {
    message: hardTrimmed ? `${hardTrimmed}${ellipsis}` : '',
    pricesOmittedForLength: items.length > 0,
  };
}

export function buildMessageWithinLimit(
  name: string,
  comment: string,
  items: Product[],
  selectedTier: Record<string, PriceTierKey>,
  quantities?: Record<string, number>
): string {
  return buildMessageWithMeta(name, comment, items, selectedTier, quantities).message;
}

export function openWhatsappMessage(
  name: string,
  comment: string,
  items: Product[],
  selectedTier: Record<string, PriceTierKey>,
  quantities?: Record<string, number>
): string {
  const msg = buildMessageWithinLimit(name, comment, items, selectedTier, quantities);
  const url = buildWhatsappUrl(msg);
  window.open(url, '_blank', 'noopener,noreferrer');
  return url;
}
