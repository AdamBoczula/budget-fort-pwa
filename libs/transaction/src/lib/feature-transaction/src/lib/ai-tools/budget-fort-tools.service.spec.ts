import { TestBed } from '@angular/core/testing';
import { CurrencyService } from '@currency';
import { AuthService } from '@data-access-auth';
import { BudgetService, CategoryBudgetService } from '@data-access-budget';
import { SyncState } from '@data-access-sync';
import {
  Category,
  CategoryService,
  domainErr,
  domainOk,
  SubcategoryService,
  Transaction,
  TransactionService,
} from '@data-access-transaction';
import { BudgetFortToolsService } from './budget-fort-tools.service';

const CATEGORIES: Category[] = [
  {
    id: 'food',
    name: 'Jedzenie',
    colorHex: '#16A34A',
    icon: 'restaurant',
    sortOrder: 10,
    isHidden: false,
    transactionType: 'expense',
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  },
  {
    id: 'salary',
    name: 'Zarobek',
    colorHex: '#10B981',
    icon: 'savings',
    sortOrder: 5,
    isHidden: false,
    transactionType: 'income',
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  },
  {
    id: 'hidden-cat',
    name: 'Ukryta',
    colorHex: '#6B7280',
    icon: 'block',
    sortOrder: 90,
    isHidden: true,
    transactionType: 'expense',
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  },
];

const TRANSACTIONS: Transaction[] = [
  {
    id: 'tx-1',
    amount: -120.5,
    date: '2026-12-03T12:00:00.000Z',
    categoryId: 'food',
    accountId: 'default',
  },
  {
    id: 'tx-2',
    amount: 5000,
    date: '2026-12-01T12:00:00.000Z',
    categoryId: 'salary',
    accountId: 'default',
  },
  {
    id: 'tx-other-month',
    amount: -999,
    date: '2026-11-15T12:00:00.000Z',
    categoryId: 'food',
    accountId: 'default',
  },
];

describe('BudgetFortToolsService', () => {
  let service: BudgetFortToolsService;
  let categoryServiceMock: {
    getCategoriesAsync: ReturnType<typeof vi.fn>;
    createCategory: ReturnType<typeof vi.fn>;
  };
  let transactionServiceMock: {
    getTransactionsAsync: ReturnType<typeof vi.fn>;
    createTransaction: ReturnType<typeof vi.fn>;
  };
  let subcategoryServiceMock: {
    upsertSubcategoryAsync: ReturnType<typeof vi.fn>;
  };
  let budgetServiceMock: {
    getBudget: ReturnType<typeof vi.fn>;
  };
  let categoryBudgetServiceMock: {
    getByMonth: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    categoryServiceMock = {
      getCategoriesAsync: vi.fn().mockResolvedValue([...CATEGORIES]),
      createCategory: vi.fn(async (input) =>
        domainOk({
          id: 'new-cat',
          name: input.name,
          colorHex: input.colorHex ?? '#16A34A',
          icon: input.icon ?? 'category',
          sortOrder: 20,
          isHidden: false,
          transactionType: input.transactionType ?? 'expense',
          createdAt: '2026-12-06T00:00:00.000Z',
          updatedAt: '2026-12-06T00:00:00.000Z',
        }),
      ),
    };
    transactionServiceMock = {
      getTransactionsAsync: vi.fn().mockResolvedValue([...TRANSACTIONS]),
      createTransaction: vi.fn(async (input) =>
        domainOk({
          id: 'tx-new',
          amount: -Math.abs(input.amount),
          date: '2026-12-06T12:00:00.000Z',
          categoryId: input.categoryId,
          accountId: 'default',
          comment: input.comment,
          subcategory: input.subcategory,
          householdId: input.householdId,
          authorId: input.authorId,
          authorName: input.authorName,
        }),
      ),
    };
    subcategoryServiceMock = {
      upsertSubcategoryAsync: vi
        .fn()
        .mockResolvedValue(domainOk({ id: 'sub-1', categoryId: 'food', name: 'Lunch' })),
    };
    budgetServiceMock = {
      getBudget: vi.fn().mockResolvedValue({
        id: '2026-12',
        month: '2026-12',
        amount: 2000,
        updatedAt: '2026-12-01T00:00:00.000Z',
      }),
    };
    categoryBudgetServiceMock = {
      getByMonth: vi.fn().mockResolvedValue([
        {
          id: '2026-12_food',
          month: '2026-12',
          categoryId: 'food',
          categoryName: 'Jedzenie',
          amount: 100,
          updatedAt: '2026-12-01T00:00:00.000Z',
        },
      ]),
    };

    TestBed.configureTestingModule({
      providers: [
        BudgetFortToolsService,
        { provide: CategoryService, useValue: categoryServiceMock },
        { provide: TransactionService, useValue: transactionServiceMock },
        { provide: SubcategoryService, useValue: subcategoryServiceMock },
        { provide: BudgetService, useValue: budgetServiceMock },
        { provide: CategoryBudgetService, useValue: categoryBudgetServiceMock },
        { provide: CurrencyService, useValue: { currentCurrency: () => 'PLN' } },
        {
          provide: AuthService,
          useValue: {
            currentUser: () => ({ uid: 'u-1', displayName: 'Adam', email: 'a@b.pl' }),
          },
        },
        { provide: SyncState, useValue: { householdId: () => 'hh-1' } },
      ],
    });

    service = TestBed.inject(BudgetFortToolsService);
  });

  it('should expose all 4 tool definitions with JSON schemas and annotations', () => {
    const defs = service.getToolDefinitions();
    expect(defs.map((d) => d.name)).toEqual([
      'list_categories',
      'create_category',
      'add_transaction',
      'get_budget_summary',
    ]);
    expect(defs.every((d) => d.inputSchema.type === 'object')).toBe(true);
    expect(service.getTool('list_categories')?.annotations.readOnlyHint).toBe(true);
    expect(service.getTool('add_transaction')?.annotations.readOnlyHint).toBe(false);
  });

  it('should return NOT_FOUND for unknown tool and VALIDATION_ERROR when aborted', async () => {
    const unknown = await service.executeTool('missing_tool');
    expect(unknown).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'NOT_FOUND' }),
    });

    const controller = new AbortController();
    controller.abort();
    const aborted = await service.executeTool('list_categories', {}, controller.signal);
    expect(aborted).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'VALIDATION_ERROR' }),
    });
  });

  it('should execute list_categories with optional filtering', async () => {
    const visibleOnly = await service.executeTool('list_categories');
    expect(visibleOnly.ok).toBe(true);
    if (visibleOnly.ok) {
      expect(visibleOnly.data).toEqual({
        count: 2,
        categories: expect.arrayContaining([
          expect.objectContaining({ id: 'food' }),
          expect.objectContaining({ id: 'salary' }),
        ]),
      });
    }

    const withHidden = await service.executeTool('list_categories', {
      transactionType: 'expense',
      includeHidden: true,
    });
    expect(withHidden.ok).toBe(true);
    if (withHidden.ok) {
      expect((withHidden.data as { count: number }).count).toBe(2);
    }
  });

  it('should execute create_category and propagate domain errors', async () => {
    const invalidName = await service.executeTool('create_category', { name: 123 });
    expect(invalidName.ok).toBe(false);

    const created = await service.executeTool('create_category', {
      name: 'Kawa',
      transactionType: 'expense',
      colorHex: '#16A34A',
      icon: 'coffee',
    });
    expect(created.ok).toBe(true);
    expect(categoryServiceMock.createCategory).toHaveBeenCalledWith({
      name: 'Kawa',
      transactionType: 'expense',
      colorHex: '#16A34A',
      icon: 'coffee',
    });

    categoryServiceMock.createCategory.mockResolvedValueOnce(
      domainErr('DUPLICATE_CATEGORY', 'Already exists'),
    );
    const dup = await service.executeTool('create_category', { name: 'Jedzenie' });
    expect(dup).toEqual({
      ok: false,
      error: { code: 'DUPLICATE_CATEGORY', message: 'Already exists' },
    });
  });

  it('should execute add_transaction, attach household/author, and upsert subcategory', async () => {
    const badAmount = await service.executeTool('add_transaction', {
      amount: '42',
      categoryId: 'food',
    });
    expect(badAmount.ok).toBe(false);

    const added = await service.executeTool('add_transaction', {
      amount: 45,
      categoryId: 'food',
      comment: 'Obiad',
      subcategory: 'Lunch',
    });

    expect(added.ok).toBe(true);
    expect(transactionServiceMock.createTransaction).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 45,
        categoryId: 'food',
        comment: 'Obiad',
        subcategory: 'Lunch',
        householdId: 'hh-1',
        authorId: 'u-1',
        authorName: 'Adam',
      }),
    );
    expect(subcategoryServiceMock.upsertSubcategoryAsync).toHaveBeenCalledWith('food', 'Lunch');
  });

  it('should execute get_budget_summary with monthly totals and per-category breakdown', async () => {
    const badMonth = await service.executeTool('get_budget_summary', { month: '2026-13' });
    expect(badMonth.ok).toBe(false);

    const summary = await service.executeTool('get_budget_summary', { month: '2026-12' });
    expect(summary).toEqual({
      ok: true,
      data: {
        month: '2026-12',
        currency: 'PLN',
        totalExpenses: 120.5,
        totalIncome: 5000,
        netBalance: 4879.5,
        overallBudgetLimit: 2000,
        remainingBudget: 1879.5,
        categories: [
          {
            categoryId: 'food',
            categoryName: 'Jedzenie',
            spent: 120.5,
            limit: 100,
            remaining: -20.5,
            isOverLimit: true,
          },
          {
            categoryId: 'hidden-cat',
            categoryName: 'Ukryta',
            spent: 0,
            limit: 0,
            remaining: 0,
            isOverLimit: false,
          },
        ],
      },
    });
  });
});
