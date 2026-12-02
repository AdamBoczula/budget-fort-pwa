// spec: docs/specs/sync/01-firestore-sync.md
// spec: docs/specs/budget/future-month-budget-planning.md

import { inject, Service } from '@angular/core';
import { SyncQueueService } from '@data-access-sync';
import { BUDGET_DB_TOKEN, CATEGORY_BUDGET_DB_TOKEN, LocalDbService } from 'local-db';
import type { Budget } from '../model/budget.type';
import type { CategoryBudget } from '../model/category-budget.type';
import { getCurrentMonthKey, makeCategoryBudgetId } from '../utils/budget-month-utils';

@Service()
export class CategoryBudgetService {
  private readonly localDbService = inject(LocalDbService);
  private readonly syncQueue = inject(SyncQueueService, { optional: true });

  private get categoryBudgetTable() {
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
  ): Promise<void> {
    if (month !== undefined) {
      const id = makeCategoryBudgetId(month, categoryId);
      const record: CategoryBudget = {
        id,
        month,
        categoryId,
        categoryName,
        amount,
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
      return;
    }

    const active = await this.getAll();
    const existing = active.find((cb) => cb.categoryId === categoryId && !cb.month);

    if (existing) {
      await this.updateExistingCategoryBudget(existing, categoryName, amount);
    } else {
      await this.createNewCategoryBudget(categoryId, categoryName, amount);
    }
  }

  private async updateExistingCategoryBudget(
    existing: CategoryBudget,
    categoryName: string,
    amount: number,
  ): Promise<void> {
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
  }

  private async createNewCategoryBudget(
    categoryId: string,
    categoryName: string,
    amount: number,
  ): Promise<void> {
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
  }

  public async delete(id: number | string): Promise<void> {
    await this.categoryBudgetTable.delete(id);
    await this.syncQueue?.enqueue('categoryBudget', String(id), 'delete', null);
  }

  public async deleteByCategoryId(categoryId: string, month?: string): Promise<void> {
    if (month !== undefined) {
      const targetId = makeCategoryBudgetId(month, categoryId);
      const existingById =
        typeof this.categoryBudgetTable.get === 'function'
          ? await this.categoryBudgetTable.get(targetId)
          : undefined;
      const existing =
        existingById ??
        (await this.getAll()).find((cb) => cb.categoryId === categoryId && cb.month === month);

      if (existing?.id !== undefined) {
        await this.categoryBudgetTable.delete(existing.id);
        await this.syncQueue?.enqueue('categoryBudget', String(existing.id), 'delete', null);
      }
      return;
    }

    const existing = (await this.getAll()).find((cb) => cb.categoryId === categoryId && !cb.month);

    if (existing?.id !== undefined) {
      await this.categoryBudgetTable.delete(existing.id);
      await this.syncQueue?.enqueue('categoryBudget', String(existing.id), 'delete', null);
    }
  }
}
