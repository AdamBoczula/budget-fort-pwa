// spec: docs/specs/budget/planowanie-budzetu.md

import { TestBed } from '@angular/core/testing';
import { LocalDbService, CATEGORY_BUDGET_DB_TOKEN } from 'local-db';
import { CategoryBudgetService } from './category-budget.service';
import type { CategoryBudget } from '../model/category-budget.type';

function createMockTable() {
  const store: CategoryBudget[] = [];

  const whereMock = {
    equals: vi.fn().mockReturnThis(),
    first: vi.fn(async () => undefined),
    _currentCategoryId: undefined as string | undefined,
  };

  // When equals is called, update first() to return the matching record
  whereMock.equals.mockImplementation((value: string) => {
    whereMock._currentCategoryId = value;
    whereMock.first.mockImplementation(
      async () => store.find((cb) => cb.categoryId === value) ?? undefined,
    );
    return whereMock;
  });

  return {
    get: vi.fn(async (id: number | string) => store.find((cb) => cb.id === id) ?? undefined),
    put: vi.fn(async (item: CategoryBudget) => {
      if (item.id === undefined) {
        throw new Error('DataError: Evaluating the object store key path did not yield a value.');
      }
      const idx = store.findIndex((cb) => cb.id === item.id);
      if (idx >= 0) {
        store[idx] = { ...item };
      } else {
        store.push({ ...item });
      }
      return item.id;
    }),
    delete: vi.fn(async (id: number | string) => {
      const idx = store.findIndex((cb) => cb.id === id);
      if (idx >= 0) {
        store.splice(idx, 1);
      }
    }),
    toArray: vi.fn(async () => [...store]),
    where: vi.fn(() => whereMock),
    _store: store,
  } satisfies Record<string, unknown>;
}

describe('CategoryBudgetService', () => {
  let service: CategoryBudgetService;
  let mockTable: ReturnType<typeof createMockTable>;

  beforeEach(() => {
    mockTable = createMockTable();

    TestBed.configureTestingModule({
      providers: [
        CategoryBudgetService,
        {
          provide: LocalDbService,
          useValue: {
            getTable: (token: unknown) =>
              token === CATEGORY_BUDGET_DB_TOKEN ? mockTable : createMockTable(),
          },
        },
      ],
    });

    service = TestBed.inject(CategoryBudgetService);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-2
  it('should save a category budget and return DomainResult', async () => {
    const result = await service.save('cat-1', 'Jedzenie', 1500);

    expect(result.ok).toBe(true);
    expect(mockTable._store.length).toBe(1);
    const saved = mockTable._store[0];
    expect(saved.categoryId).toBe('cat-1');
    expect(saved.categoryName).toBe('Jedzenie');
    expect(saved.amount).toBe(1500);
    expect(saved.updatedAt).toBeTruthy();
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-2
  it('should update existing category budget when saving same categoryId', async () => {
    await service.save('cat-1', 'Jedzenie', 1500);
    await service.save('cat-1', 'Jedzenie', 2000);

    expect(mockTable._store.length).toBe(1);
    expect(mockTable._store[0].amount).toBe(2000);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-11
  it('should get all category budgets', async () => {
    await service.save('cat-1', 'Jedzenie', 1500);
    await service.save('cat-2', 'Transport', 500);

    const all = await service.getAll();
    expect(all.length).toBe(2);
    expect(all.map((cb) => cb.categoryName)).toContain('Jedzenie');
    expect(all.map((cb) => cb.categoryName)).toContain('Transport');
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-7
  it('should return empty array when no category budgets exist', async () => {
    const all = await service.getAll();
    expect(all).toEqual([]);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-10
  it('should delete a category budget by id', async () => {
    await service.save('cat-fun', 'Rozrywka', 500);
    const allBefore = await service.getAll();
    const id = allBefore[0].id!;

    await service.delete(id);
    expect(mockTable._store.length).toBe(0);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-10
  it('should delete a category budget by categoryId', async () => {
    await service.save('cat-fun', 'Rozrywka', 500);

    await service.deleteByCategoryId('cat-fun');
    expect(mockTable._store.length).toBe(0);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-3
  it('should save, retrieve, and delete month-scoped category budgets independently', async () => {
    await service.save('cat-1', 'Jedzenie', 1500, '2026-12');
    await service.save('cat-1', 'Jedzenie', 2200, '2027-01');

    const dec = await service.getByMonth('2026-12');
    const jan = await service.getByMonth('2027-01');

    expect(dec.length).toBe(1);
    expect(dec[0].amount).toBe(1500);
    expect(jan.length).toBe(1);
    expect(jan[0].id).toBe('2027-01_cat-1');
    expect(jan[0].amount).toBe(2200);

    await service.deleteByCategoryId('cat-1', '2027-01');
    expect((await service.getByMonth('2026-12')).length).toBe(1);
    expect((await service.getByMonth('2027-01')).length).toBe(0);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-5
  it('should fall back to legacy unscoped limits for current month only when no monthly records exist', async () => {
    await service.save('cat-1', 'Jedzenie', 1500);
    const now = new Date();
    const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const nextYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    const nextMonth = now.getMonth() === 11 ? 0 : now.getMonth() + 1;
    const nextKey = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}`;

    const currentLimits = await service.getByMonth(curKey);
    const nextLimits = await service.getByMonth(nextKey);

    expect(currentLimits.length).toBe(1);
    expect(currentLimits[0].amount).toBe(1500);
    expect(nextLimits).toEqual([]);
  });

  it('should return VALIDATION_ERROR for negative amount or empty categoryId', async () => {
    const negRes = await service.save('cat-1', 'Jedzenie', -50);
    expect(negRes).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'amount' }),
    });

    const emptyCat = await service.save(' ', 'Jedzenie', 500);
    expect(emptyCat).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'categoryId' }),
    });
  });
});
