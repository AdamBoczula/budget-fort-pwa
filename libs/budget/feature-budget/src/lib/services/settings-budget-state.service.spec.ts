// spec: docs/specs/budget/future-month-budget-planning.md
// spec: docs/specs/budget/przeglad-historii-budzetu.md

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CurrencyService } from '@currency';
import { BudgetService, CategoryBudgetService } from '@data-access-budget';
import { Category, CategoryService, TransactionService } from '@data-access-transaction';
import { BudgetAggregationService } from './budget-aggregation.service';
import { BudgetState } from './budget-state';
import { SettingsBudgetStateService } from './settings-budget-state.service';

const MOCK_CATEGORIES: Category[] = [
  {
    id: '1',
    name: 'Jedzenie',
    colorHex: '#16A34A',
    icon: 'restaurant',
    sortOrder: 10,
    isHidden: false,
    transactionType: 'expense',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: '2',
    name: 'Transport',
    colorHex: '#2563EB',
    icon: 'directions_car',
    sortOrder: 20,
    isHidden: false,
    transactionType: 'expense',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

type SettingsBudgetSetupResult = {
  service: SettingsBudgetStateService;
  mockBudgetService: {
    saveBudget: ReturnType<typeof vi.fn>;
  };
  mockCategoryBudgetService: {
    getByMonth: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    deleteByCategoryId: ReturnType<typeof vi.fn>;
  };
  mockBudgetState: {
    reload: ReturnType<typeof vi.fn>;
  };
};

describe('SettingsBudgetStateService', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function setup(
    budgetsByMonth: Record<
      string,
      Array<{ categoryId: string; categoryName: string; amount: number }>
    > = {},
  ): SettingsBudgetSetupResult {
    const mockBudgetService = {
      saveBudget: vi.fn().mockResolvedValue({
        ok: true,
        data: {
          id: '2027-01',
          month: '2027-01',
          amount: 2400,
          updatedAt: '2026-12-06T00:00:00.000Z',
        },
      }),
    };
    const mockCategoryBudgetService = {
      getByMonth: vi.fn().mockImplementation(async (month: string) =>
        (budgetsByMonth[month] ?? []).map((item, idx) => ({
          id: `${month}_${item.categoryId}`,
          month,
          categoryId: item.categoryId,
          categoryName: item.categoryName,
          amount: item.amount,
          updatedAt: `2026-12-01T00:00:0${idx}.000Z`,
        })),
      ),
      save: vi.fn().mockResolvedValue({
        ok: true,
        data: {
          id: '2027-01_1',
          month: '2027-01',
          categoryId: '1',
          categoryName: 'Jedzenie',
          amount: 2400,
          updatedAt: '2026-12-06T00:00:00.000Z',
        },
      }),
      deleteByCategoryId: vi.fn().mockResolvedValue({ ok: true, data: null }),
    };
    const mockCategoryService = {
      visibleCategories: signal(MOCK_CATEGORIES).asReadonly(),
      loading: signal(false).asReadonly(),
      reload: vi.fn(),
      getVisibleCategoriesAsync: vi.fn().mockResolvedValue(MOCK_CATEGORIES),
    };
    const mockTransactionService = {
      transactions: signal([]).asReadonly(),
      loading: signal(false).asReadonly(),
      reload: vi.fn(),
      getTransactionsAsync: vi.fn().mockResolvedValue([]),
    };
    const mockBudgetState = {
      reload: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [
        SettingsBudgetStateService,
        BudgetAggregationService,
        { provide: BudgetService, useValue: mockBudgetService },
        { provide: CategoryBudgetService, useValue: mockCategoryBudgetService },
        { provide: CategoryService, useValue: mockCategoryService },
        { provide: TransactionService, useValue: mockTransactionService },
        { provide: BudgetState, useValue: mockBudgetState },
        {
          provide: CurrencyService,
          useValue: {
            currentLocale: () => 'pl-PL',
            getSymbol: () => 'zł',
          },
        },
      ],
    });

    return {
      service: TestBed.inject(SettingsBudgetStateService),
      mockBudgetService,
      mockCategoryBudgetService,
      mockBudgetState,
    };
  }

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-1
  it('should allow navigating from December 2026 to January 2027 (+1) and disable further forward navigation', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15));

    const { service } = setup({
      '2026-12': [{ categoryId: '1', categoryName: 'Jedzenie', amount: 1500 }],
      '2027-01': [],
    });

    await vi.waitFor(() => {
      expect(service.loading()).toBe(false);
    });

    expect(service.selectedYear()).toBe(2026);
    expect(service.selectedMonth()).toBe(11);
    expect(service.canGoNext()).toBe(true);
    expect(service.pageTitle()).toBe('Budżet miesięczny');

    service.goToNext();
    TestBed.flushEffects();

    expect(service.selectedYear()).toBe(2027);
    expect(service.selectedMonth()).toBe(0);
    expect(service.selectedMonthKey()).toBe('2027-01');
    expect(service.periodLabel()).toBe('styczeń 2027');
    expect(service.pageTitle()).toBe('Styczeń 2027');
    expect(service.overviewCardTitle()).toBe('Plan na styczeń 2027');
    expect(service.isFuturePeriod()).toBe(true);
    expect(service.isEditablePeriod()).toBe(true);
    expect(service.canGoNext()).toBe(false);

    // Switching to year mode clamps 2027 back to current year 2026
    service.onModeChange('year');
    expect(service.selectedYear()).toBe(2026);
    expect(service.isEditablePeriod()).toBe(false);
  });

  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-2
  it('should switch to read-only mode when navigating to past month', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15));

    const { service } = setup();
    await vi.waitFor(() => {
      expect(service.loading()).toBe(false);
    });

    service.goToPrevious();
    expect(service.selectedMonthKey()).toBe('2026-11');
    expect(service.isEditablePeriod()).toBe(false);
    expect(service.isCurrentPeriod()).toBe(false);
    expect(service.isFuturePeriod()).toBe(false);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-3
  it('should save limits under selected month key and return invalid when form has negative value', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 15));

    const { service, mockBudgetService, mockCategoryBudgetService, mockBudgetState } = setup({
      '2026-12': [{ categoryId: '1', categoryName: 'Jedzenie', amount: 1500 }],
      '2027-01': [],
    });

    await vi.waitFor(() => {
      expect(service.loading()).toBe(false);
    });

    service.goToNext();
    TestBed.flushEffects();
    await vi.waitFor(() => {
      expect(service.getCategoryLimit('1')).toBe(0);
    });

    service.setCategoryLimit('1', -10);
    expect(service.categoryForm().invalid()).toBe(true);
    expect(service.getCategoryField('1')?.().getError('min')).toBeTruthy();
    expect(await service.save()).toBe('invalid');
    expect(mockBudgetService.saveBudget).not.toHaveBeenCalled();

    service.setCategoryLimit('1', 2400);
    expect(service.categoryForm().invalid()).toBe(false);
    expect(await service.save()).toBe('saved');
    expect(mockBudgetService.saveBudget).toHaveBeenCalledWith(2400, '2027-01');
    expect(mockCategoryBudgetService.save).toHaveBeenCalledWith('1', 'Jedzenie', 2400, '2027-01');
    expect(mockBudgetState.reload).toHaveBeenCalled();
  });
});
