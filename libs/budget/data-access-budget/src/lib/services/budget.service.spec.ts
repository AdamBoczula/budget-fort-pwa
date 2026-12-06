// spec: docs/specs/budget/planowanie-budzetu.md

import { TestBed } from '@angular/core/testing';
import { LocalDbService, BUDGET_DB_TOKEN } from 'local-db';
import { BudgetService } from './budget.service';
import type { Budget } from '../model/budget.type';

function createMockTable() {
  const store: Budget[] = [];
  return {
    get: vi.fn(async (id: number | string) => store.find((b) => b.id === id) ?? undefined),
    put: vi.fn(async (item: Budget) => {
      const idx = store.findIndex((b) => b.id === item.id);
      if (idx >= 0) {
        store[idx] = { ...item };
      } else {
        store.push({ ...item });
      }
      return item.id;
    }),
    toArray: vi.fn(async () => [...store]),
    _store: store,
  } satisfies Record<string, unknown>;
}

describe('BudgetService', () => {
  let service: BudgetService;
  let mockTable: ReturnType<typeof createMockTable>;

  beforeEach(() => {
    mockTable = createMockTable();

    TestBed.configureTestingModule({
      providers: [
        BudgetService,
        {
          provide: LocalDbService,
          useValue: { getTable: () => mockTable },
        },
      ],
    });

    service = TestBed.inject(BudgetService);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-1
  it('should save a budget (upsert with id=1) and return DomainResult', async () => {
    const result = await service.saveBudget(5000);

    expect(result.ok).toBe(true);
    const budget = mockTable._store[0];
    expect(budget).toBeDefined();
    expect(budget.id).toBe(1);
    expect(budget.amount).toBe(5000);
    expect(budget.updatedAt).toBeTruthy();
    expect(typeof budget.updatedAt).toBe('string');
    if (result.ok) {
      expect(result.data).toEqual(budget);
    }
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-9
  it('should update an existing budget amount', async () => {
    await service.saveBudget(3000);
    await service.saveBudget(6000);

    const budget = mockTable._store[0];
    expect(budget.id).toBe(1);
    expect(budget.amount).toBe(6000);
    expect(mockTable.put).toHaveBeenCalledTimes(2);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-1
  it('should get the budget (id=1)', async () => {
    await service.saveBudget(5000);

    const result = await service.getBudget();
    expect(result).toBeDefined();
    expect(result!.id).toBe(1);
    expect(result!.amount).toBe(5000);
    expect(typeof result!.updatedAt).toBe('string');
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#UC-1
  it('should return undefined when no budget has been saved', async () => {
    const result = await service.getBudget();
    expect(result).toBeUndefined();
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#Edge Case 1
  it('should allow saving a budget with amount = 0', async () => {
    await service.saveBudget(0);

    const budget = mockTable._store[0];
    expect(budget.amount).toBe(0);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#Edge Case 7
  it('should accept amounts with decimal places', async () => {
    await service.saveBudget(1234.56);

    const budget = mockTable._store[0];
    expect(budget.amount).toBe(1234.56);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-3
  it('should save and retrieve month-scoped budgets independently from legacy singleton', async () => {
    await service.saveBudget(4000);
    await service.saveBudget(5500, '2027-01');

    const legacy = await service.getBudget();
    const jan = await service.getBudget('2027-01');

    expect(legacy?.amount).toBe(4000);
    expect(jan?.id).toBe('2027-01');
    expect(jan?.month).toBe('2027-01');
    expect(jan?.amount).toBe(5500);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-5
  it('should fall back to legacy singleton for current month when no monthly record exists', async () => {
    await service.saveBudget(4200);
    const now = new Date();
    const curKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const result = await service.getBudget(curKey);
    expect(result?.amount).toBe(4200);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-3
  it('should not fall back to legacy singleton for unplanned future month', async () => {
    await service.saveBudget(4200);
    const now = new Date();
    const nextYear = now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear();
    const nextMonth = now.getMonth() === 11 ? 0 : now.getMonth() + 1;
    const nextKey = `${nextYear}-${String(nextMonth + 1).padStart(2, '0')}`;

    const result = await service.getBudget(nextKey);
    expect(result).toBeUndefined();
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-5
  it('should not leak legacy singleton into a later month when an earlier monthly budget exists', async () => {
    await service.saveBudget(4200);
    await service.saveBudget(3500, '2026-01');

    const feb = await service.getBudget('2026-02');
    expect(feb).toBeUndefined();
  });

  it('should return VALIDATION_ERROR for negative amount or invalid month key', async () => {
    const negRes = await service.saveBudget(-100);
    expect(negRes).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'amount' }),
    });

    const badMonth = await service.saveBudget(1000, '2026-13');
    expect(badMonth).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'month' }),
    });
  });
});
