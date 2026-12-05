// spec: docs/specs/transaction/recurring-transactions.md
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SyncState } from '@data-access-sync';
import { RecurringRuleService } from './recurring-rule.service';
import { RecurringRuleStore } from './recurring-rule-store';
import { RecurringTransactionRule } from '../model/recurring-rule.type';

describe('RecurringRuleService', () => {
  let service: RecurringRuleService;
  let syncVersionSignal: ReturnType<typeof signal<number>>;
  let ruleStoreMock: {
    getRulesAsync: ReturnType<typeof vi.fn>;
    addRuleAsync: ReturnType<typeof vi.fn>;
    updateRuleAsync: ReturnType<typeof vi.fn>;
    deleteRuleAsync: ReturnType<typeof vi.fn>;
  };
  let mockRules: RecurringTransactionRule[];

  beforeEach(() => {
    syncVersionSignal = signal(0);
    mockRules = [
      {
        id: 'r1',
        amount: 100,
        categoryId: 'cat1',
        accountId: 'acc1',
        dayOfMonth: 1,
        startDate: '2026-11-01',
        lastGeneratedMonth: '2026-11',
        isActive: true,
        updatedAt: '2026-11-01T00:00:00.000Z',
      },
      {
        id: 'r2',
        amount: 250,
        categoryId: 'cat2',
        accountId: 'acc1',
        dayOfMonth: 10,
        startDate: '2026-11-10',
        lastGeneratedMonth: '2026-11',
        isActive: false, // Inactive
        updatedAt: '2026-11-10T00:00:00.000Z',
      },
    ];

    ruleStoreMock = {
      getRulesAsync: vi.fn(async () => [...mockRules]),
      addRuleAsync: vi.fn(async (rule: RecurringTransactionRule) => {
        mockRules.push(rule);
        return rule;
      }),
      updateRuleAsync: vi.fn(async (rule: RecurringTransactionRule) => {
        const idx = mockRules.findIndex((r) => r.id === rule.id);
        if (idx >= 0) {
          mockRules[idx] = rule;
        }
        return rule;
      }),
      deleteRuleAsync: vi.fn(async (id: string) => {
        mockRules = mockRules.filter((r) => r.id !== id);
      }),
    };

    TestBed.configureTestingModule({
      providers: [
        RecurringRuleService,
        { provide: RecurringRuleStore, useValue: ruleStoreMock },
        { provide: SyncState, useValue: { syncVersion: syncVersionSignal.asReadonly() } },
      ],
    });

    service = TestBed.inject(RecurringRuleService);
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  it('should load rules via rulesResource and calculate totalMonthlyAmount for active rules only', async () => {
    await vi.waitFor(() => {
      expect(service.rulesResource.status()).toBe('resolved');
    });
    // Only r1 is active (100 PLN), r2 is inactive (250 PLN)
    expect(service.rules().length).toBe(2);
    expect(service.totalMonthlyAmount()).toBe(100);
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  it('should toggle rule active state and recalculate totalMonthlyAmount', async () => {
    await service.getRulesAsync();
    await service.toggleRuleActiveAsync('r2');

    expect(service.rules().find((r) => r.id === 'r2')?.isActive).toBe(true);
    expect(service.totalMonthlyAmount()).toBe(350);
  });

  it('should add, update, and delete rules while keeping rules signal in sync', async () => {
    await vi.waitFor(() => {
      expect(service.rulesResource.status()).toBe('resolved');
    });

    const newRule: RecurringTransactionRule = {
      id: 'r3',
      amount: 50,
      categoryId: 'cat1',
      accountId: 'acc1',
      dayOfMonth: 15,
      startDate: '2026-12-01',
      isActive: true,
      updatedAt: '2026-12-01T00:00:00.000Z',
    };

    await service.addRuleAsync(newRule);
    expect(service.totalMonthlyAmount()).toBe(150);

    await service.updateRuleAsync({ ...newRule, amount: 75 });
    expect(service.totalMonthlyAmount()).toBe(175);

    await service.deleteRuleAsync('r3');
    expect(service.totalMonthlyAmount()).toBe(100);
  });

  it('should reload rulesResource when SyncState.syncVersion changes', async () => {
    await vi.waitFor(() => {
      expect(service.rulesResource.status()).toBe('resolved');
    });
    expect(ruleStoreMock.getRulesAsync).toHaveBeenCalledTimes(1);

    syncVersionSignal.update((v) => v + 1);
    TestBed.tick();

    await vi.waitFor(() => {
      expect(ruleStoreMock.getRulesAsync).toHaveBeenCalledTimes(2);
    });
  });
});
