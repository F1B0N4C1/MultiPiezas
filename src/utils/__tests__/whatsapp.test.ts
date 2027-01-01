import { describe, expect, it } from 'vitest';
import { SAFE_WA_URL_LENGTH, WHATSAPP_NUMBER } from '../../config/constants';
import type { Product } from '../../types/product';
import { buildMessageWithinLimit, buildMessageWithMeta, buildWhatsappUrl, truncateText } from '../whatsapp';

function makeProduct(index: number, nameExtra = ''): Product {
  return {
    id: `legacy-${index}`,
    legacyId: index,
    name: `Repuesto de prueba numero ${index}${nameExtra}`,
    codigo: `OEM-90311-${String(index).padStart(5, '0')}`,
    cat: 'auto',
    subcat: 'MOTOR',
    prices: { genuino: 120, japones: 80, alternativo: 50 },
    img: '',
    desc: '',
    active: true,
  };
}

describe('buildWhatsappUrl', () => {
  it('uses default MultiPiezas WhatsApp number 59173617867', () => {
    expect(WHATSAPP_NUMBER).toBe('59173617867');
    const url = buildWhatsappUrl('Hola MultiPiezas');
    expect(url).toBe('https://wa.me/59173617867?text=Hola%20MultiPiezas');
  });
});

describe('truncateText', () => {
  it('returns empty string when maxChars is 0 or negative', () => {
    expect(truncateText('Comentario largo', 0)).toBe('');
    expect(truncateText('Comentario largo', -5)).toBe('');
  });

  it('truncates text exceeding maxChars with ellipsis', () => {
    expect(truncateText('Hola mundo', 4)).toBe('Hola…');
    expect(truncateText('Hola', 10)).toBe('Hola');
  });
});

describe('buildMessageWithinLimit', () => {
  it('keeps prices and full comment when URL fits under SAFE_WA_URL_LENGTH', () => {
    const items = [makeProduct(1)];
    const msg = buildMessageWithinLimit('Miguel', 'Toyota Corolla 2018', items, {
      'legacy-1': 'japones',
    });
    expect(msg).toContain('Japonés 80 Bs.');
    expect(msg).toContain('Toyota Corolla 2018');
    expect(buildWhatsappUrl(msg).length).toBeLessThanOrEqual(SAFE_WA_URL_LENGTH);
  });

  it('degrades progressively by dropping prices first, then capping comment, then capping items', () => {
    // Step 2: 20 items with prices exceeds 1900 encoded chars; dropping prices fits under limit.
    const itemsStep2 = Array.from({ length: 20 }, (_, i) => makeProduct(i + 1));
    const msgNoPrices = buildMessageWithinLimit('Carlos', 'Urgente hoy', itemsStep2, {});
    expect(msgNoPrices).not.toContain('Bs.');
    expect(msgNoPrices).toContain('Urgente hoy');
    expect(msgNoPrices).toContain('20. Repuesto de prueba numero 20');
    expect(buildWhatsappUrl(msgNoPrices).length).toBeLessThanOrEqual(SAFE_WA_URL_LENGTH);

    // Step 3: 15 items without prices + very long comment forces comment truncation to 150 chars.
    const itemsStep3 = Array.from({ length: 15 }, (_, i) => makeProduct(i + 1));
    const longComment = 'A'.repeat(1100);
    const msgTruncatedComment = buildMessageWithinLimit('Carlos', longComment, itemsStep3, {});
    expect(msgTruncatedComment).not.toContain('Bs.');
    expect(msgTruncatedComment).toContain(`${'A'.repeat(150)}…`);
    expect(msgTruncatedComment).not.toContain('A'.repeat(151));
    expect(buildWhatsappUrl(msgTruncatedComment).length).toBeLessThanOrEqual(SAFE_WA_URL_LENGTH);
  });

  it('step 4 omits comment cleanly without inserting a lone ellipsis "…"', () => {
    const manyItems = Array.from({ length: 28 }, (_, i) =>
      makeProduct(i + 1, ' para Toyota Corolla Altis')
    );
    const msg = buildMessageWithinLimit('Cliente', 'Este comentario debe omitirse por completo', manyItems, {});
    expect(buildWhatsappUrl(msg).length).toBeLessThanOrEqual(SAFE_WA_URL_LENGTH);
    expect(msg).toContain('…y 18 repuestos más');
    expect(msg).not.toContain('Este comentario debe omitirse');
    // Ensure there is no standalone ellipsis line where the comment was stripped.
    expect(msg.split('\n').some((line) => line.trim() === '…')).toBe(false);
    expect(msg).not.toMatch(/\n\n…\n\n/);
  });

  it('never exceeds SAFE_WA_URL_LENGTH even with extreme names, long codes, and heavy encoding', () => {
    const encodedName = 'Ñandú & Óscar #% / '.repeat(14); // 266 chars with heavy % encoding
    const heavyItems: Product[] = Array.from({ length: 10 }, (_, idx) => ({
      id: `heavy-${idx + 1}`,
      name: `Piñón cigüeñal & árbol de levas #${idx + 1} ${'óñ%&/'.repeat(24)}`.slice(0, 160),
      codigo: `OEM-Ñ#%/${String(idx).repeat(20)}`.slice(0, 80),
      cat: 'auto',
      subcat: 'MOTOR',
      prices: { genuino: 1200 },
      img: '',
      desc: '',
      active: true,
    }));

    const msg = buildMessageWithinLimit(encodedName, 'Comentario & prueba #1 %', heavyItems, {});
    expect(buildWhatsappUrl(msg).length).toBeLessThanOrEqual(SAFE_WA_URL_LENGTH);
  });

  it('treats zero sale price as Consultar precio when prices are included', () => {
    const zeroItem: Product = {
      id: 'zero-1',
      name: 'Empaque culata',
      codigo: '',
      cat: 'auto',
      subcat: 'MOTOR',
      prices: { alternativo: 0 },
      img: '',
      desc: '',
      active: true,
    };
    const msg = buildMessageWithinLimit('Ana', '', [zeroItem], {});
    expect(msg).toContain('Consultar precio');
    expect(msg).not.toContain('0 Bs.');
  });

  it('omits name cleanly when client name is empty', () => {
    const emptyCartMsg = buildMessageWithinLimit('', '', [], {});
    expect(emptyCartMsg.startsWith('Buen día, necesito información')).toBe(true);
    expect(emptyCartMsg).not.toContain('mi nombre es');

    const withItemMsg = buildMessageWithinLimit('   ', '', [makeProduct(1)], {});
    expect(withItemMsg.startsWith('Buen día, necesito cotización')).toBe(true);
    expect(withItemMsg).not.toContain('mi nombre es');
  });

  it('formats quantities and subtotals when qty > 1 and keeps quantity prefix when prices drop', () => {
    const item = makeProduct(1);
    const msgWithPrice = buildMessageWithinLimit('Miguel', '', [item], { 'legacy-1': 'genuino' }, { 'legacy-1': 2 });
    expect(msgWithPrice).toContain('1. 2× Repuesto de prueba numero 1 (OEM-90311-00001) — Genuino 120 Bs. (240 Bs.)');
    expect(buildWhatsappUrl(msgWithPrice).length).toBeLessThanOrEqual(SAFE_WA_URL_LENGTH);

    const manyItems = Array.from({ length: 20 }, (_, i) => makeProduct(i + 1));
    const quantities = Object.fromEntries(manyItems.map((p) => [p.id, 3]));
    const msgNoPrice = buildMessageWithinLimit('', 'Urgente', manyItems, {}, quantities);
    expect(msgNoPrice).not.toContain('Bs.');
    expect(msgNoPrice).toContain('1. 3× Repuesto de prueba numero 1');
    expect(buildWhatsappUrl(msgNoPrice).length).toBeLessThanOrEqual(SAFE_WA_URL_LENGTH);
  });

  it('reports pricesOmittedForLength when long orders omit prices', () => {
    const shortMeta = buildMessageWithMeta('Luis', '', [makeProduct(1)], {});
    expect(shortMeta.pricesOmittedForLength).toBe(false);

    const manyItems = Array.from({ length: 20 }, (_, i) => makeProduct(i + 1));
    const longMeta = buildMessageWithMeta('Luis', '', manyItems, {});
    expect(longMeta.pricesOmittedForLength).toBe(true);
    expect(buildWhatsappUrl(longMeta.message).length).toBeLessThanOrEqual(SAFE_WA_URL_LENGTH);
  });
});
