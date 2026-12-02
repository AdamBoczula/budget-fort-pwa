// spec: docs/specs/budget/future-month-budget-planning.md

import { TestBed } from '@angular/core/testing';
import { CurrencyService } from '@currency';
import { BudgetAggregationService } from './budget-aggregation.service';

describe('BudgetAggregationService', () => {
  let service: BudgetAggregationService;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        BudgetAggregationService,
        {
          provide: CurrencyService,
          useValue: {
            currentLocale: () => 'pl-PL',
            getSymbol: () => 'zł',
          },
        },
      ],
    });
    service = TestBed.inject(BudgetAggregationService);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-4
  it('should compute categorySpendingMap and selectedPreviousPeriodSummary for future month using previousPeriodCategoryBudgets', () => {
    service.categories.set([
      {
        id: 'food',
        name: 'Jedzenie',
        colorHex: '#16A34A',
        icon: 'restaurant',
        sortOrder: 1,
        isHidden: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ]);

    service.transactions.set([
      {
        id: 'tx-dec',
        amount: -850,
        date: '2026-12-10T12:00:00.000Z',
        categoryId: 'food',
        accountId: 'cash',
      },
    ]);

    service.selectedPeriod.set({ year: 2027, month: 0, mode: 'month' });
    service.categoryBudgets.set([
      {
        id: '2027-01_food',
        month: '2027-01',
        categoryId: 'food',
        categoryName: 'Jedzenie',
        amount: 2000,
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ]);
    service.previousPeriodCategoryBudgets.set([
      {
        id: '2026-12_food',
        month: '2026-12',
        categoryId: 'food',
        categoryName: 'Jedzenie',
        amount: 1200,
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ]);

    const prevSummary = service.selectedPreviousPeriodSummary();
    expect(prevSummary?.totalSpent).toBe(850);
    expect(prevSummary?.budgetLimit).toBe(1200);

    const catMap = service.categorySpendingMap();
    expect(catMap.get('food')?.spent).toBe(850);
    expect(catMap.get('food')?.limit).toBe(1200);
  });

  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-2
  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-11
  it('should compute previous period summary and comparison for past month and year mode', () => {
    service.categories.set([
      {
        id: 'food',
        name: 'Jedzenie',
        colorHex: '#16A34A',
        icon: 'restaurant',
        sortOrder: 1,
        isHidden: false,
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ]);

    service.transactions.set([
      {
        id: 'tx-2024',
        amount: -1000,
        date: '2024-05-10T12:00:00.000Z',
        categoryId: 'food',
        accountId: 'cash',
      },
      {
        id: 'tx-2025-sep',
        amount: -500,
        date: '2025-09-10T12:00:00.000Z',
        categoryId: 'food',
        accountId: 'cash',
      },
      {
        id: 'tx-2025-oct',
        amount: -1000,
        date: '2025-10-10T12:00:00.000Z',
        categoryId: 'food',
        accountId: 'cash',
      },
    ]);

    // Past month mode: October 2025 vs September 2025
    service.selectedPeriod.set({ year: 2025, month: 9, mode: 'month' });
    service.currentMonthSpent.set(1000);
    expect(service.selectedPreviousPeriodSummary()?.totalSpent).toBe(500);
    expect(service.selectedPeriodComparison()).toEqual({ diff: 500, pct: 100, isMore: true });

    // Year mode: 2025 (1500) vs 2024 (1000)
    service.selectedPeriod.set({ year: 2025, month: 9, mode: 'year' });
    service.currentMonthSpent.set(1500);
    const prevYear = service.selectedPreviousPeriodSummary();
    expect(prevYear?.monthLabel).toBe('2024');
    expect(prevYear?.totalSpent).toBe(1000);
    expect(service.selectedPeriodComparison()).toEqual({ diff: 500, pct: 50, isMore: true });
  });
});
