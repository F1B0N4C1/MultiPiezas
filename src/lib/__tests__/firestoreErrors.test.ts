import { FirebaseError } from 'firebase/app';
import { describe, expect, it, vi } from 'vitest';
import {
  FirestoreUserError,
  handleFirestoreError,
  mapFirestoreErrorToUserMessage,
  OperationType,
  toUserErrorMessage,
} from '../firestoreErrors';

describe('firestoreErrors', () => {
  it('maps permission-denied to a friendly Spanish message', () => {
    const err = new FirebaseError('permission-denied', 'Missing or insufficient permissions.');
    const msg = mapFirestoreErrorToUserMessage(err, OperationType.LIST);
    expect(msg).toContain('permisos');
    expect(msg).not.toContain('permission-denied');
  });

  it('throws FirestoreUserError without leaking auth metadata or JSON in message', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = new FirebaseError('permission-denied', 'Missing or insufficient permissions.');

    try {
      expect(() => handleFirestoreError(err, OperationType.UPDATE, 'products/legacy-1')).toThrow(
        FirestoreUserError
      );
      try {
        handleFirestoreError(err, OperationType.UPDATE, 'products/legacy-1');
      } catch (caught) {
        const message = (caught as Error).message;
        expect(message.startsWith('{')).toBe(false);
        expect(message).not.toContain('userId');
        expect(message).not.toContain('email');
        expect(message).not.toContain('providerInfo');
        expect(message).not.toContain('products/legacy-1');
      }
      const loggedPayload = JSON.stringify(spy.mock.calls[0]);
      expect(loggedPayload).not.toContain('authInfo');
      expect(loggedPayload).not.toContain('email');
    } finally {
      spy.mockRestore();
    }
  });

  it('toUserErrorMessage returns fallback for generic/raw errors and preserves FirestoreUserError', () => {
    const rawJsonErr = new Error('{"error":"secret","authInfo":{"email":"a@b.com"}}');
    expect(toUserErrorMessage(rawJsonErr, 'Error genérico')).toBe('Error genérico');

    const genericErr = new Error('TypeError: Failed to fetch');
    expect(toUserErrorMessage(genericErr, 'Error amigable')).toBe('Error amigable');

    const userErr = new FirestoreUserError('Mensaje controlado en español');
    expect(toUserErrorMessage(userErr, 'Error amigable')).toBe('Mensaje controlado en español');
  });
});
