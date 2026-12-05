// spec: docs/specs/transaction/recurring-transactions.md
import { inject, Service } from '@angular/core';
import { SyncQueueService } from '@data-access-sync';
import { LocalDbService, RECURRING_RULE_DB_TOKEN, type Table } from 'local-db';
import { RecurringTransactionRule } from '../model/recurring-rule.type';

@Service()
export class RecurringRuleStore {
  private readonly localDbService = inject(LocalDbService);
  private readonly syncQueue = inject(SyncQueueService, { optional: true });

  private get rulesTable(): Table<RecurringTransactionRule, string> {
    return this.localDbService.getTable<RecurringTransactionRule, string>(RECURRING_RULE_DB_TOKEN);
  }

  public async getRulesAsync(): Promise<RecurringTransactionRule[]> {
    const all = await this.rulesTable.toArray();
    return all.filter((r) => !r.isDeleted);
  }

  public async getActiveRulesAsync(): Promise<RecurringTransactionRule[]> {
    const all = await this.rulesTable.toArray();
    return all.filter((r) => r.isActive && !r.isDeleted);
  }

  public async addRuleAsync(rule: RecurringTransactionRule): Promise<RecurringTransactionRule> {
    rule.updatedAt = rule.updatedAt ?? new Date().toISOString();
    await this.rulesTable.add(rule);
    await this.syncQueue?.enqueue(
      'recurringRule',
      rule.id,
      'upsert',
      rule as unknown as Record<string, unknown>,
    );
    return rule;
  }

  public async updateRuleAsync(rule: RecurringTransactionRule): Promise<RecurringTransactionRule> {
    rule.updatedAt = new Date().toISOString();
    await this.rulesTable.put(rule);
    await this.syncQueue?.enqueue(
      'recurringRule',
      rule.id,
      'upsert',
      rule as unknown as Record<string, unknown>,
    );
    return rule;
  }

  public async deleteRuleAsync(id: string): Promise<void> {
    const existing = await this.rulesTable.get(id);
    if (!existing) {
      return;
    }

    existing.isDeleted = true;
    existing.deletedAt = new Date().toISOString();
    existing.updatedAt = existing.deletedAt;
    await this.rulesTable.put(existing);
    await this.syncQueue?.enqueue('recurringRule', id, 'delete', null);
  }
}
