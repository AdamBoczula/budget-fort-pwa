import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SyncState } from '@data-access-sync';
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

    TestBed.configureTestingModule({
      providers: [
        TransactionService,
        { provide: TransactionStore, useValue: storeMock },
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
});
