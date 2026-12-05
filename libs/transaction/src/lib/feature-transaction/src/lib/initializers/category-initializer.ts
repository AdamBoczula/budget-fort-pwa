// spec: docs/specs/budget/planowanie-budzetu.md
// spec: docs/specs/transaction/recurring-transactions.md
import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import {
  CategoryService,
  MOCK_PL_CATEGORIES,
  RecurringTransactionGeneratorService,
} from '@data-access-transaction';

/**
 * Seeds default categories in IndexedDB on startup if empty,
 * and generates pending recurring transactions.
 * A persistence failure must not prevent the application from starting.
 */
export function initializeCategoriesFactory(
  categoryService: CategoryService,
  recurringGenerator?: RecurringTransactionGeneratorService,
): () => Promise<void> {
  return async () => {
    try {
      await categoryService.seedCategoriesIfEmpty(MOCK_PL_CATEGORIES);
      if (recurringGenerator) {
        await recurringGenerator.generatePendingTransactions();
      }
    } catch (error) {
      console.warn('Failed to seed categories or generate recurring transactions:', error);
    }
  };
}

export const categoryInitializerResolver: ResolveFn<void> = () =>
  initializeCategoriesFactory(
    inject(CategoryService),
    inject(RecurringTransactionGeneratorService),
  )();
