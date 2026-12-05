import { computed, inject, resource, Service } from '@angular/core';
import { injectSyncVersion } from '@data-access-sync';
import { Transaction } from '../model/transaction.type';
import { TransactionStore } from './transaction-store';

/**
 * Domain facade for transactions (Single Source of Truth via `resource()`).
 * Delegates persistence to `TransactionStore` (IndexedDB / Dexie + SyncQueue).
 */
@Service()
export class TransactionService {
  private readonly transactionStore = inject(TransactionStore);
  private readonly syncVersion = injectSyncVersion();

  public readonly transactionsResource = resource<Transaction[], number>({
    params: () => this.syncVersion(),
    loader: async () => this.transactionStore.getTransactionsAsync(),
  });

  public readonly transactions = computed<Transaction[]>(
    () => this.transactionsResource.value() ?? [],
  );

  public readonly transactionsCount = computed<number>(() => this.transactions().length);

  public readonly loading = computed<boolean>(() =>
    ['loading', 'reloading'].includes(this.transactionsResource.status()),
  );

  public readonly initialized = computed<boolean>(() => {
    const status = this.transactionsResource.status();
    return (
      status === 'resolved' || status === 'error' || status === 'reloading' || status === 'local'
    );
  });

  public readonly error = computed<unknown>(() => this.transactionsResource.error());

  public reload(): void {
    this.transactionsResource.reload();
  }

  public async getTransactionsAsync(): Promise<Transaction[]> {
    return this.transactionStore.getTransactionsAsync();
  }

  public async setTransactionsAsync(transactions: Transaction[]): Promise<Transaction[]> {
    const persisted = await this.transactionStore.setTransactionsAsync(transactions);
    this.transactionsResource.set(persisted);
    return persisted;
  }

  public async deleteTransactionAsync(id: string): Promise<void> {
    await this.transactionStore.deleteTransactionAsync(id);
    this.applyOrReload((list) => list.filter((t) => t.id !== id));
  }

  public async addTransactionAsync(transaction: Transaction): Promise<Transaction> {
    const saved = await this.transactionStore.addTransactionAsync(transaction);
    this.applyOrReload((list) => [...list, saved]);
    return saved;
  }

  public async editTransactionAsync(transaction: Transaction): Promise<Transaction> {
    const updated = await this.transactionStore.updateTransactionAsync(transaction);
    this.applyOrReload((list) => list.map((t) => (t.id === updated.id ? updated : t)));
    return updated;
  }

  private applyOrReload(updater: (current: Transaction[]) => Transaction[]): void {
    const status = this.transactionsResource.status();
    if (status === 'resolved' || status === 'local') {
      this.transactionsResource.update((current) => updater(current ?? []));
      return;
    }
    this.transactionsResource.reload();
  }
}
