// spec: docs/specs/budget/przeglad-historii-budzetu.md
// spec: docs/specs/budget/future-month-budget-planning.md

import { computed, effect, inject, resource, Service, signal } from '@angular/core';
import { applyEach, FieldTree, form, min } from '@angular/forms/signals';
import { CurrencyService } from '@currency';
import {
  BudgetService,
  CategoryBudget,
  CategoryBudgetService,
  formatMonthKey,
  getMaxPlanningMonth,
  getPreviousMonthKey,
  isCurrentMonth,
  isFutureMonth,
  isWithinPlanningWindow,
} from '@data-access-budget';
import { injectSyncVersion } from '@data-access-sync';
import { Category, CategoryService, TransactionService } from '@data-access-transaction';
import { BudgetPeriodMode, capitalizeFirst, isInMonth } from '@ui-budget';
import { BudgetAggregationService } from './budget-aggregation.service';
import { BudgetState } from './budget-state';

export type SettingsBudgetSaveResult = 'saved' | 'invalid' | 'error';

function getCurrentPeriod(): { year: number; month: number } {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() };
}

/**
 * Manages period selection, category-limit form state, resources, and persistence
 * for the budget planning screen.
 */
@Service()
export class SettingsBudgetStateService {
  readonly agg = inject(BudgetAggregationService);

  private readonly budgetService = inject(BudgetService);
  private readonly categoryBudgetService = inject(CategoryBudgetService);
  private readonly categoryService = inject(CategoryService);
  private readonly transactionService = inject(TransactionService);
  private readonly budgetState = inject(BudgetState);
  private readonly currencyService = inject(CurrencyService);
  private readonly syncVersion = injectSyncVersion();

  readonly saving = signal(false);
  readonly categoryLimitsModel = signal<Record<string, number | null>>({});
  readonly categoryForm = form(this.categoryLimitsModel, (limits) => {
    applyEach(limits, (limit) => {
      min(limit, 0);
    });
  });

  readonly periodMode = signal<BudgetPeriodMode>('month');
  readonly selectedYear = signal<number>(getCurrentPeriod().year);
  readonly selectedMonth = signal<number>(getCurrentPeriod().month);

  readonly selectedMonthKey = computed(() =>
    formatMonthKey(this.selectedYear(), this.selectedMonth()),
  );

  readonly previousMonthKey = computed(() =>
    getPreviousMonthKey(this.selectedYear(), this.selectedMonth()),
  );

  readonly formattedOverallBudget = computed(() => {
    const formatted = new Intl.NumberFormat(this.currencyService.currentLocale(), {
      maximumFractionDigits: 0,
    }).format(this.agg.overallBudget());
    return `${formatted} ${this.currencyService.getSymbol()}`;
  });

  readonly periodLabel = computed(() => {
    const year = this.selectedYear();
    if (this.periodMode() === 'year') {
      return `${year}`;
    }
    const date = new Date(year, this.selectedMonth(), 1);
    return date.toLocaleDateString('pl-PL', {
      month: 'long',
      year: 'numeric',
    });
  });

  readonly canGoNext = computed(() => {
    const now = getCurrentPeriod();
    if (this.periodMode() === 'year') {
      return this.selectedYear() < now.year;
    }
    const max = getMaxPlanningMonth();
    const y = this.selectedYear();
    const m = this.selectedMonth();
    return y < max.year || (y === max.year && m < max.month);
  });

  readonly canGoPrevious = computed(() => {
    if (this.periodMode() === 'year') {
      return this.selectedYear() > 2020;
    }
    return true;
  });

  readonly isCurrentPeriod = computed(
    () =>
      this.periodMode() === 'month' && isCurrentMonth(this.selectedYear(), this.selectedMonth()),
  );

  readonly isFuturePeriod = computed(
    () => this.periodMode() === 'month' && isFutureMonth(this.selectedYear(), this.selectedMonth()),
  );

  readonly isEditablePeriod = computed(() => this.isCurrentPeriod() || this.isFuturePeriod());

  readonly pageTitle = computed(() => {
    if (this.isCurrentPeriod()) {
      return 'Budżet miesięczny';
    }
    return capitalizeFirst(this.periodLabel());
  });

  readonly overviewCardTitle = computed(() => {
    if (this.isCurrentPeriod()) {
      return 'Bieżący miesiąc';
    }
    if (this.isFuturePeriod()) {
      return `Plan na ${this.periodLabel()}`;
    }
    if (this.periodMode() === 'year') {
      return `Rok ${this.selectedYear()}`;
    }
    return capitalizeFirst(this.periodLabel());
  });

  readonly overviewCardIcon = computed(() => {
    if (this.isCurrentPeriod()) {
      return 'today';
    }
    if (this.isFuturePeriod()) {
      return 'event_upcoming';
    }
    if (this.periodMode() === 'year') {
      return 'calendar_today';
    }
    return 'history';
  });

  private readonly selectedCategoryBudgetsResource = resource({
    params: () => ({
      monthKey: this.selectedMonthKey(),
      syncVersion: this.syncVersion(),
    }),
    loader: async ({ params }) => this.categoryBudgetService.getByMonth(params.monthKey),
  });

  private readonly previousCategoryBudgetsResource = resource({
    params: () => ({
      monthKey: this.previousMonthKey(),
      syncVersion: this.syncVersion(),
    }),
    loader: async ({ params }) => this.categoryBudgetService.getByMonth(params.monthKey),
  });

  readonly selectedPeriodSpent = computed(() => {
    const txs = this.transactionService.transactions();
    const year = this.selectedYear();
    const mode = this.periodMode();

    if (mode === 'year') {
      return txs
        .filter((tx) => {
          const d = new Date(tx.date);
          return tx.amount < 0 && d.getFullYear() === year;
        })
        .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
    }

    const month = this.selectedMonth();
    return txs
      .filter((tx) => tx.amount < 0 && isInMonth(tx.date, year, month))
      .reduce((sum, tx) => sum + Math.abs(tx.amount), 0);
  });

  /** Only show expense categories for budget limits (treat missing transactionType as expense). */
  readonly expenseCategories = computed(() => {
    const cats = this.categoryService.visibleCategories();
    return cats.filter((c) => (c.transactionType ?? 'expense') === 'expense');
  });

  private readonly initialLoadComplete = signal(false);
  readonly loading = computed(() => !this.initialLoadComplete());

  constructor() {
    this.agg.setFormValueFn(() => this.categoryLimitsModel());

    effect(() => {
      this.agg.transactions.set(this.transactionService.transactions());
    });
    effect(() => {
      this.agg.categories.set(this.categoryService.visibleCategories());
    });
    effect(() => {
      this.agg.categoryBudgets.set(this.selectedCategoryBudgetsResource.value() ?? []);
    });
    effect(() => {
      this.agg.previousPeriodCategoryBudgets.set(
        this.previousCategoryBudgetsResource.value() ?? [],
      );
    });
    effect(() => {
      this.agg.currentMonthSpent.set(this.selectedPeriodSpent());
    });
    effect(() => {
      this.agg.selectedPeriod.set({
        year: this.selectedYear(),
        month: this.selectedMonth(),
        mode: this.periodMode(),
      });
    });

    effect(() => {
      const catsLoading = this.categoryService.loading();
      const budgetsStatus = this.selectedCategoryBudgetsResource.status();
      if (!catsLoading && budgetsStatus !== 'loading') {
        this.initialLoadComplete.set(true);
      }
    });

    effect(() => {
      const status = this.selectedCategoryBudgetsResource.status();
      const budgets = this.selectedCategoryBudgetsResource.value();
      const cats = this.expenseCategories();
      if (status === 'loading' || status === 'reloading' || !budgets) {
        return;
      }
      this.syncCategoryForm(budgets, cats);
    });
  }

  readonly getCategoryField = (categoryId: string): FieldTree<number | null, string> | undefined =>
    this.categoryForm[categoryId];

  getCategoryLimit(categoryId: string): number | null {
    return this.categoryLimitsModel()[categoryId] ?? 0;
  }

  setCategoryLimit(categoryId: string, amount: number | null): void {
    this.categoryLimitsModel.update((current) => ({ ...current, [categoryId]: amount }));
  }

  goToPrevious(): void {
    if (this.periodMode() === 'year') {
      this.selectedYear.update((y) => y - 1);
    } else {
      const m = this.selectedMonth();
      const y = this.selectedYear();
      if (m === 0) {
        this.selectedMonth.set(11);
        this.selectedYear.set(y - 1);
      } else {
        this.selectedMonth.set(m - 1);
      }
    }
  }

  goToNext(): void {
    const now = getCurrentPeriod();
    if (this.periodMode() === 'year') {
      const nextYear = this.selectedYear() + 1;
      if (nextYear <= now.year) {
        this.selectedYear.set(nextYear);
      }
    } else {
      const m = this.selectedMonth();
      const y = this.selectedYear();
      const nextMonth = m === 11 ? 0 : m + 1;
      const nextYear = m === 11 ? y + 1 : y;

      if (isWithinPlanningWindow(nextYear, nextMonth)) {
        this.selectedMonth.set(nextMonth);
        this.selectedYear.set(nextYear);
      }
    }
  }

  onModeChange(mode: BudgetPeriodMode): void {
    this.periodMode.set(mode);
    if (mode === 'year') {
      const currentYear = getCurrentPeriod().year;
      if (this.selectedYear() > currentYear) {
        this.selectedYear.set(currentYear);
      }
    }
  }

  copyLimitsFromPreviousMonth(): void {
    const prev = this.agg.selectedPreviousPeriodSummary();
    if (!prev) {
      return;
    }
    this.categoryLimitsModel.update((current) => {
      const next = { ...current };
      for (const cat of prev.categorySummaries) {
        next[cat.categoryId] = cat.limit > 0 ? cat.limit : 0;
      }
      return next;
    });
  }

  reloadAfterCategoryChange(): void {
    this.budgetState.reload();
  }

  async save(): Promise<SettingsBudgetSaveResult> {
    if (this.categoryForm().invalid()) {
      this.categoryForm().markAsTouched();
      return 'invalid';
    }

    this.saving.set(true);
    try {
      const monthKey = this.selectedMonthKey();
      const formValues = this.categoryLimitsModel();
      const totalBudget = this.agg.overallBudget();
      const budgetRes = await this.budgetService.saveBudget(totalBudget, monthKey);
      if (budgetRes && !budgetRes.ok) {
        return 'error';
      }

      const existingBudgets = await this.categoryBudgetService.getByMonth(monthKey);
      const existingMap = new Map<string, CategoryBudget>();
      for (const cb of existingBudgets) {
        existingMap.set(String(cb.categoryId), cb);
      }

      const categories = this.expenseCategories();
      for (const cat of categories) {
        const limit: number | null | undefined = formValues[cat.id];
        if (limit !== null && limit !== undefined && limit > 0) {
          const catRes = await this.categoryBudgetService.save(cat.id, cat.name, limit, monthKey);
          if (catRes && !catRes.ok) {
            return 'error';
          }
        } else if (existingMap.has(cat.id)) {
          const delRes = await this.categoryBudgetService.deleteByCategoryId(cat.id, monthKey);
          if (delRes && !delRes.ok) {
            return 'error';
          }
        }
      }

      this.selectedCategoryBudgetsResource.reload();
      this.previousCategoryBudgetsResource.reload();
      this.budgetState.reload();
      return 'saved';
    } catch {
      return 'error';
    } finally {
      this.saving.set(false);
    }
  }

  private syncCategoryForm(budgets: CategoryBudget[], cats: Category[]): void {
    const budgetByCat = new Map<string, number>();
    for (const cb of budgets) {
      budgetByCat.set(String(cb.categoryId), cb.amount);
    }

    const nextLimits: Record<string, number | null> = {};
    for (const cat of cats) {
      nextLimits[cat.id] = budgetByCat.get(cat.id) ?? 0;
    }
    for (const cb of budgets) {
      const id = String(cb.categoryId);
      if (!(id in nextLimits)) {
        nextLimits[id] = cb.amount;
      }
    }

    this.categoryLimitsModel.set(nextLimits);
  }
}
