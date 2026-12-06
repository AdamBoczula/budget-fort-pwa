import { domainErr, domainOk, toPersistenceError } from './domain-result.types';

describe('domain-result.types', () => {
  it('should wrap successful payload in domainOk', () => {
    const result = domainOk({ id: 'tx-1', amount: -25 });
    expect(result).toEqual({
      ok: true,
      data: { id: 'tx-1', amount: -25 },
    });
  });

  it('should build domainErr without optional metadata', () => {
    const result = domainErr('NOT_FOUND', 'Record does not exist.');
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Record does not exist.',
      },
    });
  });

  it('should build domainErr with field and details when provided', () => {
    const result = domainErr('DUPLICATE_CATEGORY', 'Category already exists.', {
      field: 'name',
      details: { existingCategoryId: 'cat-1' },
    });
    expect(result).toEqual({
      ok: false,
      error: {
        code: 'DUPLICATE_CATEGORY',
        message: 'Category already exists.',
        field: 'name',
        details: { existingCategoryId: 'cat-1' },
      },
    });
  });

  it('should convert Error instance and unknown errors via toPersistenceError', () => {
    expect(toPersistenceError(new Error('IndexedDB write failed'), 'Fallback')).toEqual({
      ok: false,
      error: {
        code: 'PERSISTENCE_ERROR',
        message: 'IndexedDB write failed',
      },
    });

    expect(toPersistenceError(new Error('   '), 'Fallback')).toEqual({
      ok: false,
      error: {
        code: 'PERSISTENCE_ERROR',
        message: 'Fallback',
      },
    });

    expect(toPersistenceError('unknown', 'Fallback')).toEqual({
      ok: false,
      error: {
        code: 'PERSISTENCE_ERROR',
        message: 'Fallback',
      },
    });
  });
});
