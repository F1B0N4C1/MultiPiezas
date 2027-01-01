import { FirebaseError } from 'firebase/app';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export class FirestoreUserError extends Error {
  readonly code: string;
  readonly operationType: OperationType;
  readonly path: string | null;

  constructor(message: string, code: string, operationType: OperationType, path: string | null) {
    super(message);
    this.name = 'FirestoreUserError';
    this.code = code;
    this.operationType = operationType;
    this.path = path;
  }
}

export function extractFirebaseErrorCode(error: unknown): string {
  if (error instanceof FirebaseError) {
    return error.code;
  }
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === 'string' && code.trim()) {
      return code.trim();
    }
  }
  return 'unknown';
}

export function mapFirestoreErrorToUserMessage(
  error: unknown,
  operationType: OperationType
): string {
  const code = extractFirebaseErrorCode(error);
  const normalizedCode = code.replace(/^firestore\//, '');

  switch (normalizedCode) {
    case 'permission-denied':
      return 'No tenés permisos para realizar esta acción. Verificá que iniciaste sesión con la cuenta autorizada.';
    case 'unauthenticated':
      return 'Tu sesión expiró. Volvé a iniciar sesión e intentá nuevamente.';
    case 'unavailable':
      return 'No pudimos conectar con la base de datos. Revisá tu conexión e intentá en unos segundos.';
    case 'deadline-exceeded':
      return 'La operación tardó demasiado en responder. Intentá nuevamente.';
    case 'not-found':
      return 'El repuesto que intentás modificar ya no existe. Actualizá el inventario.';
    case 'already-exists':
      return 'Ya existe un repuesto con ese identificador.';
    case 'resource-exhausted':
      return 'Se alcanzó el límite temporal de solicitudes. Esperá unos minutos e intentá de nuevo.';
    case 'invalid-argument':
    case 'failed-precondition':
      return 'Los datos enviados no cumplen las reglas de validación. Revisá los campos e intentá nuevamente.';
    case 'aborted':
    case 'cancelled':
      return 'La operación fue interrumpida. Intentá nuevamente.';
    default:
      if (operationType === OperationType.LIST || operationType === OperationType.GET) {
        return 'No pudimos cargar los datos del inventario. Intentá actualizar la página.';
      }
      if (operationType === OperationType.DELETE) {
        return 'No pudimos eliminar el repuesto. Intentá nuevamente.';
      }
      return 'No pudimos completar la operación. Intentá nuevamente.';
  }
}

export function toUserErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof FirestoreUserError) {
    return error.message;
  }
  if (error instanceof Error && error.message && !error.message.trim().startsWith('{')) {
    return error.message;
  }
  return fallback;
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const code = extractFirebaseErrorCode(error);
  const userMessage = mapFirestoreErrorToUserMessage(error, operationType);
  // Registro técnico sin metadatos personales (ni UID, ni correo, ni providerInfo).
  console.error('Firestore Error:', { code, operationType, path });
  throw new FirestoreUserError(userMessage, code, operationType, path);
}
