// spec: docs/specs/settings/data-export-import.md

import { describe, expect, it } from 'vitest';
import { BackupRestoreValidator } from './backup-restore.validator';

describe('BackupRestoreValidator', () => {
  // covers: docs/specs/settings/data-export-import.md#AC-5
  it('should reject non-object payloads with INVALID_FILE', () => {
    const res = BackupRestoreValidator.validate(null);
    expect(res.isValid).toBe(false);
    expect(res.errorType).toBe('INVALID_FILE');
    expect(res.message).toBe('Twój plik jest nieprawidłowy');
  });

  // covers: docs/specs/settings/data-export-import.md#AC-5
  it('should reject payload with missing schemaVersion or unsupported version', () => {
    const res = BackupRestoreValidator.validate({
      schemaVersion: 2,
      data: {},
    });
    expect(res.isValid).toBe(false);
    expect(res.errorType).toBe('INVALID_FILE');
    expect(res.message).toBe('Twój plik jest nieprawidłowy');
  });

  // covers: docs/specs/settings/data-export-import.md#AC-5
  it('should reject payload when data section is missing or not an object', () => {
    const res = BackupRestoreValidator.validate({
      schemaVersion: 1,
      data: 'invalid',
    });
    expect(res.isValid).toBe(false);
    expect(res.errorType).toBe('INVALID_FILE');
  });

  // covers: docs/specs/settings/data-export-import.md#AC-6
  it('should reject malformed transaction records with INVALID_DATA', () => {
    const res = BackupRestoreValidator.validate({
      schemaVersion: 1,
      data: {
        transactions: [{ id: '1', amount: 'not-a-number', date: '2026-01-01', categoryId: 'c1' }],
      },
    });
    expect(res.isValid).toBe(false);
    expect(res.errorType).toBe('INVALID_DATA');
    expect(res.message).toBe('Błędne dane w pliku');
    expect(res.details).toContain('kwota');
  });

  // covers: docs/specs/settings/data-export-import.md#AC-6
  it('should reject category without name', () => {
    const res = BackupRestoreValidator.validate({
      schemaVersion: 1,
      data: {
        categories: [{ id: 'c1', name: '' }],
      },
    });
    expect(res.isValid).toBe(false);
    expect(res.errorType).toBe('INVALID_DATA');
    expect(res.details).toContain('nazwa');
  });

  // covers: docs/specs/settings/data-export-import.md#AC-6
  it('should accept valid envelope and data', () => {
    const res = BackupRestoreValidator.validate({
      schemaVersion: 1,
      data: {
        transactions: [{ id: 't1', amount: 15.5, date: '2026-03-01', categoryId: 'c1' }],
        categories: [{ id: 'c1', name: 'Jedzenie' }],
        subcategories: [],
        budgets: [],
        categoryBudgets: [],
        settings: { currency: 'EUR', theme: 'dark' },
      },
    });
    expect(res.isValid).toBe(true);
    expect(res.data?.data.transactions.length).toBe(1);
    expect(res.data?.data.settings.currency).toBe('EUR');
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-7
  it('should accept budgets and categoryBudgets with optional valid YYYY-MM month', () => {
    const res = BackupRestoreValidator.validate({
      schemaVersion: 1,
      data: {
        budgets: [
          { id: '2027-01', month: '2027-01', amount: 3000, updatedAt: '2026-12-01T00:00:00Z' },
        ],
        categoryBudgets: [
          {
            id: '2027-01_food',
            month: '2027-01',
            categoryId: 'food',
            amount: 1500,
            updatedAt: '2026-12-01T00:00:00Z',
          },
        ],
      },
    });
    expect(res.isValid).toBe(true);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-7
  it('should reject budgets or categoryBudgets with invalid month format', () => {
    const resBudget = BackupRestoreValidator.validate({
      schemaVersion: 1,
      data: {
        budgets: [{ id: 'bad', month: '2027-13', amount: 1000, updatedAt: '2026-12-01T00:00:00Z' }],
      },
    });
    expect(resBudget.isValid).toBe(false);
    expect(resBudget.errorType).toBe('INVALID_DATA');

    const resCatBudget = BackupRestoreValidator.validate({
      schemaVersion: 1,
      data: {
        categoryBudgets: [
          {
            id: 'bad',
            month: '',
            categoryId: 'food',
            amount: 500,
            updatedAt: '2026-12-01T00:00:00Z',
          },
        ],
      },
    });
    expect(resCatBudget.isValid).toBe(false);
    expect(resCatBudget.errorType).toBe('INVALID_DATA');
  });
});
