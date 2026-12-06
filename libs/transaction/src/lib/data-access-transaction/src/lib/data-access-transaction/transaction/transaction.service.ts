import { computed, inject, resource, Service } from '@angular/core';
import { injectSyncVersion } from '@data-access-sync';
import { domainErr, domainOk, toPersistenceError, type DomainResult } from 'local-db';
import { CategoryService } from '../category/category.service';
import { Transaction } from '../model/transaction.type';
import {
  validateAndNormalizeTransactionInput,
  type CreateTransactionInput,
  type UpdateTransactionInput,
} from '../validation/domain-validators';
import { TransactionStore } from './transaction-store';

/**
 * Domain facade for transactions (Single Source of Truth via `resource()`).
 * Delegates persistence to `TransactionStore` (IndexedDB / Dexie + SyncQueue).
 */
@Service()
export class TransactionService {
  private readonly transactionStore = inject(TransactionStore);
  private readonly categoryService = inject(CategoryService, { optional: true });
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

  /**
   * Validates, normalizes, and persists a new transaction, returning a typed DomainResult.
   */
  public async createTransaction(
    input: CreateTransactionInput,
  ): Promise<DomainResult<Transaction>> {
    const categories = this.categoryService ? await this.categoryService.getCategoriesAsync() : [];
    const validated = validateAndNormalizeTransactionInput(input, categories);
    if (!validated.ok) {
      return validated;
    }

    try {
      const saved = await this.transactionStore.addTransactionAsync(validated.data);
      this.applyOrReload((list) => [...list, saved]);
      return domainOk(saved);
    } catch (error) {
      return toPersistenceError(error, 'Failed to create transaction.');
    }
  }

  /**
   * Validates, normalizes, and updates an existing transaction, returning a typed DomainResult.
   */
  public async updateTransaction(
    input: UpdateTransactionInput,
  ): Promise<DomainResult<Transaction>> {
    const id = typeof input.id === 'string' ? input.id.trim() : '';
    if (!id) {
      return domainErr('VALIDATION_ERROR', 'Transaction ID is required.', { field: 'id' });
    }

    const categories = this.categoryService ? await this.categoryService.getCategoriesAsync() : [];
    const validated = validateAndNormalizeTransactionInput({ ...input, id }, categories);
    if (!validated.ok) {
      return validated;
    }

    try {
      const updated = await this.transactionStore.updateTransactionAsync(validated.data);
      this.applyOrReload((list) => list.map((t) => (t.id === updated.id ? updated : t)));
      return domainOk(updated);
    } catch (error) {
      return toPersistenceError(error, 'Failed to update transaction.');
    }
  }

  /**
   * Deletes a transaction by ID and returns a typed DomainResult.
   */
  public async deleteTransaction(id: string): Promise<DomainResult<{ id: string }>> {
    const trimmedId = typeof id === 'string' ? id.trim() : '';
    if (!trimmedId) {
      return domainErr('VALIDATION_ERROR', 'Transaction ID is required.', { field: 'id' });
    }

    try {
      await this.transactionStore.deleteTransactionAsync(trimmedId);
      this.applyOrReload((list) => list.filter((t) => t.id !== trimmedId));
      return domainOk({ id: trimmedId });
    } catch (error) {
      return toPersistenceError(error, 'Failed to delete transaction.');
    }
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
