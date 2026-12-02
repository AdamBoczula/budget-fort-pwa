// spec: docs/specs/sync/01-firestore-sync.md
// spec: docs/specs/budget/future-month-budget-planning.md

import { inject, Service } from '@angular/core';
import { SyncQueueService } from '@data-access-sync';
import { BUDGET_DB_TOKEN, LocalDbService } from 'local-db';
import type { Budget } from '../model/budget.type';
import { getCurrentMonthKey } from '../utils/budget-month-utils';

const BUDGET_SINGLETON_ID = 1;

@Service()
export class BudgetService {
  private readonly localDbService = inject(LocalDbService);
  private readonly syncQueue = inject(SyncQueueService, { optional: true });

  private get budgetTable() {
    return this.localDbService.getTable<Budget, number | string>(BUDGET_DB_TOKEN);
  }

  public async getBudget(month?: string): Promise<Budget | undefined> {
    if (month === undefined) {
      return this.budgetTable.get(BUDGET_SINGLETON_ID);
    }

    const monthly = await this.budgetTable.get(month);
    if (monthly && !monthly.isDeleted) {
      return monthly;
    }

    if (month > getCurrentMonthKey()) {
      return undefined;
    }

    const all =
      typeof this.budgetTable.toArray === 'function' ? await this.budgetTable.toArray() : [];
    const hasEarlierMonthlyBudget = all.some((b) => !!b.month && !b.isDeleted && b.month < month);
    if (hasEarlierMonthlyBudget) {
      return undefined;
    }

    const legacy = await this.budgetTable.get(BUDGET_SINGLETON_ID);
    return legacy && !legacy.isDeleted ? legacy : undefined;
  }

  public async saveBudget(amount: number, month?: string): Promise<void> {
    const now = new Date().toISOString();
    const id: number | string = month ?? BUDGET_SINGLETON_ID;
    const budget: Budget = {
      id,
      ...(month ? { month } : {}),
      amount,
      updatedAt: now,
      isDeleted: false,
    };
    await this.budgetTable.put(budget);
    await this.syncQueue?.enqueue(
      'budget',
      String(id),
      'upsert',
      budget as unknown as Record<string, unknown>,
    );
  }
}
