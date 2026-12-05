import { TestBed } from '@angular/core/testing';
import {
  CategoryService,
  MOCK_PL_CATEGORIES,
  RecurringTransactionGeneratorService,
} from '@data-access-transaction';
import { initializeCategoriesFactory } from './category-initializer';

describe('categoryInitializer', () => {
  let seedCategoriesSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    seedCategoriesSpy = vi.fn().mockResolvedValue(true);

    TestBed.configureTestingModule({
      providers: [
        {
          provide: CategoryService,
          useValue: {
            seedCategoriesIfEmpty: seedCategoriesSpy,
          },
        },
      ],
    });
  });

  it('should seed the default categories', async () => {
    const categoryService = TestBed.inject(CategoryService);

    await initializeCategoriesFactory(categoryService)();

    expect(seedCategoriesSpy).toHaveBeenCalledOnce();
    expect(seedCategoriesSpy).toHaveBeenCalledWith(MOCK_PL_CATEGORIES);
  });

  it('should return a promise that resolves after seeding', async () => {
    const categoryService = TestBed.inject(CategoryService);

    await expect(initializeCategoriesFactory(categoryService)()).resolves.toBeUndefined();
  });

  it('should log a warning without rejecting when seeding fails', async () => {
    const error = new Error('Seeding failed');
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    seedCategoriesSpy.mockRejectedValue(error);
    const categoryService = TestBed.inject(CategoryService);

    await expect(initializeCategoriesFactory(categoryService)()).resolves.toBeUndefined();
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Failed to seed categories'),
      error,
    );

    warnSpy.mockRestore();
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-2
  it('should call generatePendingTransactions on startup if recurringGenerator is provided', async () => {
    const categoryService = TestBed.inject(CategoryService);
    const mockRecurringGen = {
      generatePendingTransactions: vi.fn().mockResolvedValue([]),
    };

    await initializeCategoriesFactory(
      categoryService,
      mockRecurringGen as unknown as RecurringTransactionGeneratorService,
    )();

    expect(mockRecurringGen.generatePendingTransactions).toHaveBeenCalledOnce();
  });
});
