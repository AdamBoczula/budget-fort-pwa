// spec: docs/specs/transaction/recurring-transactions.md
import { computed, inject, resource, Service } from '@angular/core';
import { injectSyncVersion } from '@data-access-sync';
import { RecurringTransactionRule } from '../model/recurring-rule.type';
import { RecurringRuleStore } from './recurring-rule-store';

@Service()
export class RecurringRuleService {
  private readonly ruleStore = inject(RecurringRuleStore);
  private readonly syncVersion = injectSyncVersion();

  public readonly rulesResource = resource<RecurringTransactionRule[], number>({
    params: () => this.syncVersion(),
    loader: async () => this.ruleStore.getRulesAsync(),
  });

  public readonly rules = computed<RecurringTransactionRule[]>(
    () => this.rulesResource.value() ?? [],
  );

  public readonly loading = computed<boolean>(() =>
    ['loading', 'reloading'].includes(this.rulesResource.status()),
  );

  public readonly error = computed<unknown>(() => this.rulesResource.error());

  public readonly totalMonthlyAmount = computed<number>(() =>
    this.rules()
      .filter((r) => r.isActive && !r.isDeleted)
      .reduce((sum, r) => sum + r.amount, 0),
  );

  public reload(): void {
    this.rulesResource.reload();
  }

  public async getRulesAsync(): Promise<RecurringTransactionRule[]> {
    const rules = await this.ruleStore.getRulesAsync();
    this.rulesResource.set(rules);
    return rules;
  }

  public async addRuleAsync(rule: RecurringTransactionRule): Promise<RecurringTransactionRule> {
    const created = await this.ruleStore.addRuleAsync(rule);
    this.applyOrReload((rules) => [...rules, created]);
    return created;
  }

  public async updateRuleAsync(rule: RecurringTransactionRule): Promise<RecurringTransactionRule> {
    const updated = await this.ruleStore.updateRuleAsync(rule);
    this.applyOrReload((rules) => rules.map((r) => (r.id === updated.id ? updated : r)));
    return updated;
  }

  public async deleteRuleAsync(id: string): Promise<void> {
    await this.ruleStore.deleteRuleAsync(id);
    this.applyOrReload((rules) => rules.filter((r) => r.id !== id));
  }

  public async toggleRuleActiveAsync(id: string): Promise<RecurringTransactionRule | undefined> {
    const rule = this.rules().find((r) => r.id === id);
    if (!rule) {
      return undefined;
    }

    const updated: RecurringTransactionRule = {
      ...rule,
      isActive: !rule.isActive,
    };
    return this.updateRuleAsync(updated);
  }

  private applyOrReload(
    updater: (current: RecurringTransactionRule[]) => RecurringTransactionRule[],
  ): void {
    const status = this.rulesResource.status();
    if (status === 'resolved' || status === 'local') {
      this.rulesResource.update((current) => updater(current ?? []));
      return;
    }
    this.rulesResource.reload();
  }
}
