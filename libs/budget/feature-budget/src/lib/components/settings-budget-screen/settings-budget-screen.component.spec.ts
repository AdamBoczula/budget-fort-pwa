// spec: docs/specs/budget/przeglad-historii-budzetu.md
// spec: docs/specs/budget/future-month-budget-planning.md

import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { ReactiveFormsModule } from '@angular/forms';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { CategoryService, Category, TransactionService } from '@data-access-transaction';
import {
  BudgetService,
  CategoryBudgetService,
  formatMonthKey,
  getCurrentMonthKey,
  getMaxPlanningMonth,
} from '@data-access-budget';
import { SettingsBudgetScreenComponent } from './settings-budget-screen.component';
import { BudgetAggregationService } from '../../services/budget-aggregation.service';
import { BudgetState } from '../../services/budget-state';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { CategoryEditDialogComponent } from '@feature-transaction';

const MOCK_EXPENSE_CATEGORIES: Category[] = [
  {
    id: '1',
    name: 'Jedzenie',
    colorHex: '#16A34A',
    icon: 'restaurant',
    sortOrder: 10,
    isHidden: false,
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
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

const MOCK_CATEGORY_BUDGETS = [
  {
    id: 1,
    categoryId: '1',
    categoryName: 'Jedzenie',
    amount: 1500,
    updatedAt: '2026-10-01T00:00:00.000Z',
  },
  {
    id: 2,
    categoryId: '2',
    categoryName: 'Transport',
    amount: 500,
    updatedAt: '2026-10-01T00:00:00.000Z',
  },
];

describe('SettingsBudgetScreenComponent', () => {
  let fixture: ComponentFixture<SettingsBudgetScreenComponent>;

  const visibleCategoriesSig = signal<Category[]>(MOCK_EXPENSE_CATEGORIES);
  const transactionsSig = signal<unknown[]>([]);

  const mockCategoryService = {
    visibleCategories: visibleCategoriesSig.asReadonly(),
    loading: signal(false).asReadonly(),
    reload: vi.fn(),
    getVisibleCategoriesAsync: vi.fn().mockResolvedValue(MOCK_EXPENSE_CATEGORIES),
    getCategoriesAsync: vi.fn().mockResolvedValue(MOCK_EXPENSE_CATEGORIES),
  };

  const mockBudgetService = {
    getBudget: vi
      .fn()
      .mockResolvedValue({ id: 1, amount: 5000, updatedAt: '2026-10-01T00:00:00.000Z' }),
    saveBudget: vi.fn().mockResolvedValue(undefined),
  };

  const mockCategoryBudgetService = {
    getAll: vi.fn().mockResolvedValue(MOCK_CATEGORY_BUDGETS),
    getByMonth: vi.fn().mockResolvedValue(MOCK_CATEGORY_BUDGETS),
    save: vi.fn().mockResolvedValue(undefined),
    delete: vi.fn().mockResolvedValue(undefined),
    deleteByCategoryId: vi.fn().mockResolvedValue(undefined),
  };

  const mockTransactionService = {
    transactions: transactionsSig.asReadonly(),
    loading: signal(false).asReadonly(),
    reload: vi.fn(),
    getTransactionsAsync: vi.fn().mockResolvedValue([]),
  };

  const mockBudgetState = {
    reload: vi.fn(),
  };

  const mockSnackBar = {
    open: vi.fn(),
  };

  const mockDialog = {
    open: vi.fn().mockReturnValue({
      afterClosed: () => ({ subscribe: vi.fn() }),
    }),
  };

  async function setup(
    categoryBudgets = MOCK_CATEGORY_BUDGETS,
    options?: { categories?: Category[]; transactions?: unknown[] },
  ): Promise<void> {
    vi.clearAllMocks();
    visibleCategoriesSig.set(options?.categories ?? MOCK_EXPENSE_CATEGORIES);
    transactionsSig.set(options?.transactions ?? []);
    mockBudgetService.getBudget.mockResolvedValue({
      id: 1,
      amount: 5000,
      updatedAt: '2026-10-01T00:00:00.000Z',
    });
    mockCategoryBudgetService.getAll.mockResolvedValue(categoryBudgets);
    mockCategoryBudgetService.getByMonth.mockResolvedValue(categoryBudgets);
    mockCategoryService.getVisibleCategoriesAsync.mockResolvedValue(
      options?.categories ?? MOCK_EXPENSE_CATEGORIES,
    );
    mockTransactionService.getTransactionsAsync.mockResolvedValue(options?.transactions ?? []);

    mockDialog.open.mockReturnValue({
      afterClosed: () => ({
        subscribe: (fn: (value: unknown) => void) => {
          fn(undefined);
          return { unsubscribe: vi.fn() };
        },
      }),
    });

    await TestBed.configureTestingModule({
      imports: [SettingsBudgetScreenComponent, ReactiveFormsModule],
      providers: [
        provideRouter([]),
        provideNativeDateAdapter(),
        provideNoopAnimations(),
        BudgetAggregationService,
        { provide: CategoryService, useValue: mockCategoryService },
        { provide: BudgetService, useValue: mockBudgetService },
        { provide: CategoryBudgetService, useValue: mockCategoryBudgetService },
        { provide: TransactionService, useValue: mockTransactionService },
        { provide: BudgetState, useValue: mockBudgetState },
        { provide: MatSnackBar, useValue: mockSnackBar },
        { provide: MatDialog, useValue: mockDialog },
      ],
    })
      .overrideProvider(MatDialog, { useValue: mockDialog })
      .compileComponents();

    fixture = TestBed.createComponent(SettingsBudgetScreenComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-1
  it('should display 4 composed sections and current month overview card with total limits', async () => {
    await setup();

    expect(fixture.debugElement.query(By.css('budget-period-selector'))).toBeTruthy();
    expect(fixture.debugElement.query(By.css('budget-overview-section'))).toBeTruthy();
    expect(fixture.debugElement.query(By.css('budget-category-limits-section'))).toBeTruthy();
    expect(fixture.debugElement.query(By.css('budget-sticky-save-bar'))).toBeTruthy();

    const title = fixture.debugElement.query(By.css('.overview-section__title'));
    expect(title).toBeTruthy();
    expect(title.nativeElement.textContent).toContain('Budżet');

    const agg = TestBed.inject(BudgetAggregationService);
    expect(agg.overallBudget()).toBe(2000);
    expect(fixture.componentInstance.state.selectedPeriodSpent()).toBe(0);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-2
  it('should NOT render budget-quick-actions / Dodaj transakcję on the budget screen', async () => {
    await setup();

    expect(fixture.debugElement.queryAll(By.css('budget-quick-actions')).length).toBe(0);
    const text = fixture.debugElement.nativeElement.textContent ?? '';
    expect(text).not.toContain('Dodaj transakcję');
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md — UI-04: filter income categories
  it('should filter out income categories from budget limits', async () => {
    const mixedCategories: Category[] = [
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
      {
        id: '3',
        name: 'Wynagrodzenie',
        colorHex: '#DC2626',
        icon: 'payments',
        sortOrder: 5,
        isHidden: false,
        transactionType: 'income',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ];

    await setup(MOCK_CATEGORY_BUDGETS, { categories: mixedCategories });

    const categoryCards = fixture.debugElement.queryAll(By.css('budget-category-card'));
    expect(categoryCards.length).toBe(2);

    const labelTexts = fixture.debugElement.nativeElement.textContent ?? '';
    expect(labelTexts).toContain('Jedzenie');
    expect(labelTexts).toContain('Transport');
    expect(labelTexts).not.toContain('Wynagrodzenie');
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md — UI-04: backward compat (missing transactionType = expense)
  it('should treat categories without transactionType as expense', async () => {
    await setup();

    const categoryCards = fixture.debugElement.queryAll(By.css('budget-category-card'));
    expect(categoryCards.length).toBe(2);

    const labelTexts = fixture.debugElement.nativeElement.textContent ?? '';
    expect(labelTexts).toContain('Jedzenie');
    expect(labelTexts).toContain('Transport');
  });

  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-2
  it('should hide category limits and sticky save bar in historical month read-only mode', async () => {
    await setup();

    fixture.componentInstance.state.goToPrevious();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(fixture.debugElement.query(By.css('budget-overview-section'))).toBeTruthy();
    expect(fixture.debugElement.query(By.css('budget-category-limits-section'))).toBeNull();
    expect(fixture.debugElement.query(By.css('budget-sticky-save-bar'))).toBeNull();
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-1
  it('should save category limits when clicking Zapisz', async () => {
    await setup();
    const curMonthKey = getCurrentMonthKey();

    await fixture.componentInstance.onSave();
    await fixture.whenStable();
    await fixture.whenStable();

    expect(mockBudgetService.saveBudget).toHaveBeenCalledWith(2000, curMonthKey);
    expect(mockCategoryBudgetService.save).toHaveBeenCalledWith('1', 'Jedzenie', 1500, curMonthKey);
    expect(mockCategoryBudgetService.save).toHaveBeenCalledWith('2', 'Transport', 500, curMonthKey);
    expect(mockBudgetState.reload).toHaveBeenCalled();
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-10
  it('should delete category limit when field cleared and saved', async () => {
    await setup();
    const curMonthKey = getCurrentMonthKey();

    fixture.componentInstance.state.getCategoryControl('2').setValue(0);
    fixture.detectChanges();

    await fixture.componentInstance.onSave();
    await fixture.whenStable();
    await fixture.whenStable();

    expect(mockCategoryBudgetService.deleteByCategoryId).toHaveBeenCalledWith('2', curMonthKey);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#UC-4
  it('should update category limit and save', async () => {
    await setup();
    const curMonthKey = getCurrentMonthKey();

    fixture.componentInstance.state.getCategoryControl('2').setValue(800);
    fixture.detectChanges();

    await fixture.componentInstance.onSave();
    await fixture.whenStable();
    await fixture.whenStable();

    expect(mockCategoryBudgetService.save).toHaveBeenCalledWith('2', 'Transport', 800, curMonthKey);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md — copy limits
  it('should copy limits from previous month', async () => {
    const now = new Date();
    const prevYear = now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
    const prevMonth = now.getMonth() === 0 ? 11 : now.getMonth() - 1;
    const prevMonthDate = `${prevYear}-${String(prevMonth + 1).padStart(2, '0')}-15T12:00:00.000Z`;

    await setup(MOCK_CATEGORY_BUDGETS, {
      transactions: [
        { id: 'tx1', amount: -300, categoryId: '1', date: prevMonthDate },
        { id: 'tx2', amount: -450, categoryId: '2', date: prevMonthDate },
      ],
    });

    fixture.componentInstance.state.getCategoryControl('1').setValue(0);
    fixture.componentInstance.state.getCategoryControl('2').setValue(0);
    fixture.detectChanges();

    const agg = TestBed.inject(BudgetAggregationService);
    expect(agg.overallBudget()).toBe(0);

    fixture.componentInstance.state.copyLimitsFromPreviousMonth();
    fixture.detectChanges();

    expect(fixture.componentInstance.state.getCategoryControl('1').value).toBe(1500);
    expect(fixture.componentInstance.state.getCategoryControl('2').value).toBe(500);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md — validation
  it('should show validation error for negative limit and skip save when invalid', async () => {
    await setup();

    mockBudgetService.saveBudget.mockClear();
    mockCategoryBudgetService.save.mockClear();

    const control = fixture.componentInstance.state.getCategoryControl('1');
    control.setValue(-100);
    control.markAsTouched();
    fixture.detectChanges();

    expect(control.hasError('min')).toBe(true);
    expect(fixture.componentInstance.state.categoryForm.invalid).toBe(true);

    await fixture.componentInstance.onSave();
    await fixture.whenStable();

    expect(mockBudgetService.saveBudget).not.toHaveBeenCalled();
    expect(mockCategoryBudgetService.save).not.toHaveBeenCalled();
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md — UI-03: category edit dialog
  it('should open edit dialog when calling editCategory or clicking edit button', async () => {
    await setup();

    await fixture.componentInstance.editCategory(MOCK_EXPENSE_CATEGORIES[0]);
    expect(mockDialog.open).toHaveBeenCalledWith(
      CategoryEditDialogComponent,
      expect.objectContaining({
        data: { category: MOCK_EXPENSE_CATEGORIES[0], allowDelete: true },
      }),
    );

    const editButtons = fixture.debugElement.queryAll(
      By.css('budget-category-card .category-card__edit-btn'),
    );
    expect(editButtons.length).toBe(2);
    editButtons[1].nativeElement.click();
    fixture.detectChanges();

    expect(mockDialog.open).toHaveBeenCalledWith(
      CategoryEditDialogComponent,
      expect.objectContaining({
        data: { category: MOCK_EXPENSE_CATEGORIES[1], allowDelete: true },
      }),
    );
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-2
  it('should not open category edit dialog when clicking the limit input', async () => {
    await setup();

    const limitInput = fixture.debugElement.query(
      By.css('budget-category-card input[type="number"]'),
    );
    expect(limitInput).toBeTruthy();

    limitInput.nativeElement.click();
    fixture.detectChanges();

    expect(mockDialog.open).not.toHaveBeenCalled();
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-1
  // covers: docs/specs/budget/future-month-budget-planning.md#AC-2
  it('should allow navigating strictly +1 month ahead in edit mode and disable next arrow beyond +1', async () => {
    await setup();
    const state = fixture.componentInstance.state;
    const max = getMaxPlanningMonth();

    expect(state.canGoNext()).toBe(true);
    expect(state.isCurrentPeriod()).toBe(true);
    expect(state.isEditablePeriod()).toBe(true);

    state.goToNext();
    fixture.detectChanges();
    await fixture.whenStable();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(state.selectedYear()).toBe(max.year);
    expect(state.selectedMonth()).toBe(max.month);
    expect(state.canGoNext()).toBe(false);
    expect(state.isFuturePeriod()).toBe(true);
    expect(state.isEditablePeriod()).toBe(true);

    expect(fixture.debugElement.queryAll(By.css('budget-category-card')).length).toBe(2);
    expect(
      fixture.debugElement.query(By.css('[data-testid="budget-sticky-summary"]')),
    ).toBeTruthy();

    state.goToNext();
    expect(state.selectedYear()).toBe(max.year);
    expect(state.selectedMonth()).toBe(max.month);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-3
  it('should load and save limits independently per month without overwriting current month', async () => {
    const curKey = getCurrentMonthKey();
    const max = getMaxPlanningMonth();
    const nextKey = formatMonthKey(max.year, max.month);

    const store: Record<string, typeof MOCK_CATEGORY_BUDGETS> = {
      [curKey]: [...MOCK_CATEGORY_BUDGETS],
      [nextKey]: [],
    };

    await setup();
    mockCategoryBudgetService.getByMonth.mockImplementation(
      async (month: string) => store[month] ?? [],
    );
    mockCategoryBudgetService.save.mockImplementation(
      async (catId: string, catName: string, amount: number, month?: string) => {
        const key = month ?? curKey;
        const list = (store[key] = store[key] ?? []);
        const idx = list.findIndex((item) => item.categoryId === catId);
        const record = {
          id: idx >= 0 ? list[idx].id : list.length + 1,
          categoryId: catId,
          categoryName: catName,
          amount,
          updatedAt: '2026-12-01T00:00:00.000Z',
        };
        if (idx >= 0) {
          list[idx] = record;
        } else {
          list.push(record);
        }
      },
    );

    const state = fixture.componentInstance.state;
    state.goToNext();
    fixture.detectChanges();
    await fixture.whenStable();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(state.getCategoryControl('1').value).toBe(0);
    state.getCategoryControl('1').setValue(3000);
    fixture.detectChanges();

    await fixture.componentInstance.onSave();
    await fixture.whenStable();
    await fixture.whenStable();

    expect(mockBudgetService.saveBudget).toHaveBeenCalledWith(3000, nextKey);
    expect(mockCategoryBudgetService.save).toHaveBeenCalledWith('1', 'Jedzenie', 3000, nextKey);

    state.goToPrevious();
    fixture.detectChanges();
    await fixture.whenStable();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(state.getCategoryControl('1').value).toBe(1500);
    expect(state.getCategoryControl('2').value).toBe(500);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-6
  it('should render sticky overall budget total and update live when category limits change', async () => {
    await setup();

    const stickyTotal = fixture.debugElement.query(By.css('[data-testid="sticky-overall-budget"]'));
    expect(stickyTotal).toBeTruthy();
    expect(stickyTotal.nativeElement.textContent).toMatch(/2\s*000/);

    fixture.componentInstance.state.getCategoryControl('1').setValue(2500);
    fixture.detectChanges();

    expect(stickyTotal.nativeElement.textContent).toMatch(/3\s*000/);
  });
});
