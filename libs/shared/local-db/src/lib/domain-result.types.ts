export type DomainErrorCode =
  | 'VALIDATION_ERROR'
  | 'CATEGORY_NOT_FOUND'
  | 'DUPLICATE_CATEGORY'
  | 'NOT_FOUND'
  | 'PERSISTENCE_ERROR';

export type DomainError = {
  code: DomainErrorCode;
  message: string;
  field?: string;
  details?: Record<string, unknown>;
};

export type DomainResult<T> =
  | {
      ok: true;
      data: T;
    }
  | {
      ok: false;
      error: DomainError;
    };

export function domainOk<T>(data: T): DomainResult<T> {
  return { ok: true, data };
}

export function domainErr<T = never>(
  code: DomainErrorCode,
  message: string,
  options?: { field?: string; details?: Record<string, unknown> },
): DomainResult<T> {
  return {
    ok: false,
    error: {
      code,
      message,
      ...(options?.field !== undefined ? { field: options.field } : {}),
      ...(options?.details !== undefined ? { details: options.details } : {}),
    },
  };
}

export function toPersistenceError<T = never>(
  error: unknown,
  fallbackMessage: string,
): DomainResult<T> {
  const message = error instanceof Error && error.message.trim() ? error.message : fallbackMessage;
  return domainErr('PERSISTENCE_ERROR', message);
}
