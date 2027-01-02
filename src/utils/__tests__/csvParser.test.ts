import { describe, expect, it } from 'vitest';
import { parseCatalogCsv, parseCsvRows } from '../csvParser';

describe('parseCsvRows', () => {
  it('parses quoted fields with commas, escaped quotes, BOM, and CRLF', () => {
    const csv =
      '\uFEFFid,name,img,desc\r\n' +
      '1,"RETEN ""A""","https://ik.imagekit.io/ajcp/90311-80003.avif?tr=w-400,q-80",80*100\r\n';
    const rows = parseCsvRows(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual(['id', 'name', 'img', 'desc']);
    expect(rows[1]).toEqual([
      '1',
      'RETEN "A"',
      'https://ik.imagekit.io/ajcp/90311-80003.avif?tr=w-400,q-80',
      '80*100',
    ]);
  });

  it('does not start quote mode on inch marks inside unquoted cells', () => {
    const csv = [
      'id,name,cat,subcat,genuino',
      '1,MANGUERA 1/2",AUTO,MOTOR,50',
      '2,FILTRO ACEITE,AUTO,FILTROS,30',
    ].join('\n');

    const summary = parseCatalogCsv(csv);
    expect(summary.valid).toHaveLength(2);
    expect(summary.valid[0].product.name).toBe('MANGUERA 1/2"');
    expect(summary.valid[0].product.prices).toEqual({ genuino: 50 });
    expect(summary.valid[1].product.name).toBe('FILTRO ACEITE');
    expect(summary.valid[1].product.prices).toEqual({ genuino: 30 });
  });
});

describe('parseCatalogCsv', () => {
  it('parses quoted ImageKit URLs, skips empty row, cleans img ".", normalizes cat/spaces, preserves codigo', () => {
    const csv = [
      'id,name,cat,subcat,genuino,japones,alternativo,img,desc,codigo,industria',
      '1,RETEN DE CIGUEÑAL  5A-4A ,AUTO,MOTOR,80,50,35,"https://ik.imagekit.io/ajcp/90311-80003.avif?tr=w-400,q-80",80*100*8.50 TRASERO,90311-80003,G-J-A',
      '2,FAROL SUZUKI VITARA,  Moto , FAROLES ,,,500,.,MODELO 96,  SV-096 ,A',
      '55,,,,,,,,,,',
    ].join('\r\n');

    const summary = parseCatalogCsv(csv);

    expect(summary.valid).toHaveLength(2);
    expect(summary.skipped).toEqual([{ rowNumber: 4, reason: 'Sin nombre de producto' }]);

    const first = summary.valid[0];
    expect(first.docId).toBe('legacy-1');
    expect(first.product.legacyId).toBe(1);
    expect(first.product.name).toBe('RETEN DE CIGUEÑAL 5A-4A');
    expect(first.product.cat).toBe('auto');
    expect(first.product.subcat).toBe('MOTOR');
    expect(first.product.prices).toEqual({ genuino: 80, japones: 50, alternativo: 35 });
    expect(first.product.img).toBe('https://ik.imagekit.io/ajcp/90311-80003.avif?tr=w-400,q-80');
    expect(first.product.codigo).toBe('90311-80003');
    expect(first.product.active).toBe(true);
    expect(first.hasCosts).toBe(false);

    const second = summary.valid[1];
    expect(second.docId).toBe('legacy-2');
    expect(second.product.cat).toBe('moto');
    expect(second.product.subcat).toBe('FAROLES');
    expect(second.product.prices).toEqual({ alternativo: 500 });
    expect(second.product.img).toBe('');
    expect(second.product.codigo).toBe('SV-096');
  });

  it('handles optional cost columns and ignores N.A. placeholders', () => {
    const csv = [
      'id,name,cat,subcat,genuino,japones,alternativo,img,desc,codigo,cost_genuino,cost_japones,cost_alternativo,cost_notes',
      '10,FILTRO DE ACEITE,AUTO,FILTROS,"1.250,50",90,60,,,90915-YZZD2,900,60,N.A.,  Proveedor Japón  ',
      '11,BUJIA IRIDIUM,MOTO,ENCENDIDO,120,,,,,,,,,""',
    ].join('\n');

    const summary = parseCatalogCsv(csv);
    expect(summary.valid).toHaveLength(2);
    expect(summary.skipped).toHaveLength(0);

    expect(summary.valid[0].product.prices).toEqual({
      genuino: 1250.5,
      japones: 90,
      alternativo: 60,
    });
    expect(summary.valid[0].hasCosts).toBe(true);
    expect(summary.valid[0].cost).toEqual({
      costs: { genuino: 900, japones: 60 },
      notes: 'Proveedor Japón',
    });

    expect(summary.valid[1].hasCosts).toBe(false);
    expect(summary.valid[1].cost).toEqual({ costs: {}, notes: '' });
  });

  it('supports accented headers and falls back from empty active to estado', () => {
    const csv = [
      'id,name,cat,subcat,Código,Japonés,cost_japonés,active,estado',
      '20,PASTILLA FRENO,AUTO,FRENOS,PF-20,180,100,,pausado',
    ].join('\n');

    const summary = parseCatalogCsv(csv);
    expect(summary.valid).toHaveLength(1);
    const item = summary.valid[0];
    expect(item.product.codigo).toBe('PF-20');
    expect(item.product.prices).toEqual({ japones: 180 });
    expect(item.cost.costs).toEqual({ japones: 100 });
    expect(item.product.active).toBe(false);
    expect(item.hasExplicitActive).toBe(true);
  });

  it('keeps duplicate IDs without -dup-N suffix, rejects invalid legacyId, and uses deterministic item-* docId', () => {
    const csv = [
      'id,name,cat,subcat,codigo',
      '7,PIEZA VIEJA,AUTO,MOTOR,P-7',
      '7,PIEZA NUEVA,AUTO,MOTOR,P-7',
      '12-A,ID NO ESTRICTO,AUTO,MOTOR,X-1',
      '10000001,ID FUERA RANGO,AUTO,MOTOR,X-2',
      ',SIN ID,AUTO,MOTOR,OEM-99',
    ].join('\n');

    const summary = parseCatalogCsv(csv);
    expect(summary.valid).toHaveLength(5);
    expect(summary.valid[0].docId).toBe('legacy-7');
    expect(summary.valid[1].docId).toBe('legacy-7');
    expect(summary.valid[2].product.legacyId).toBeUndefined();
    expect(summary.valid[2].docId).toMatch(/^item-[0-9a-f]{8}$/);
    expect(summary.valid[3].product.legacyId).toBeUndefined();
    expect(summary.valid[3].docId).toMatch(/^item-[0-9a-f]{8}$/);
    expect(summary.valid[4].docId).toMatch(/^item-[0-9a-f]{8}$/);
    // Deterministic across row order
    const reordered = parseCatalogCsv(['id,name,cat,subcat,codigo', ',SIN ID,AUTO,MOTOR,OEM-99'].join('\n'));
    expect(reordered.valid[0].docId).toBe(summary.valid[4].docId);
  });

  it('skips row with id 55 and empty fields (realistic sheet row 55)', () => {
    const header = 'id,name,cat,subcat,genuino,japones,alternativo,img,desc,codigo,industria';
    const fillers = Array.from({ length: 53 }, (_, idx) => `${idx + 1},Repuesto ${idx + 1},AUTO,MOTOR,50,,,,,,`);
    const row55 = '55,,,,,,,,,,';
    const summary = parseCatalogCsv([header, ...fillers, row55].join('\r\n'));
    expect(summary.valid).toHaveLength(53);
    expect(summary.skipped).toEqual([{ rowNumber: 55, reason: 'Sin nombre de producto' }]);
  });

  it('omits zero public sale prices while keeping zero private costs and tracks explicit active/estado', () => {
    const csv = [
      'id,name,cat,subcat,genuino,japones,alternativo,cost_genuino,estado',
      '12,RETEN TRASERO,AUTO,MOTOR,0,180,0,0,pausado',
      '13,JUNTA TAPA,AUTO,MOTOR,90,0,,50,',
    ].join('\n');

    const summary = parseCatalogCsv(csv);
    expect(summary.valid).toHaveLength(2);

    const first = summary.valid[0];
    expect(first.product.prices).toEqual({ japones: 180 });
    expect(first.cost.costs).toEqual({ genuino: 0 });
    expect(first.product.active).toBe(false);
    expect(first.hasExplicitActive).toBe(true);

    const second = summary.valid[1];
    expect(second.product.prices).toEqual({ genuino: 90 });
    expect(second.product.active).toBe(true);
    expect(second.hasExplicitActive).toBe(false);
  });
});
