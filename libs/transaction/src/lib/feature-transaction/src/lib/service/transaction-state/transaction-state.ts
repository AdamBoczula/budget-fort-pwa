import { computed, inject, Injectable, LOCALE_ID, signal } from '@angular/core';
import { AuthService } from '@data-access-auth';
import { SyncState } from '@data-access-sync';
import {
  RecurringRuleService,
  RecurringTransactionRule,
  Transaction,
  TransactionService,
} from '@data-access-transaction';

type TransactionGroup = {
  label: string;
  transactions: Transaction[];
};

@Injectable({ providedIn: 'root' })
export class TransactionState {
  private readonly transactionService = inject(TransactionService);
  private readonly recurringRuleService = inject(RecurringRuleService, { optional: true });
  private readonly auth = inject(AuthService, { optional: true });
  private readonly syncState = inject(SyncState, { optional: true });
  private readonly localeId = inject(LOCALE_ID);

  /** Komunikat błędu ostatniej operacji mutacji (add/delete/edit). */
  public readonly mutationError = signal<string | null>(null);

  /** Współdzielony zasób transakcji z warstwy data-access (Single Source of Truth). */
  readonly transactionsResource = this.transactionService.transactionsResource;

  public refresh(): void {
    this.transactionService.reload();
  }

  /** Lista transakcji (pusta przed załadowaniem). */
  public readonly transactions = this.transactionService.transactions;

  /** Stan ładowania. */
  public readonly loading = this.transactionService.loading;

  /** Czy dane zostały kiedykolwiek załadowane. */
  public readonly initialized = this.transactionService.initialized;

  /** Komunikat błędu ładowania. */
  public readonly error = computed<string | null>(() => {
    const err = this.transactionService.error();
    if (!err) {
      return null;
    }
    return this.translate('Nie udalo sie zaladowac transakcji.');
  });

  public readonly transactionsCount = this.transactionService.transactionsCount;

  public readonly balance = computed(() =>
    this.transactions().reduce((sum, transaction) => sum + transaction.amount, 0),
  );

  public readonly groupedTransactions = computed<TransactionGroup[]>(() => {
    const sorted = [...this.transactions()].sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );

    const grouped = new Map<string, Transaction[]>();

    for (const transaction of sorted) {
      const date = new Date(transaction.date);
      const key = this.dayKey(date);
      const existing = grouped.get(key) ?? [];
      existing.push(transaction);
      grouped.set(key, existing);
    }

    return Array.from(grouped.entries()).map(([key, transactions]) => ({
      label: this.dayLabelFromKey(key),
      transactions,
    }));
  });

  public async deleteTransaction(id: string): Promise<void> {
    try {
      this.mutationError.set(null);
      await this.transactionService.deleteTransactionAsync(id);
    } catch {
      this.mutationError.set(this.translate('Nie udalo sie usunac transakcji.'));
    }
  }

  public async addTransaction(
    transaction: Transaction,
    recurringOptions?: { isRecurring: boolean; dayOfMonth?: number },
  ): Promise<void> {
    try {
      this.mutationError.set(null);

      const user = this.auth?.currentUser();
      if (user) {
        transaction.authorId = transaction.authorId ?? user.uid;
        transaction.authorName =
          transaction.authorName ?? (user.displayName || user.email || 'Domownik');
      }

      const householdId =
        (typeof this.syncState?.currentHousehold === 'function'
          ? this.syncState.currentHousehold()?.id
          : null) ??
        (typeof this.syncState?.householdId === 'function' ? this.syncState.householdId() : null) ??
        user?.uid ??
        'local';
      transaction.householdId = transaction.householdId ?? householdId;

      if (recurringOptions?.isRecurring && this.recurringRuleService) {
        const rule = this.buildRecurringRule(transaction, recurringOptions.dayOfMonth);
        await this.recurringRuleService.addRuleAsync(rule);
        transaction.recurringRuleId = rule.id;
      }
      await this.transactionService.addTransactionAsync(transaction);
    } catch {
      this.mutationError.set(this.translate('Nie udalo sie zapisac transakcji.'));
    }
  }

  public async editTransaction(
    transaction: Transaction,
    recurringOptions?: { isRecurring: boolean; dayOfMonth?: number },
  ): Promise<void> {
    try {
      this.mutationError.set(null);
      if (recurringOptions && this.recurringRuleService) {
        if (recurringOptions.isRecurring) {
          const existingRule = transaction.recurringRuleId
            ? this.recurringRuleService.rules().find((r) => r.id === transaction.recurringRuleId)
            : undefined;
          if (existingRule) {
            await this.recurringRuleService.updateRuleAsync({
              ...existingRule,
              amount: Math.abs(transaction.amount),
              categoryId: transaction.categoryId,
              accountId: transaction.accountId,
              subcategory: transaction.subcategory,
              comment: transaction.comment,
              dayOfMonth: recurringOptions.dayOfMonth ?? existingRule.dayOfMonth,
              updatedAt: new Date().toISOString(),
            });
          } else {
            const rule = this.buildRecurringRule(transaction, recurringOptions.dayOfMonth);
            await this.recurringRuleService.addRuleAsync(rule);
            transaction.recurringRuleId = rule.id;
          }
        } else if (transaction.recurringRuleId) {
          transaction.recurringRuleId = undefined;
        }
      }
      await this.transactionService.editTransactionAsync(transaction);
    } catch {
      this.mutationError.set(this.translate('Nie udalo sie zaktualizowac transakcji.'));
    }
  }

  private buildRecurringRule(
    transaction: Transaction,
    dayOfMonth?: number,
  ): RecurringTransactionRule {
    const day = dayOfMonth ?? 1;
    const currentMonth = transaction.date.slice(0, 7);
    return {
      id: crypto.randomUUID(),
      amount: Math.abs(transaction.amount),
      categoryId: transaction.categoryId,
      accountId: transaction.accountId,
      subcategory: transaction.subcategory,
      comment: transaction.comment,
      dayOfMonth: day,
      startDate: transaction.date.slice(0, 10),
      lastGeneratedMonth: currentMonth,
      isActive: true,
      updatedAt: new Date().toISOString(),
    };
  }

  private dayKey(date: Date): string {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate()).toISOString();
  }

  private dayLabelFromKey(key: string): string {
    const date = new Date(key);
    const today = this.startOfDay(new Date());
    const day = this.startOfDay(date);
    const diffMs = today.getTime() - day.getTime();
    const dayDiff = Math.floor(diffMs / (24 * 60 * 60 * 1000));

    if (dayDiff === 0) {
      return this.translate('Dzisiaj');
    }

    if (dayDiff === 1) {
      return this.translate('Wczoraj');
    }

    return date.toLocaleDateString(this.localeId);
  }

  private startOfDay(date: Date): Date {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  private translate(polish: string): string {
    if (!this.localeId.startsWith('en')) {
      return polish;
    }

    switch (polish) {
      case 'Nie udalo sie usunac transakcji.':
        return 'Failed to delete transaction.';
      case 'Nie udalo sie zaladowac transakcji.':
        return 'Failed to load transactions.';
      case 'Nie udalo sie zapisac transakcji.':
        return 'Failed to save transaction.';
      case 'Nie udalo sie zaktualizowac transakcji.':
        return 'Failed to update transaction.';
      case 'Dzisiaj':
        return 'Today';
      case 'Wczoraj':
        return 'Yesterday';
      default:
        return polish;
    }
  }
}
