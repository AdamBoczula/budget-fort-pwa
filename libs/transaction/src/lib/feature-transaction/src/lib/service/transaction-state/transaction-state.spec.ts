import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AuthService } from '@data-access-auth';
import { SyncState } from '@data-access-sync';
import { RecurringRuleService, Transaction, TransactionService } from '@data-access-transaction';

import { TransactionState } from './transaction-state';

describe('TransactionState', () => {
  let service: TransactionState;
  let transactionsSig: ReturnType<typeof signal<Transaction[]>>;
  let statusSig: ReturnType<typeof signal<'idle' | 'loading' | 'resolved' | 'error' | 'reloading'>>;
  let errorSig: ReturnType<typeof signal<unknown>>;

  const mockTransactions: Transaction[] = [
    {
      id: 'tx-1',
      amount: -42.5,
      date: '2026-08-01T12:00:00.000Z',
      categoryId: 'food',
      accountId: 'default',
    },
    {
      id: 'tx-2',
      amount: 100,
      date: '2026-08-02T12:00:00.000Z',
      categoryId: 'income',
      accountId: 'default',
    },
  ];

  let transactionServiceMock: {
    transactionsResource: {
      value: () => Transaction[] | undefined;
      status: () => string;
      error: () => unknown;
      reload: ReturnType<typeof vi.fn>;
    };
    transactions: ReturnType<(typeof signal<Transaction[]>)['asReadonly']>;
    loading: ReturnType<typeof computed<boolean>>;
    initialized: ReturnType<typeof computed<boolean>>;
    error: ReturnType<(typeof signal<unknown>)['asReadonly']>;
    transactionsCount: ReturnType<typeof computed<number>>;
    reload: ReturnType<typeof vi.fn>;
    getTransactionsAsync: ReturnType<typeof vi.fn>;
    addTransactionAsync: ReturnType<typeof vi.fn>;
    editTransactionAsync: ReturnType<typeof vi.fn>;
    deleteTransactionAsync: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    transactionsSig = signal<Transaction[]>([...mockTransactions]);
    statusSig = signal<'idle' | 'loading' | 'resolved' | 'error' | 'reloading'>('resolved');
    errorSig = signal<unknown>(undefined);

    const reloadSpy = vi.fn();
    transactionServiceMock = {
      transactionsResource: {
        value: () => transactionsSig(),
        status: () => statusSig(),
        error: () => errorSig(),
        reload: reloadSpy,
      },
      transactions: transactionsSig.asReadonly(),
      loading: computed(() => ['loading', 'reloading'].includes(statusSig())),
      initialized: computed(() => ['resolved', 'error', 'reloading'].includes(statusSig())),
      error: errorSig.asReadonly(),
      transactionsCount: computed(() => transactionsSig().length),
      reload: reloadSpy,
      getTransactionsAsync: vi.fn().mockResolvedValue(mockTransactions),
      addTransactionAsync: vi.fn(async (tx: Transaction) => {
        transactionsSig.update((list) => [...list, tx]);
        return tx;
      }),
      editTransactionAsync: vi.fn(async (tx: Transaction) => {
        transactionsSig.update((list) => list.map((t) => (t.id === tx.id ? tx : t)));
        return tx;
      }),
      deleteTransactionAsync: vi.fn(async (id: string) => {
        transactionsSig.update((list) => list.filter((t) => t.id !== id));
      }),
    };

    TestBed.configureTestingModule({
      providers: [
        {
          provide: TransactionService,
          useValue: transactionServiceMock,
        },
      ],
    });

    service = TestBed.inject(TransactionState);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should expose empty transactions when service has no loaded transactions yet', () => {
    transactionsSig.set([]);
    expect(service.transactions()).toEqual([]);
    expect(service.transactionsCount()).toBe(0);
    expect(service.balance()).toBe(0);
  });

  it('should reflect transactions from TransactionService after load', () => {
    expect(service.transactionsResource.status()).toBe('resolved');
    expect(service.transactions().length).toBe(2);
    expect(service.transactions()).toEqual(mockTransactions);
    expect(service.transactionsCount()).toBe(2);
  });

  it('should compute balance from transactions after loading', () => {
    // -42.5 + 100 = 57.5
    expect(service.balance()).toBe(57.5);
  });

  it('should group transactions by date after loading', () => {
    const groups = service.groupedTransactions();
    expect(groups.length).toBe(2);
    expect(groups[0].transactions.length).toBeGreaterThan(0);
  });

  it('should delegate addTransaction to TransactionService and update signal state', async () => {
    const newTx: Transaction = {
      id: 'tx-new',
      amount: -20,
      date: new Date().toISOString(),
      categoryId: 'food',
      accountId: 'default',
    };
    await service.addTransaction(newTx);

    expect(transactionServiceMock.addTransactionAsync).toHaveBeenCalledWith(newTx);
    expect(service.transactionsCount()).toBe(3);
  });

  it('should delegate deleteTransaction to TransactionService and update signal state', async () => {
    await service.deleteTransaction('tx-1');

    expect(transactionServiceMock.deleteTransactionAsync).toHaveBeenCalledWith('tx-1');
    expect(service.transactionsCount()).toBe(1);
  });

  it('should delegate editTransaction to TransactionService and update signal state', async () => {
    await service.editTransaction({
      id: 'tx-1',
      amount: -100,
      date: '2026-08-01T12:00:00.000Z',
      categoryId: 'food',
      accountId: 'default',
    });

    expect(transactionServiceMock.editTransactionAsync).toHaveBeenCalledOnce();
    expect(service.transactions().find((t) => t.id === 'tx-1')?.amount).toBe(-100);
  });

  it('should delegate refresh() to TransactionService.reload()', () => {
    service.refresh();
    expect(transactionServiceMock.reload).toHaveBeenCalledOnce();
  });

  it('should set mutationError on addTransaction failure', async () => {
    const failingService = {
      ...transactionServiceMock,
      addTransactionAsync: vi.fn().mockRejectedValue(new Error('DB error')),
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: TransactionService, useValue: failingService }],
    });

    const serviceWithError = TestBed.inject(TransactionState);
    expect(serviceWithError.mutationError()).toBeNull();

    await serviceWithError.addTransaction({
      id: 'tx-fail',
      amount: -20,
      date: new Date().toISOString(),
      categoryId: 'food',
      accountId: 'default',
    });

    expect(serviceWithError.mutationError()).not.toBeNull();
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-1
  it('should create recurring rule and assign recurringRuleId when recurringOptions is enabled', async () => {
    const mockRecurringService = {
      addRuleAsync: vi.fn().mockImplementation(async (rule) => rule),
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: TransactionService, useValue: transactionServiceMock },
        { provide: RecurringRuleService, useValue: mockRecurringService },
      ],
    });

    const stateWithRecurring = TestBed.inject(TransactionState);
    const tx = {
      id: 'tx-new',
      amount: -150,
      date: '2026-11-14T10:00:00.000Z',
      categoryId: 'bills',
      accountId: 'default',
    };

    await stateWithRecurring.addTransaction(tx, { isRecurring: true, dayOfMonth: 5 });

    expect(mockRecurringService.addRuleAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 150,
        categoryId: 'bills',
        dayOfMonth: 5,
        lastGeneratedMonth: '2026-11',
      }),
    );
    expect(tx.recurringRuleId).toBeDefined();
    expect(transactionServiceMock.addTransactionAsync).toHaveBeenCalledWith(tx);
  });

  it('should create recurring rule when editing transaction with recurringOptions enabled', async () => {
    const mockRecurringService = {
      rules: vi.fn().mockReturnValue([]),
      addRuleAsync: vi.fn().mockImplementation(async (rule) => rule),
      updateRuleAsync: vi.fn().mockImplementation(async (rule) => rule),
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: TransactionService, useValue: transactionServiceMock },
        { provide: RecurringRuleService, useValue: mockRecurringService },
      ],
    });

    const stateWithRecurring = TestBed.inject(TransactionState);
    const tx = {
      id: 'tx-edit',
      amount: -80,
      date: '2026-11-14T10:00:00.000Z',
      categoryId: 'bills',
      accountId: 'default',
    };

    await stateWithRecurring.editTransaction(tx, { isRecurring: true, dayOfMonth: 12 });

    expect(mockRecurringService.addRuleAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 80,
        categoryId: 'bills',
        dayOfMonth: 12,
      }),
    );
    expect(tx.recurringRuleId).toBeDefined();
    expect(transactionServiceMock.editTransactionAsync).toHaveBeenCalledWith(tx);
  });

  it('should clear recurringRuleId when editing transaction with recurringOptions disabled', async () => {
    const mockRecurringService = {
      rules: vi.fn().mockReturnValue([]),
      addRuleAsync: vi.fn(),
      updateRuleAsync: vi.fn(),
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: TransactionService, useValue: transactionServiceMock },
        { provide: RecurringRuleService, useValue: mockRecurringService },
      ],
    });

    const stateWithRecurring = TestBed.inject(TransactionState);
    const tx = {
      id: 'tx-edit-off',
      amount: -80,
      date: '2026-11-14T10:00:00.000Z',
      categoryId: 'bills',
      accountId: 'default',
      recurringRuleId: 'rule-1',
    };

    await stateWithRecurring.editTransaction(tx, { isRecurring: false });

    expect(tx.recurringRuleId).toBeUndefined();
    expect(transactionServiceMock.editTransactionAsync).toHaveBeenCalledWith(tx);
  });

  it('should update existing recurring rule when editing transaction that already has recurringRuleId', async () => {
    const existingRule = {
      id: 'rule-1',
      amount: 50,
      categoryId: 'food',
      accountId: 'default',
      dayOfMonth: 5,
      startDate: '2026-10-05',
      lastGeneratedMonth: '2026-11',
      isActive: true,
      updatedAt: '2026-10-05T00:00:00.000Z',
    };
    const mockRecurringService = {
      rules: vi.fn().mockReturnValue([existingRule]),
      addRuleAsync: vi.fn(),
      updateRuleAsync: vi.fn().mockImplementation(async (rule) => rule),
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: TransactionService, useValue: transactionServiceMock },
        { provide: RecurringRuleService, useValue: mockRecurringService },
      ],
    });

    const stateWithRecurring = TestBed.inject(TransactionState);
    const tx = {
      id: 'tx-edit-existing',
      amount: -95,
      date: '2026-11-14T10:00:00.000Z',
      categoryId: 'bills',
      accountId: 'default',
      subcategory: 'Internet',
      comment: 'Fiber',
      recurringRuleId: 'rule-1',
    };

    await stateWithRecurring.editTransaction(tx, { isRecurring: true, dayOfMonth: 20 });

    expect(mockRecurringService.addRuleAsync).not.toHaveBeenCalled();
    expect(mockRecurringService.updateRuleAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'rule-1',
        amount: 95,
        categoryId: 'bills',
        subcategory: 'Internet',
        comment: 'Fiber',
        dayOfMonth: 20,
      }),
    );
    expect(transactionServiceMock.editTransactionAsync).toHaveBeenCalledWith(tx);
  });

  // covers: docs/specs/sync/02-multi-user-household.md#AC-2
  it('should automatically attach authorId, authorName and householdId when adding transaction', async () => {
    const mockAuth = {
      currentUser: vi.fn().mockReturnValue({
        uid: 'user-adam',
        displayName: 'Adam',
        email: 'adam@example.com',
      }),
    };
    const mockSyncState = {
      householdId: vi.fn().mockReturnValue('hh-dom-1'),
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: TransactionService, useValue: transactionServiceMock },
        { provide: AuthService, useValue: mockAuth },
        { provide: SyncState, useValue: mockSyncState },
      ],
    });

    const state = TestBed.inject(TransactionState);
    const tx = {
      id: 'tx-household',
      amount: -45,
      date: '2026-11-14T10:00:00.000Z',
      categoryId: 'groceries',
      accountId: 'default',
    };

    await state.addTransaction(tx);

    expect(transactionServiceMock.addTransactionAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'tx-household',
        authorId: 'user-adam',
        authorName: 'Adam',
        householdId: 'hh-dom-1',
      }),
    );
  });
});
