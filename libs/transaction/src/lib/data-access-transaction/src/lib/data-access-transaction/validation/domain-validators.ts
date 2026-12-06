import { domainErr, domainOk, type DomainResult } from 'local-db';
import type { Category, TransactionType } from '../model/category.type';
import type { Transaction } from '../model/transaction.type';
import { normalizeTransactionAmount } from './money-normalization';
import { normalizeTransactionDate } from './warsaw-date';

const HEX_COLOR_REGEX = /^#[0-9A-Fa-f]{6}$/;
const MAX_CATEGORY_NAME_LENGTH = 60;

export type CreateTransactionInput = {
  id?: string;
  amount: number;
  categoryId: string;
  type?: TransactionType;
  date?: string | Date;
  accountId?: string;
  comment?: string;
  subcategory?: string;
  recurringRuleId?: string;
  householdId?: string;
  authorId?: string;
  authorName?: string;
};

export type UpdateTransactionInput = CreateTransactionInput & {
  id: string;
};

export type CreateCategoryInput = {
  id?: string;
  name: string;
  transactionType?: TransactionType;
  colorHex?: string;
  icon?: string;
  sortOrder?: number;
  isHidden?: boolean;
};

export type UpdateCategoryInput = {
  id: string;
  name?: string;
  transactionType?: TransactionType;
  colorHex?: string;
  icon?: string;
  sortOrder?: number;
  isHidden?: boolean;
};

function isValidTransactionType(value: unknown): value is TransactionType {
  return value === 'expense' || value === 'income';
}

function resolveDefaultSortOrder(existingCategories: ReadonlyArray<Category>): number {
  let maxOrder = 0;
  for (const cat of existingCategories) {
    if (!cat.isDeleted && Number.isFinite(cat.sortOrder) && cat.sortOrder < 900) {
      if (cat.sortOrder > maxOrder) {
        maxOrder = cat.sortOrder;
      }
    }
  }
  return maxOrder + 10;
}

/**
 * Validates and normalizes transaction creation/update input independently from the UI:
 * - verifies `categoryId` exists in active categories,
 * - normalizes monetary amount & sign according to category `transactionType`,
 * - defaults/normalizes transaction date in canonical `Europe/Warsaw` timezone.
 */
export function validateAndNormalizeTransactionInput(
  input: CreateTransactionInput,
  categories: ReadonlyArray<Category>,
  now: Date = new Date(),
): DomainResult<Transaction> {
  const categoryId = typeof input.categoryId === 'string' ? input.categoryId.trim() : '';
  if (!categoryId) {
    return domainErr('VALIDATION_ERROR', 'Category ID is required.', { field: 'categoryId' });
  }

  const category = categories.find((c) => !c.isDeleted && c.id === categoryId);
  if (!category) {
    return domainErr('CATEGORY_NOT_FOUND', `Category "${categoryId}" does not exist.`, {
      field: 'categoryId',
      details: { categoryId },
    });
  }

  const categoryType: TransactionType = category.transactionType ?? 'expense';
  if (input.type !== undefined) {
    if (!isValidTransactionType(input.type)) {
      return domainErr('VALIDATION_ERROR', 'Transaction type must be "expense" or "income".', {
        field: 'type',
      });
    }
    if (input.type !== categoryType) {
      return domainErr(
        'VALIDATION_ERROR',
        `Transaction type "${input.type}" does not match category "${category.name}" (${categoryType}).`,
        { field: 'type', details: { expectedType: categoryType, providedType: input.type } },
      );
    }
  }

  const normalizedAmount = normalizeTransactionAmount(input.amount, categoryType);
  if (normalizedAmount === null) {
    return domainErr('VALIDATION_ERROR', 'Amount must be a finite non-zero number.', {
      field: 'amount',
    });
  }

  const normalizedDate = normalizeTransactionDate(input.date, now);
  if (normalizedDate === null) {
    return domainErr(
      'VALIDATION_ERROR',
      'Transaction date must be a valid ISO or YYYY-MM-DD date.',
      {
        field: 'date',
      },
    );
  }

  const trimmedComment = input.comment?.trim();
  const trimmedSubcategory = input.subcategory?.trim();
  const id = input.id?.trim() || crypto.randomUUID();
  const accountId = input.accountId?.trim() || 'default';

  const transaction: Transaction = {
    id,
    amount: normalizedAmount,
    date: normalizedDate,
    categoryId: category.id,
    accountId,
    updatedAt: now.toISOString(),
    ...(trimmedComment ? { comment: trimmedComment } : {}),
    ...(trimmedSubcategory ? { subcategory: trimmedSubcategory } : {}),
    ...(input.recurringRuleId ? { recurringRuleId: input.recurringRuleId } : {}),
    ...(input.householdId ? { householdId: input.householdId } : {}),
    ...(input.authorId ? { authorId: input.authorId } : {}),
    ...(input.authorName ? { authorName: input.authorName } : {}),
  };

  return domainOk(transaction);
}

/**
 * Validates and normalizes category creation input independently from the UI.
 */
export function validateAndNormalizeCategoryInput(
  input: CreateCategoryInput,
  existingCategories: ReadonlyArray<Category>,
  now: Date = new Date(),
): DomainResult<Category> {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  if (name.length === 0 || name.length > MAX_CATEGORY_NAME_LENGTH) {
    return domainErr(
      'VALIDATION_ERROR',
      `Category name must be between 1 and ${MAX_CATEGORY_NAME_LENGTH} characters.`,
      { field: 'name' },
    );
  }

  const transactionType = input.transactionType ?? 'expense';
  if (!isValidTransactionType(transactionType)) {
    return domainErr('VALIDATION_ERROR', 'Transaction type must be "expense" or "income".', {
      field: 'transactionType',
    });
  }

  const duplicate = existingCategories.find(
    (c) => !c.isDeleted && c.name.trim().toLowerCase() === name.toLowerCase(),
  );
  if (duplicate) {
    return domainErr('DUPLICATE_CATEGORY', `Category "${name}" already exists.`, {
      field: 'name',
      details: { existingCategoryId: duplicate.id },
    });
  }

  const defaultColor = transactionType === 'income' ? '#10B981' : '#16A34A';
  const colorHex = input.colorHex !== undefined ? input.colorHex.trim() : defaultColor;
  if (!HEX_COLOR_REGEX.test(colorHex)) {
    return domainErr('VALIDATION_ERROR', 'Color must be a valid 6-digit hex code (e.g. #16A34A).', {
      field: 'colorHex',
    });
  }

  const defaultIcon = transactionType === 'income' ? 'savings' : 'category';
  const icon = input.icon !== undefined ? input.icon.trim() : defaultIcon;
  if (!icon) {
    return domainErr('VALIDATION_ERROR', 'Category icon must not be empty.', { field: 'icon' });
  }

  const sortOrder =
    input.sortOrder !== undefined ? input.sortOrder : resolveDefaultSortOrder(existingCategories);
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    return domainErr('VALIDATION_ERROR', 'Sort order must be a non-negative integer.', {
      field: 'sortOrder',
    });
  }

  const nowIso = now.toISOString();
  const category: Category = {
    id: input.id?.trim() || crypto.randomUUID(),
    name,
    colorHex,
    icon,
    sortOrder,
    isHidden: input.isHidden ?? false,
    transactionType,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return domainOk(category);
}

/**
 * Validates and normalizes category update input independently from the UI.
 */
export function validateAndNormalizeCategoryUpdate(
  input: UpdateCategoryInput,
  existingCategories: ReadonlyArray<Category>,
  now: Date = new Date(),
): DomainResult<Category> {
  const id = typeof input.id === 'string' ? input.id.trim() : '';
  if (!id) {
    return domainErr('VALIDATION_ERROR', 'Category ID is required.', { field: 'id' });
  }

  const existing = existingCategories.find((c) => !c.isDeleted && c.id === id);
  if (!existing) {
    return domainErr('CATEGORY_NOT_FOUND', `Category "${id}" does not exist.`, {
      field: 'id',
      details: { categoryId: id },
    });
  }

  const name = input.name !== undefined ? input.name.trim() : existing.name.trim();
  if (name.length === 0 || name.length > MAX_CATEGORY_NAME_LENGTH) {
    return domainErr(
      'VALIDATION_ERROR',
      `Category name must be between 1 and ${MAX_CATEGORY_NAME_LENGTH} characters.`,
      { field: 'name' },
    );
  }

  const transactionType = input.transactionType ?? existing.transactionType ?? 'expense';
  if (!isValidTransactionType(transactionType)) {
    return domainErr('VALIDATION_ERROR', 'Transaction type must be "expense" or "income".', {
      field: 'transactionType',
    });
  }

  const duplicate = existingCategories.find(
    (c) =>
      !c.isDeleted && c.id !== existing.id && c.name.trim().toLowerCase() === name.toLowerCase(),
  );
  if (duplicate) {
    return domainErr('DUPLICATE_CATEGORY', `Category "${name}" already exists.`, {
      field: 'name',
      details: { existingCategoryId: duplicate.id },
    });
  }

  const colorHex = input.colorHex !== undefined ? input.colorHex.trim() : existing.colorHex;
  if (!HEX_COLOR_REGEX.test(colorHex)) {
    return domainErr('VALIDATION_ERROR', 'Color must be a valid 6-digit hex code (e.g. #16A34A).', {
      field: 'colorHex',
    });
  }

  const icon = input.icon !== undefined ? input.icon.trim() : existing.icon;
  if (!icon) {
    return domainErr('VALIDATION_ERROR', 'Category icon must not be empty.', { field: 'icon' });
  }

  const sortOrder = input.sortOrder !== undefined ? input.sortOrder : existing.sortOrder;
  if (!Number.isInteger(sortOrder) || sortOrder < 0) {
    return domainErr('VALIDATION_ERROR', 'Sort order must be a non-negative integer.', {
      field: 'sortOrder',
    });
  }

  const updated: Category = {
    ...existing,
    name,
    colorHex,
    icon,
    sortOrder,
    isHidden: input.isHidden !== undefined ? input.isHidden : existing.isHidden,
    transactionType,
    createdAt: existing.createdAt,
    updatedAt: now.toISOString(),
  };

  return domainOk(updated);
}
