import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SyncState } from '@data-access-sync';
import { Category } from '../model/category.type';
import { CategoryService } from '../category/category.service';
import { Transaction } from '../model/transaction.type';
import { TransactionStore } from './transaction-store';
import { TransactionService } from './transaction.service';

describe('TransactionService', () => {
  let service: TransactionService;
  let syncVersionSignal: ReturnType<typeof signal<number>>;
  let storeMock: {
    getTransactionsAsync: ReturnType<typeof vi.fn>;
    setTransactionsAsync: ReturnType<typeof vi.fn>;
    addTransactionAsync: ReturnType<typeof vi.fn>;
    updateTransactionAsync: ReturnType<typeof vi.fn>;
    deleteTransactionAsync: ReturnType<typeof vi.fn>;
  };
  let categoryServiceMock: {
    getCategoriesAsync: ReturnType<typeof vi.fn>;
  };

  const sampleCategories: Category[] = [
    {
      id: 'food',
      name: 'Jedzenie',
      colorHex: '#16A34A',
      icon: 'restaurant',
      sortOrder: 10,
      isHidden: false,
      createdAt: '2026-08-01T00:00:00.000Z',
      updatedAt: '2026-08-01T00:00:00.000Z',
      transactionType: 'expense',
    },
    {
      id: 'income',
      name: 'Zarobek',
      colorHex: '#10B981',
      icon: 'savings',
      sortOrder: 5,
      isHidden: false,
      createdAt: '2026-08-01T00:00:00.000Z',
      updatedAt: '2026-08-01T00:00:00.000Z',
      transactionType: 'income',
    },
  ];

  const sampleTransaction: Transaction = {
    id: 'tx-1',
    amount: -42.5,
    date: '2026-08-01T12:00:00.000Z',
    categoryId: 'food',
    accountId: 'default',
    comment: 'Test transaction',
  };

  const sampleTransactions: Transaction[] = [
    sampleTransaction,
    {
      id: 'tx-2',
      amount: 100,
      date: '2026-08-02T12:00:00.000Z',
      categoryId: 'income',
      accountId: 'default',
    },
  ];

  beforeEach(() => {
    syncVersionSignal = signal(0);
    storeMock = {
      getTransactionsAsync: vi.fn().mockResolvedValue([...sampleTransactions]),
      setTransactionsAsync: vi.fn(async (txs: Transaction[]) => txs),
      addTransactionAsync: vi.fn(async (tx: Transaction) => tx),
      updateTransactionAsync: vi.fn(async (tx: Transaction) => tx),
      deleteTransactionAsync: vi.fn().mockResolvedValue(undefined),
    };

    categoryServiceMock = {
      getCategoriesAsync: vi.fn().mockResolvedValue([...sampleCategories]),
    };

    TestBed.configureTestingModule({
      providers: [
        TransactionService,
        { provide: TransactionStore, useValue: storeMock },
        { provide: CategoryService, useValue: categoryServiceMock },
        { provide: SyncState, useValue: { syncVersion: syncVersionSignal.asReadonly() } },
      ],
    });

    service = TestBed.inject(TransactionService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should load transactions via transactionsResource', async () => {
    await vi.waitFor(() => {
      expect(service.transactionsResource.status()).toBe('resolved');
    });

    expect(service.transactions()).toEqual(sampleTransactions);
    expect(service.transactionsCount()).toBe(2);
    expect(service.initialized()).toBe(true);
    expect(service.loading()).toBe(false);
    expect(service.error()).toBeUndefined();
  });

  it('should return empty array when no transactions exist', async () => {
    storeMock.getTransactionsAsync.mockResolvedValueOnce([]);
    service.reload();
    TestBed.tick();

    await vi.waitFor(() => {
      expect(service.transactionsResource.status()).toBe('resolved');
    });

    expect(service.transactions()).toEqual([]);
    expect(service.transactionsCount()).toBe(0);
  });

  it('should reload transactionsResource when SyncState.syncVersion changes', async () => {
    await vi.waitFor(() => {
      expect(service.transactionsResource.status()).toBe('resolved');
    });
    expect(storeMock.getTransactionsAsync).toHaveBeenCalledTimes(1);

    const syncedTx: Transaction = {
      id: 'tx-synced',
      amount: -15,
      date: '2026-08-03T12:00:00.000Z',
      categoryId: 'food',
      accountId: 'default',
    };
    storeMock.getTransactionsAsync.mockResolvedValueOnce([...sampleTransactions, syncedTx]);

    syncVersionSignal.update((v) => v + 1);
    TestBed.tick();

    await vi.waitFor(() => {
      expect(storeMock.getTransactionsAsync).toHaveBeenCalledTimes(2);
      expect(service.transactionsResource.status()).toBe('resolved');
    });
    expect(service.transactionsCount()).toBe(3);
  });

  it('should add transaction and append to resource state', async () => {
    await vi.waitFor(() => {
      expect(service.transactionsResource.status()).toBe('resolved');
    });

    const newTx: Transaction = {
      id: 'tx-3',
      amount: -10,
      date: '2026-08-04T12:00:00.000Z',
      categoryId: 'food',
      accountId: 'default',
    };
    const result = await service.addTransactionAsync(newTx);

    expect(result).toEqual(newTx);
    expect(service.transactions()).toContainEqual(newTx);
    expect(service.transactionsCount()).toBe(3);
  });

  it('should edit transaction and update resource state', async () => {
    await vi.waitFor(() => {
      expect(service.transactionsResource.status()).toBe('resolved');
    });

    const updatedTx: Transaction = { ...sampleTransaction, amount: -99 };
    const result = await service.editTransactionAsync(updatedTx);

    expect(result).toEqual(updatedTx);
    expect(service.transactions().find((t) => t.id === 'tx-1')?.amount).toBe(-99);
  });

  it('should delete transaction and remove from resource state', async () => {
    await vi.waitFor(() => {
      expect(service.transactionsResource.status()).toBe('resolved');
    });

    await service.deleteTransactionAsync('tx-1');

    expect(storeMock.deleteTransactionAsync).toHaveBeenCalledWith('tx-1');
    expect(service.transactionsCount()).toBe(1);
    expect(service.transactions().some((t) => t.id === 'tx-1')).toBe(false);
  });

  it('should set transactions and replace resource state', async () => {
    const replacement = [sampleTransaction];
    const result = await service.setTransactionsAsync(replacement);

    expect(result).toEqual(replacement);
    expect(service.transactions()).toEqual(replacement);
  });

  it('should validate, normalize, persist, and return DomainResult on createTransaction', async () => {
    await vi.waitFor(() => {
      expect(service.transactionsResource.status()).toBe('resolved');
    });

    const result = await service.createTransaction({
      amount: 33.345,
      categoryId: 'food',
      date: '2026-12-06',
      comment: '  Obiad  ',
    });

    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.amount).toBe(-33.35);
      expect(result.data.date).toBe('2026-12-06T12:00:00.000Z');
      expect(result.data.comment).toBe('Obiad');
      expect(result.data.id).toBeTruthy();
      expect(service.transactions()).toContainEqual(result.data);
    }
  });

  it('should return CATEGORY_NOT_FOUND, VALIDATION_ERROR, and PERSISTENCE_ERROR from createTransaction', async () => {
    const missingCat = await service.createTransaction({ amount: 50, categoryId: 'missing' });
    expect(missingCat).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'CATEGORY_NOT_FOUND', field: 'categoryId' }),
    });
    expect(storeMock.addTransactionAsync).not.toHaveBeenCalled();

    const invalidAmount = await service.createTransaction({ amount: 0, categoryId: 'food' });
    expect(invalidAmount).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'amount' }),
    });

    const invalidDate = await service.createTransaction({
      amount: 10,
      categoryId: 'food',
      date: '2026-02-31',
    });
    expect(invalidDate).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'date' }),
    });

    storeMock.addTransactionAsync.mockRejectedValueOnce(new Error('DB write error'));
    const persistenceErr = await service.createTransaction({ amount: 25, categoryId: 'food' });
    expect(persistenceErr).toEqual({
      ok: false,
      error: { code: 'PERSISTENCE_ERROR', message: 'DB write error' },
    });
  });

  it('should validate and update transaction via updateTransaction', async () => {
    await vi.waitFor(() => {
      expect(service.transactionsResource.status()).toBe('resolved');
    });

    const missingId = await service.updateTransaction({
      id: '   ',
      amount: 10,
      categoryId: 'food',
    });
    expect(missingId).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'id' }),
    });

    const updated = await service.updateTransaction({
      id: 'tx-1',
      amount: 120.5,
      categoryId: 'food',
      date: '2026-12-06',
    });
    expect(updated.ok).toBe(true);
    if (updated.ok) {
      expect(updated.data.amount).toBe(-120.5);
      expect(service.transactions().find((t) => t.id === 'tx-1')?.amount).toBe(-120.5);
    }
  });

  it('should validate and delete transaction via deleteTransaction', async () => {
    await vi.waitFor(() => {
      expect(service.transactionsResource.status()).toBe('resolved');
    });

    const invalid = await service.deleteTransaction('');
    expect(invalid.ok).toBe(false);

    const deleted = await service.deleteTransaction('tx-1');
    expect(deleted).toEqual({ ok: true, data: { id: 'tx-1' } });
    expect(service.transactions().some((t) => t.id === 'tx-1')).toBe(false);

    storeMock.deleteTransactionAsync.mockRejectedValueOnce(new Error('Delete failed'));
    const failed = await service.deleteTransaction('tx-2');
    expect(failed).toEqual({
      ok: false,
      error: { code: 'PERSISTENCE_ERROR', message: 'Delete failed' },
    });
  });
});
