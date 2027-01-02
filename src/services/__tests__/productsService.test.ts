import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CATALOG_CACHE_KEY } from '../../config/constants';
import { FirestoreUserError } from '../../lib/firestoreErrors';
import type { ParsedImportRow } from '../../types/product';

interface RecordedOp {
  type: 'set' | 'update' | 'delete';
  col: string;
  id: string;
  data?: Record<string, unknown>;
}

const state = vi.hoisted(() => ({
  existingProducts: [] as Array<{ id: string; data: () => Record<string, unknown> }>,
  existingCosts: [] as Array<{ id: string; data: () => Record<string, unknown> }>,
  committedBatches: [] as RecordedOp[][],
  failOnCommitIndex: null as number | null,
}));

vi.mock('../../lib/firebase', () => ({
  db: { __mock: true },
  isFirebaseConfigured: true,
}));

vi.mock('firebase/firestore', () => ({
  collection: (_db: unknown, name: string) => ({ col: name }),
  doc: (_db: unknown, name: string, id: string) => ({ col: name, id }),
  query: (...args: unknown[]) => args,
  where: (...args: unknown[]) => args,
  serverTimestamp: () => '__SERVER_TS__',
  updateDoc: vi.fn(async () => {}),
  getDocs: vi.fn(async (target: { col: string }) => ({
    docs: target.col === 'products' ? state.existingProducts : state.existingCosts,
  })),
  writeBatch: () => {
    const ops: RecordedOp[] = [];
    return {
      set: (ref: { col: string; id: string }, data: Record<string, unknown>) => {
        ops.push({ type: 'set', col: ref.col, id: ref.id, data });
      },
      update: (ref: { col: string; id: string }, data: Record<string, unknown>) => {
        ops.push({ type: 'update', col: ref.col, id: ref.id, data });
      },
      delete: (ref: { col: string; id: string }) => {
        ops.push({ type: 'delete', col: ref.col, id: ref.id });
      },
      commit: async () => {
        const idx = state.committedBatches.length;
        if (state.failOnCommitIndex === idx) {
          throw new Error('simulated network failure');
        }
        state.committedBatches.push(ops);
      },
    };
  },
}));

import { batchImportProducts } from '../productsService';

function makeRow(
  docId: string,
  overrides: Partial<ParsedImportRow> = {}
): ParsedImportRow {
  return {
    rowNumber: 2,
    docId,
    product: {
      name: `Repuesto ${docId}`,
      codigo: 'OEM-1',
      cat: 'auto',
      subcat: 'MOTOR',
      prices: { genuino: 100 },
      img: '',
      desc: '',
      active: true,
    },
    cost: {
      costs: {},
      notes: '',
    },
    hasCosts: false,
    hasExplicitActive: false,
    ...overrides,
  };
}

describe('batchImportProducts', () => {
  const removedKeys: string[] = [];

  beforeEach(() => {
    state.existingProducts = [];
    state.existingCosts = [];
    state.committedBatches = [];
    state.failOnCommitIndex = null;
    removedKeys.length = 0;

    vi.stubGlobal('localStorage', {
      removeItem: (key: string) => {
        removedKeys.push(key);
      },
      getItem: () => null,
      setItem: () => {},
    });
  });

  it('preserves active: false when hasExplicitActive is false, merges partial costs, and preserves notes', async () => {
    state.existingProducts = [
      { id: 'legacy-1', data: () => ({ active: false }) },
      { id: 'legacy-2', data: () => ({ active: false }) },
    ];
    state.existingCosts = [
      {
        id: 'legacy-1',
        data: () => ({
          costs: { genuino: 60, japones: 40 },
          notes: 'Proveedor original',
        }),
      },
    ];

    const rows: ParsedImportRow[] = [
      makeRow('legacy-1', {
        product: {
          name: 'Retén actualizado',
          codigo: 'R-1',
          cat: 'auto',
          subcat: 'MOTOR',
          prices: { genuino: 120 },
          img: '',
          desc: '',
          active: true, // should be ignored because hasExplicitActive is false
        },
        cost: {
          costs: { alternativo: 25 },
          notes: '',
        },
        hasCosts: true,
        hasExplicitActive: false,
      }),
      makeRow('legacy-2', {
        product: {
          name: 'Bujía reactivada',
          codigo: 'B-2',
          cat: 'moto',
          subcat: 'MOTOR',
          prices: { genuino: 50 },
          img: '',
          desc: '',
          active: true,
        },
        hasExplicitActive: true,
      }),
    ];

    const count = await batchImportProducts(rows);
    expect(count).toBe(2);
    expect(state.committedBatches).toHaveLength(1);
    const ops = state.committedBatches[0];

    const p1 = ops.find((op) => op.col === 'products' && op.id === 'legacy-1');
    expect(p1?.type).toBe('update');
    expect(p1?.data?.active).toBe(false);

    const p2 = ops.find((op) => op.col === 'products' && op.id === 'legacy-2');
    expect(p2?.type).toBe('update');
    expect(p2?.data?.active).toBe(true);

    const c1 = ops.find((op) => op.col === 'productCosts' && op.id === 'legacy-1');
    expect(c1?.type).toBe('update');
    expect(c1?.data?.costs).toEqual({ genuino: 60, japones: 40, alternativo: 25 });
    expect(c1?.data?.notes).toBe('Proveedor original');

    expect(removedKeys).toContain(CATALOG_CACHE_KEY);
  });

  it('deduplicates by docId keeping the last occurrence and chunks writes to <= 15 items per batch', async () => {
    const rows: ParsedImportRow[] = Array.from({ length: 32 }, (_, idx) =>
      makeRow(`legacy-${idx + 1}`)
    );
    // Add duplicate of legacy-1 at the end with updated name
    rows.push(
      makeRow('legacy-1', {
        product: {
          name: 'Versión final',
          codigo: 'OEM-1',
          cat: 'auto',
          subcat: 'MOTOR',
          prices: { genuino: 250 },
          img: '',
          desc: '',
          active: true,
        },
      })
    );

    const count = await batchImportProducts(rows);
    expect(count).toBe(32);
    expect(state.committedBatches.map((b) => b.length)).toEqual([15, 15, 2]);
    const firstOp = state.committedBatches[0].find((op) => op.id === 'legacy-1');
    expect(firstOp?.data?.name).toBe('Versión final');
  });

  it('reports exact partial progress, invalidates cache, and masks error details when a later batch fails', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    state.failOnCommitIndex = 1;
    const progress: number[] = [];

    const rows = Array.from({ length: 20 }, (_, idx) => makeRow(`legacy-${idx + 1}`));
    try {
      await expect(batchImportProducts(rows, (n) => progress.push(n))).rejects.toThrow(
        FirestoreUserError
      );
      state.committedBatches = [];
      try {
        await batchImportProducts(rows);
      } catch (err) {
        const msg = (err as Error).message;
        expect(msg).toContain('Se guardaron 15 de 20 repuestos');
        expect(msg).not.toContain('authInfo');
        expect(msg.startsWith('{')).toBe(false);
      }
      expect(progress).toEqual([15]);
      expect(removedKeys).toContain(CATALOG_CACHE_KEY);
    } finally {
      spy.mockRestore();
    }
  });
});
