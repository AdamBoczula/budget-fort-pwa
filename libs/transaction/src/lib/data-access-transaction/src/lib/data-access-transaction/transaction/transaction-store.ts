import { inject, Service } from '@angular/core';
import { SyncQueueService } from '@data-access-sync';
import { LocalDbService, TRANSACTION_DB_TOKEN, type Table } from 'local-db';
import { Transaction } from '../model/transaction.type';

/**
 * This service only manipulates IndexedDB data.
 */
@Service()
export class TransactionStore {
  private readonly localDbService = inject(LocalDbService);
  private readonly syncQueue = inject(SyncQueueService, { optional: true });

  private get transactionsTable(): Table<Transaction, string> {
    return this.localDbService.getTable<Transaction, string>(TRANSACTION_DB_TOKEN);
  }

  public async getTransactionsAsync(): Promise<Transaction[]> {
    return this.transactionsTable.toArray();
  }

  public async setTransactionsAsync(transactions: Transaction[]): Promise<Transaction[]> {
    const database = this.localDbService.getDatabase();

    await database.transaction('rw', this.transactionsTable, async () => {
      await this.transactionsTable.clear();

      if (transactions.length > 0) {
        await this.transactionsTable.bulkPut(transactions);
      }
    });

    return transactions;
  }

  public async deleteTransactionAsync(id: string): Promise<void> {
    await this.transactionsTable.delete(id);
    await this.syncQueue?.enqueue('transaction', id, 'delete', null);
  }

  public async addTransactionAsync(transactionData: Transaction): Promise<Transaction> {
    transactionData.updatedAt = transactionData.updatedAt ?? new Date().toISOString();
    await this.transactionsTable.add(transactionData);
    await this.syncQueue?.enqueue(
      'transaction',
      transactionData.id,
      'upsert',
      transactionData as unknown as Record<string, unknown>,
    );
    return transactionData;
  }

  public async updateTransactionAsync(transactionData: Transaction): Promise<Transaction> {
    transactionData.updatedAt = transactionData.updatedAt ?? new Date().toISOString();
    await this.transactionsTable.put(transactionData);
    await this.syncQueue?.enqueue(
      'transaction',
      transactionData.id,
      'upsert',
      transactionData as unknown as Record<string, unknown>,
    );
    return transactionData;
  }
}
