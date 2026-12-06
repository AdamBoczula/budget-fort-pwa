// spec: docs/specs/sync/01-firestore-sync.md
// spec: docs/specs/budget/future-month-budget-planning.md

import { inject, Service } from '@angular/core';
import { SyncQueueService } from '@data-access-sync';
import { isValidMonthKey, normalizeNonNegativeBudgetAmount } from '@data-access-transaction';
import {
  BUDGET_DB_TOKEN,
  CATEGORY_BUDGET_DB_TOKEN,
  domainErr,
  domainOk,
  LocalDbService,
  toPersistenceError,
  type DomainResult,
  type Table,
} from 'local-db';
import type { Budget } from '../model/budget.type';
import type { CategoryBudget } from '../model/category-budget.type';
import { getCurrentMonthKey, makeCategoryBudgetId } from '../utils/budget-month-utils';

@Service()
export class CategoryBudgetService {
  private readonly localDbService = inject(LocalDbService);
  private readonly syncQueue = inject(SyncQueueService, { optional: true });

  private get categoryBudgetTable(): Table<CategoryBudget, number | string> {
    return this.localDbService.getTable<CategoryBudget, number | string>(CATEGORY_BUDGET_DB_TOKEN);
  }

  private async safeGetBudgetRows(): Promise<Budget[]> {
    try {
      const table = this.localDbService.getTable<Budget, number | string>(BUDGET_DB_TOKEN);
      if (table && typeof table.toArray === 'function') {
        return await table.toArray();
      }
      return [];
    } catch {
      return [];
    }
  }

  public async getAll(): Promise<CategoryBudget[]> {
    const all = await this.categoryBudgetTable.toArray();
    return all.filter((cb) => !cb.isDeleted);
  }

  public async getByMonth(month: string): Promise<CategoryBudget[]> {
    const active = await this.getAll();
    const monthly = active.filter((cb) => cb.month === month);
    if (monthly.length > 0) {
      return monthly;
    }

    const budgetRows = await this.safeGetBudgetRows();
    const explicitBudget = budgetRows.find(
      (b) => (b.id === month || b.month === month) && !b.isDeleted,
    );
    if (explicitBudget) {
      return [];
    }

    if (month > getCurrentMonthKey()) {
      return [];
    }

    const hasEarlierMonthlyCategoryBudget = active.some((cb) => !!cb.month && cb.month < month);
    const hasEarlierMonthlyBudget = budgetRows.some(
      (b) => !!b.month && !b.isDeleted && b.month < month,
    );
    if (hasEarlierMonthlyCategoryBudget || hasEarlierMonthlyBudget) {
      return [];
    }

    return active.filter((cb) => !cb.month);
  }

  public async save(
    categoryId: string,
    categoryName: string,
    amount: number,
    month?: string,
  ): Promise<DomainResult<CategoryBudget>> {
    const trimmedCategoryId = typeof categoryId === 'string' ? categoryId.trim() : '';
    if (!trimmedCategoryId) {
      return domainErr('VALIDATION_ERROR', 'Category ID is required.', { field: 'categoryId' });
    }

    const normalizedAmount = normalizeNonNegativeBudgetAmount(amount);
    if (normalizedAmount === null) {
      return domainErr(
        'VALIDATION_ERROR',
        'Category budget amount must be a finite non-negative number.',
        { field: 'amount' },
      );
    }

    if (month !== undefined && !isValidMonthKey(month)) {
      return domainErr('VALIDATION_ERROR', 'Month key must be in YYYY-MM format.', {
        field: 'month',
      });
    }

    const trimmedName = categoryName.trim();

    try {
      if (month !== undefined) {
        const id = makeCategoryBudgetId(month, trimmedCategoryId);
        const record: CategoryBudget = {
          id,
          month,
          categoryId: trimmedCategoryId,
          categoryName: trimmedName,
          amount: normalizedAmount,
          updatedAt: new Date().toISOString(),
          isDeleted: false,
        };
        await this.categoryBudgetTable.put(record);
        await this.syncQueue?.enqueue(
          'categoryBudget',
          id,
          'upsert',
          record as unknown as Record<string, unknown>,
        );
        return domainOk(record);
      }

      const active = await this.getAll();
      const existing = active.find((cb) => cb.categoryId === trimmedCategoryId && !cb.month);

      const saved = existing
        ? await this.updateExistingCategoryBudget(existing, trimmedName, normalizedAmount)
        : await this.createNewCategoryBudget(trimmedCategoryId, trimmedName, normalizedAmount);
      return domainOk(saved);
    } catch (error) {
      return toPersistenceError(error, 'Failed to save category budget.');
    }
  }

  private async updateExistingCategoryBudget(
    existing: CategoryBudget,
    categoryName: string,
    amount: number,
  ): Promise<CategoryBudget> {
    const record: CategoryBudget = {
      ...existing,
      categoryName,
      amount,
      updatedAt: new Date().toISOString(),
      isDeleted: false,
    };
    await this.categoryBudgetTable.put(record);
    await this.syncQueue?.enqueue(
      'categoryBudget',
      String(record.id),
      'upsert',
      record as unknown as Record<string, unknown>,
    );
    return record;
  }

  private async createNewCategoryBudget(
    categoryId: string,
    categoryName: string,
    amount: number,
  ): Promise<CategoryBudget> {
    const id =
      typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `cb_${Date.now()}_${categoryId}`;
    const record: CategoryBudget = {
      id,
      categoryId,
      categoryName,
      amount,
      updatedAt: new Date().toISOString(),
      isDeleted: false,
    };
    await this.categoryBudgetTable.put(record);
    await this.syncQueue?.enqueue(
      'categoryBudget',
      String(id),
      'upsert',
      record as unknown as Record<string, unknown>,
    );
    return record;
  }

  public async delete(id: number | string): Promise<DomainResult<{ id: number | string }>> {
    try {
      await this.categoryBudgetTable.delete(id);
      await this.syncQueue?.enqueue('categoryBudget', String(id), 'delete', null);
      return domainOk({ id });
    } catch (error) {
      return toPersistenceError(error, 'Failed to delete category budget.');
    }
  }

  public async deleteByCategoryId(
    categoryId: string,
    month?: string,
  ): Promise<DomainResult<{ id: number | string } | null>> {
    const trimmedCategoryId = typeof categoryId === 'string' ? categoryId.trim() : '';
    if (!trimmedCategoryId) {
      return domainErr('VALIDATION_ERROR', 'Category ID is required.', { field: 'categoryId' });
    }

    if (month !== undefined && !isValidMonthKey(month)) {
      return domainErr('VALIDATION_ERROR', 'Month key must be in YYYY-MM format.', {
        field: 'month',
      });
    }

    try {
      if (month !== undefined) {
        const targetId = makeCategoryBudgetId(month, trimmedCategoryId);
        const existingById =
          typeof this.categoryBudgetTable.get === 'function'
            ? await this.categoryBudgetTable.get(targetId)
            : undefined;
        const existing =
          existingById ??
          (await this.getAll()).find(
            (cb) => cb.categoryId === trimmedCategoryId && cb.month === month,
          );

        if (existing?.id !== undefined) {
          await this.categoryBudgetTable.delete(existing.id);
          await this.syncQueue?.enqueue('categoryBudget', String(existing.id), 'delete', null);
          return domainOk({ id: existing.id });
        }
        return domainOk(null);
      }

      const existing = (await this.getAll()).find(
        (cb) => cb.categoryId === trimmedCategoryId && !cb.month,
      );

      if (existing?.id !== undefined) {
        await this.categoryBudgetTable.delete(existing.id);
        await this.syncQueue?.enqueue('categoryBudget', String(existing.id), 'delete', null);
        return domainOk({ id: existing.id });
      }

      return domainOk(null);
    } catch (error) {
      return toPersistenceError(error, 'Failed to delete category budget.');
    }
  }
}
