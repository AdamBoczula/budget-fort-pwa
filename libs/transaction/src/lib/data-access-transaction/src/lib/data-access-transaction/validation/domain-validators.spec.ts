import { Category } from '../model/category.type';
import {
  validateAndNormalizeCategoryInput,
  validateAndNormalizeCategoryUpdate,
  validateAndNormalizeTransactionInput,
} from './domain-validators';

const CATEGORIES: Category[] = [
  {
    id: 'food',
    name: 'Jedzenie',
    colorHex: '#16A34A',
    icon: 'restaurant',
    sortOrder: 10,
    isHidden: false,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    transactionType: 'expense',
  },
  {
    id: 'salary',
    name: 'Zarobek',
    colorHex: '#10B981',
    icon: 'savings',
    sortOrder: 20,
    isHidden: false,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
    transactionType: 'income',
  },
  {
    id: 'deleted-cat',
    name: 'Usunieta',
    colorHex: '#6B7280',
    icon: 'block',
    sortOrder: 30,
    isHidden: false,
    isDeleted: true,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  },
  {
    id: 'other',
    name: 'Inne',
    colorHex: '#6B7280',
    icon: 'category',
    sortOrder: 999,
    isHidden: false,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  },
];

describe('domain-validators', () => {
  const now = new Date('2026-12-05T23:30:00.000Z'); // 2026-12-06 in Europe/Warsaw

  describe('validateAndNormalizeTransactionInput', () => {
    it('should normalize expense sign, half-up rounding, trimmed comment, and Warsaw default date', () => {
      const result = validateAndNormalizeTransactionInput(
        {
          id: 'tx-1',
          amount: 42.345,
          categoryId: 'food',
          comment: '  Lunch  ',
          subcategory: '  Bistro ',
        },
        CATEGORIES,
        now,
      );

      expect(result).toEqual({
        ok: true,
        data: {
          id: 'tx-1',
          amount: -42.35,
          date: '2026-12-06T12:00:00.000Z',
          categoryId: 'food',
          accountId: 'default',
          comment: 'Lunch',
          subcategory: 'Bistro',
          updatedAt: now.toISOString(),
        },
      });
    });

    it('should normalize income transaction as positive even if negative number was passed', () => {
      const result = validateAndNormalizeTransactionInput(
        {
          amount: -2500.4,
          categoryId: 'salary',
          date: '2026-12-01',
        },
        CATEGORIES,
        now,
      );

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.amount).toBe(2500.4);
        expect(result.data.date).toBe('2026-12-01T12:00:00.000Z');
        expect(result.data.id).toBeTruthy();
      }
    });

    it('should reject missing or deleted categoryId with CATEGORY_NOT_FOUND', () => {
      const missing = validateAndNormalizeTransactionInput(
        { amount: 25, categoryId: 'unknown' },
        CATEGORIES,
        now,
      );
      expect(missing).toEqual({
        ok: false,
        error: expect.objectContaining({
          code: 'CATEGORY_NOT_FOUND',
          field: 'categoryId',
        }),
      });

      const deleted = validateAndNormalizeTransactionInput(
        { amount: 25, categoryId: 'deleted-cat' },
        CATEGORIES,
        now,
      );
      expect(deleted.ok).toBe(false);
      if (!deleted.ok) {
        expect(deleted.error.code).toBe('CATEGORY_NOT_FOUND');
      }
    });

    it('should reject mismatched transaction type with category type', () => {
      const result = validateAndNormalizeTransactionInput(
        { amount: 50, categoryId: 'food', type: 'income' },
        CATEGORIES,
        now,
      );

      expect(result).toEqual({
        ok: false,
        error: expect.objectContaining({
          code: 'VALIDATION_ERROR',
          field: 'type',
        }),
      });
    });

    it('should reject invalid amount and invalid date', () => {
      const badAmount = validateAndNormalizeTransactionInput(
        { amount: 0, categoryId: 'food' },
        CATEGORIES,
        now,
      );
      expect(badAmount.ok).toBe(false);
      if (!badAmount.ok) {
        expect(badAmount.error.code).toBe('VALIDATION_ERROR');
        expect(badAmount.error.field).toBe('amount');
      }

      const badDate = validateAndNormalizeTransactionInput(
        { amount: 20, categoryId: 'food', date: '2026-02-31' },
        CATEGORIES,
        now,
      );
      expect(badDate.ok).toBe(false);
      if (!badDate.ok) {
        expect(badDate.error.code).toBe('VALIDATION_ERROR');
        expect(badDate.error.field).toBe('date');
      }
    });
  });

  describe('validateAndNormalizeCategoryInput', () => {
    it('should create normalized category with sensible defaults and computed sortOrder', () => {
      const result = validateAndNormalizeCategoryInput({ name: '  Kawa  ' }, CATEGORIES, now);

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.name).toBe('Kawa');
        expect(result.data.transactionType).toBe('expense');
        expect(result.data.colorHex).toBe('#16A34A');
        expect(result.data.icon).toBe('category');
        expect(result.data.sortOrder).toBe(30); // ignores 999 >= 900 and deleted 30
        expect(result.data.isHidden).toBe(false);
      }
    });

    it('should reject case-insensitive duplicate category name', () => {
      const result = validateAndNormalizeCategoryInput({ name: '  jedzenie ' }, CATEGORIES, now);

      expect(result).toEqual({
        ok: false,
        error: {
          code: 'DUPLICATE_CATEGORY',
          message: 'Category "jedzenie" already exists.',
          field: 'name',
          details: { existingCategoryId: 'food' },
        },
      });
    });

    it('should allow reusing the name of a soft-deleted category', () => {
      const result = validateAndNormalizeCategoryInput({ name: 'Usunieta' }, CATEGORIES, now);

      expect(result.ok).toBe(true);
    });

    it('should reject blank name and invalid colorHex', () => {
      const blank = validateAndNormalizeCategoryInput({ name: '   ' }, CATEGORIES, now);
      expect(blank.ok).toBe(false);
      if (!blank.ok) {
        expect(blank.error.field).toBe('name');
      }

      const badColor = validateAndNormalizeCategoryInput(
        { name: 'Sport', colorHex: 'red' },
        CATEGORIES,
        now,
      );
      expect(badColor.ok).toBe(false);
      if (!badColor.ok) {
        expect(badColor.error.field).toBe('colorHex');
      }
    });
  });

  describe('validateAndNormalizeCategoryUpdate', () => {
    it('should update fields while preserving createdAt and allowing same name on self', () => {
      const result = validateAndNormalizeCategoryUpdate(
        { id: 'food', name: 'Jedzenie', sortOrder: 15 },
        CATEGORIES,
        now,
      );

      expect(result.ok).toBe(true);
      if (result.ok) {
        expect(result.data.createdAt).toBe('2026-08-01T00:00:00.000Z');
        expect(result.data.updatedAt).toBe(now.toISOString());
        expect(result.data.sortOrder).toBe(15);
      }
    });

    it('should reject missing category or duplicate name belonging to another category', () => {
      const missing = validateAndNormalizeCategoryUpdate(
        { id: 'missing', name: 'Test' },
        CATEGORIES,
        now,
      );
      expect(missing.ok).toBe(false);
      if (!missing.ok) {
        expect(missing.error.code).toBe('CATEGORY_NOT_FOUND');
      }

      const dup = validateAndNormalizeCategoryUpdate(
        { id: 'food', name: 'zarobek' },
        CATEGORIES,
        now,
      );
      expect(dup.ok).toBe(false);
      if (!dup.ok) {
        expect(dup.error.code).toBe('DUPLICATE_CATEGORY');
      }
    });
  });
});
