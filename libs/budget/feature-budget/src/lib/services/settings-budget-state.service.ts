// spec: docs/specs/budget/przeglad-historii-budzetu.md
// spec: docs/specs/budget/future-month-budget-planning.md

import { computed, DestroyRef, effect, inject, resource, Service, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormRecord, Validators } from '@angular/forms';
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
import {
  Category,
  CategoryService,
  Transaction,
  TransactionService,
} from '@data-access-transaction';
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

  readonly saving = signal(false);
  readonly categoryForm = new FormRecord<FormControl<number | null>>({});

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

  readonly categoriesResource = resource({
    loader: async () => this.categoryService.getVisibleCategoriesAsync(),
  });

  private readonly selectedCategoryBudgetsResource = resource({
    params: () => this.selectedMonthKey(),
    loader: async ({ params }) => this.categoryBudgetService.getByMonth(params),
  });

  private readonly previousCategoryBudgetsResource = resource({
    params: () => this.previousMonthKey(),
    loader: async ({ params }) => this.categoryBudgetService.getByMonth(params),
  });

  readonly transactionsResource = resource<Transaction[], unknown>({
    loader: async () => this.transactionService.getTransactionsAsync(),
  });

  readonly selectedPeriodSpent = computed(() => {
    const txs = this.transactionsResource.value() ?? [];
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
    const cats = this.categoriesResource.value() ?? [];
    return cats.filter((c) => (c.transactionType ?? 'expense') === 'expense');
  });

  private readonly initialLoadComplete = signal(false);
  readonly loading = computed(() => !this.initialLoadComplete());

  constructor() {
    const destroyRef = inject(DestroyRef);

    this.categoryForm.valueChanges
      .pipe(takeUntilDestroyed(destroyRef))
      .subscribe(() => this.agg.bumpFormVersion());

    this.agg.setFormValueFn(() => this.categoryForm.value as Record<string, number | null>);

    effect(() => {
      this.agg.transactions.set(this.transactionsResource.value() ?? []);
    });
    effect(() => {
      this.agg.categories.set(this.categoriesResource.value() ?? []);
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
      const catsStatus = this.categoriesResource.status();
      const budgetsStatus = this.selectedCategoryBudgetsResource.status();
      if (catsStatus !== 'loading' && budgetsStatus !== 'loading') {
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

  readonly getCategoryControl = (categoryId: string): FormControl<number | null> => {
    if (!this.categoryForm.contains(categoryId)) {
      this.categoryForm.addControl(
        categoryId,
        new FormControl<number | null>(0, {
          validators: [Validators.min(0)],
        }),
      );
    }
    return this.categoryForm.controls[categoryId];
  };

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
    for (const cat of prev.categorySummaries) {
      this.getCategoryControl(cat.categoryId).setValue(cat.limit > 0 ? cat.limit : 0);
    }
  }

  reloadAfterCategoryChange(): void {
    this.categoriesResource.reload();
    this.budgetState.reload();
  }

  async save(): Promise<SettingsBudgetSaveResult> {
    if (this.categoryForm.invalid) {
      this.categoryForm.markAllAsTouched();
      return 'invalid';
    }

    this.saving.set(true);
    try {
      const monthKey = this.selectedMonthKey();
      const formValues = this.categoryForm.value;
      const totalBudget = this.agg.overallBudget();
      await this.budgetService.saveBudget(totalBudget, monthKey);

      const existingBudgets = await this.categoryBudgetService.getByMonth(monthKey);
      const existingMap = new Map<string, CategoryBudget>();
      for (const cb of existingBudgets) {
        existingMap.set(String(cb.categoryId), cb);
      }

      const categories = this.expenseCategories();
      for (const cat of categories) {
        const limit: number | null | undefined = formValues[cat.id];
        if (limit !== null && limit !== undefined && limit > 0) {
          await this.categoryBudgetService.save(cat.id, cat.name, limit, monthKey);
        } else if (existingMap.has(cat.id)) {
          await this.categoryBudgetService.deleteByCategoryId(cat.id, monthKey);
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

    for (const id of Object.keys(this.categoryForm.controls)) {
      const amount = budgetByCat.get(id) ?? 0;
      this.categoryForm.controls[id].setValue(amount, { emitEvent: false });
    }

    for (const cat of cats) {
      const amount = budgetByCat.get(cat.id) ?? 0;
      if (!this.categoryForm.contains(cat.id)) {
        this.categoryForm.addControl(
          cat.id,
          new FormControl<number | null>(amount, {
            validators: [Validators.min(0)],
          }),
          { emitEvent: false },
        );
      }
    }

    for (const cb of budgets) {
      const id = String(cb.categoryId);
      if (!this.categoryForm.contains(id)) {
        this.categoryForm.addControl(
          id,
          new FormControl<number | null>(cb.amount, {
            validators: [Validators.min(0)],
          }),
          { emitEvent: false },
        );
      }
    }

    this.agg.bumpFormVersion();
  }
}
