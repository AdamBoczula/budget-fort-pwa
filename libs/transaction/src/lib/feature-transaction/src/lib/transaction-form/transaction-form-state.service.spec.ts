import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import {
  Category,
  CategoryService,
  RecurringRuleService,
  SubcategoryService,
  Transaction,
} from '@data-access-transaction';
import { TransactionFormStateService } from './transaction-form-state.service';
import { TransactionFormData } from './transaction-form.types';

describe('TransactionFormStateService', () => {
  const expenseCategory: Category = {
    id: 'food',
    name: 'Jedzenie',
    colorHex: '#16A34A',
    icon: 'restaurant',
    sortOrder: 10,
    isHidden: false,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  };

  const incomeCategory: Category = {
    id: 'income',
    name: 'Zarobek',
    colorHex: '#10B981',
    icon: 'savings',
    sortOrder: 5,
    isHidden: false,
    transactionType: 'income',
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  };

  const setup = (options: {
    data: TransactionFormData;
    subcategories?: { id: string; categoryId: string; name: string }[];
    upsertSpy?: ReturnType<typeof vi.fn>;
    rules?: { id: string; dayOfMonth: number }[];
  }): {
    service: TransactionFormStateService;
    upsertSpy: ReturnType<typeof vi.fn>;
    revision: ReturnType<typeof signal<number>>;
  } => {
    const upsertSpy = options.upsertSpy ?? vi.fn().mockResolvedValue(undefined);
    const revision = signal(0);

    TestBed.configureTestingModule({
      providers: [
        TransactionFormStateService,
        { provide: MAT_DIALOG_DATA, useValue: options.data },
        {
          provide: CategoryService,
          useValue: {
            expenseCategories: signal([expenseCategory]).asReadonly(),
            incomeCategories: signal([incomeCategory]).asReadonly(),
          },
        },
        {
          provide: SubcategoryService,
          useValue: {
            revision: revision.asReadonly(),
            getSubcategoriesAsync: vi.fn().mockResolvedValue(options.subcategories ?? []),
            upsertSubcategoryAsync: upsertSpy,
          },
        },
        ...(options.rules
          ? [
              {
                provide: RecurringRuleService,
                useValue: { rules: () => options.rules },
              },
            ]
          : []),
      ],
    });

    return {
      service: TestBed.inject(TransactionFormStateService),
      upsertSpy,
      revision,
    };
  };

  it('should initialize defaults in create mode', () => {
    const { service } = setup({ data: { category: expenseCategory } });

    expect(service.isEditMode).toBe(false);
    expect(service.selectedCategory()).toEqual(expenseCategory);
    expect(service.selectedType()).toBe('expense');
    expect(service.formModel().amount).toBeNull();
    expect(service.formModel().isRecurring).toBe(false);
    expect(service.isDirty()).toBe(true);
    expect(service.canSave()).toBe(false);
    expect(service.saveDisabledTooltip()).toBe('');
  });

  it('should prefill fields and recurring day from RecurringRuleService in edit mode', () => {
    const tx: Transaction = {
      id: 'tx-1',
      amount: -65,
      date: new Date(2026, 7, 15, 12, 0, 0).toISOString(),
      categoryId: 'food',
      accountId: 'default',
      comment: 'Obiad',
      subcategory: 'Bistro',
      recurringRuleId: 'rule-1',
    };

    const { service } = setup({
      data: { category: expenseCategory, transaction: tx },
      rules: [{ id: 'rule-1', dayOfMonth: 22 }],
    });

    expect(service.isEditMode).toBe(true);
    expect(service.formModel().amount).toBe(65);
    expect(service.formModel().comment).toBe('Obiad');
    expect(service.formModel().subcategory).toBe('Bistro');
    expect(service.formModel().isRecurring).toBe(true);
    expect(service.formModel().recurringDayOfMonth).toBe(22);
    expect(service.isDirty()).toBe(false);
    expect(service.canSave()).toBe(false);
    expect(service.saveDisabledTooltip()).toContain('Dokonaj zmian');
  });

  it('should fall back to transaction date day when recurring rule is missing', () => {
    const tx: Transaction = {
      id: 'tx-2',
      amount: -30,
      date: new Date(2026, 7, 9, 12, 0, 0).toISOString(),
      categoryId: 'food',
      accountId: 'default',
      recurringRuleId: 'missing-rule',
    };

    const { service } = setup({
      data: { category: expenseCategory, transaction: tx },
      rules: [],
    });

    expect(service.formModel().recurringDayOfMonth).toBe(9);
  });

  it('should filter subcategories ignoring case and spaces', async () => {
    const { service } = setup({
      data: { category: expenseCategory },
      subcategories: [
        { id: 's1', categoryId: 'food', name: 'buty' },
        { id: 's2', categoryId: 'food', name: 'bluzy' },
        { id: 's3', categoryId: 'food', name: 'kurtka puchowa' },
      ],
    });

    await vi.waitFor(() => {
      expect(service.subcategories.status()).toBe('resolved');
    });

    expect(service.filteredSubcategories().map((s) => s.name)).toEqual([
      'buty',
      'bluzy',
      'kurtka puchowa',
    ]);

    service.formModel.update((m) => ({ ...m, subcategory: 'kurtkap' }));
    expect(service.filteredSubcategories().map((s) => s.name)).toEqual(['kurtka puchowa']);

    service.formModel.update((m) => ({ ...m, subcategory: 'UZ' }));
    expect(service.filteredSubcategories().map((s) => s.name)).toEqual(['bluzy']);
  });

  it('should clear subcategory when selecting a category and toggle subcategory chip', () => {
    const { service } = setup({ data: { category: expenseCategory } });

    service.selectSubcategoryChip('Biedronka');
    expect(service.formModel().subcategory).toBe('Biedronka');

    service.selectSubcategoryChip('Biedronka');
    expect(service.formModel().subcategory).toBe('');

    service.selectSubcategoryChip('Lidl');
    service.selectCategory(incomeCategory);
    expect(service.selectedCategory()).toEqual(incomeCategory);
    expect(service.selectedType()).toBe('income');
    expect(service.formModel().subcategory).toBe('');
  });

  it('should validate amount, date, and recurringDayOfMonth with Signal Forms', () => {
    const { service } = setup({ data: { category: expenseCategory } });

    service.formModel.update((m) => ({ ...m, amount: 0 }));
    expect(service.transactionForm.amount().invalid()).toBe(true);
    expect(service.canSave()).toBe(false);

    service.formModel.update((m) => ({ ...m, amount: 50 }));
    expect(service.transactionForm.amount().valid()).toBe(true);
    expect(service.canSave()).toBe(true);

    service.formModel.update((m) => ({ ...m, selectedDate: new Date('invalid') }));
    expect(service.transactionForm.selectedDate().invalid()).toBe(true);
    expect(service.canSave()).toBe(false);

    service.formModel.update((m) => ({ ...m, selectedDate: new Date(2026, 7, 15) }));
    expect(service.canSave()).toBe(true);

    service.formModel.update((m) => ({
      ...m,
      isRecurring: true,
      recurringDayOfMonth: 12.5,
    }));
    expect(service.transactionForm.recurringDayOfMonth().invalid()).toBe(true);
    expect(service.canSave()).toBe(false);

    service.formModel.update((m) => ({ ...m, isRecurring: false }));
    expect(service.transactionForm.recurringDayOfMonth().hidden()).toBe(true);
    expect(service.canSave()).toBe(true);
  });

  it('should track dirty state in edit mode across fields and revert cleanly', () => {
    const tx: Transaction = {
      id: 'tx-1',
      amount: -42.5,
      date: new Date(2026, 7, 15, 12, 0, 0).toISOString(),
      categoryId: 'food',
      accountId: 'default',
      comment: 'Lunch',
    };
    const { service } = setup({ data: { category: expenseCategory, transaction: tx } });

    expect(service.isDirty()).toBe(false);

    service.formModel.update((m) => ({ ...m, comment: '  Lunch  ' }));
    expect(service.isDirty()).toBe(false);

    service.formModel.update((m) => ({ ...m, amount: 99 }));
    expect(service.isDirty()).toBe(true);

    service.formModel.update((m) => ({ ...m, amount: 42.5 }));
    expect(service.isDirty()).toBe(false);

    service.formModel.update((m) => ({ ...m, selectedDate: new Date(2026, 7, 14) }));
    expect(service.isDirty()).toBe(true);
  });

  it('should return null on save when form cannot save', async () => {
    const { service, upsertSpy } = setup({ data: { category: expenseCategory } });

    const result = await service.save();
    expect(result).toBeNull();
    expect(upsertSpy).not.toHaveBeenCalled();
  });

  it('should upsert trimmed subcategory and return signed result on save', async () => {
    const { service, upsertSpy } = setup({ data: { category: expenseCategory } });

    service.formModel.update((m) => ({
      ...m,
      amount: 42.5,
      subcategory: '  Naprawa  ',
      comment: 'Serwis',
    }));

    const expenseResult = await service.save();
    expect(upsertSpy).toHaveBeenCalledWith('food', 'Naprawa');
    expect(expenseResult).toEqual(
      expect.objectContaining({
        categoryId: 'food',
        amount: -42.5,
        type: 'expense',
        subcategory: 'Naprawa',
        comment: 'Serwis',
        accountId: 'default',
      }),
    );

    service.selectCategory(incomeCategory);
    service.formModel.update((m) => ({ ...m, amount: 150 }));
    const incomeResult = await service.save();
    expect(incomeResult).toEqual(
      expect.objectContaining({
        categoryId: 'income',
        amount: 150,
        type: 'income',
      }),
    );
  });
});
