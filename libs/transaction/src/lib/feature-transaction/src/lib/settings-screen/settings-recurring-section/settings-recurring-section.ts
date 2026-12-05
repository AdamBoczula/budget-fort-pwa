// spec: docs/specs/transaction/recurring-transactions.md

import { Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatChipsModule } from '@angular/material/chips';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import {
  CategoryService,
  RecurringRuleService,
  RecurringTransactionRule,
} from '@data-access-transaction';
import { CurrencyService } from '@currency';
import { roundHalfUp } from '../../service/dashboard-utils/money-utils';
import {
  RecurringEditDialogComponent,
  RecurringEditDialogData,
} from './recurring-edit-dialog/recurring-edit-dialog';

@Component({
  selector: 'transaction-settings-recurring-section',
  imports: [
    MatButtonModule,
    MatChipsModule,
    MatDialogModule,
    MatIconModule,
    MatSlideToggleModule,
    MatSnackBarModule,
    MatTooltipModule,
  ],
  template: `
    <section class="recurring-section" data-testid="settings-recurring-section">
      <div class="recurring-section__header">
        <div class="recurring-section__title-group">
          <div class="recurring-section__title-row">
            <mat-icon class="recurring-section__header-icon">repeat</mat-icon>
            <h2 class="recurring-section__title" i18n="@@settingsRecurring.title">
              Transakcje cykliczne
            </h2>
          </div>
          <p class="recurring-section__subtitle" i18n="@@settingsRecurring.subtitle">
            Zarządzaj stałymi comiesięcznymi przychodami i wydatkami generowanymi automatycznie.
          </p>
        </div>

        <div class="recurring-section__actions">
          <button
            mat-flat-button
            color="primary"
            (click)="openAddDialog()"
            data-testid="add-recurring-rule-btn"
          >
            <mat-icon>add</mat-icon>
            <span i18n="@@settingsRecurring.addBtn">Dodaj transakcję</span>
          </button>
        </div>
      </div>

      <!-- Monthly summary -->
      @if (rules().length > 0) {
        <div
          class="recurring-section__summary"
          [class.recurring-section__summary--split]="
            (hasExpenseRules() || !hasIncomeRules()) && hasIncomeRules()
          "
          data-testid="recurring-summary"
        >
          @if (hasExpenseRules() || !hasIncomeRules()) {
            <div class="recurring-section__summary-item">
              <span
                class="recurring-section__summary-label"
                i18n="@@settingsRecurring.summaryExpensesLabel"
              >
                Wydatki cykliczne:
              </span>
              <span
                class="recurring-section__summary-amount"
                data-testid="recurring-total-expenses"
              >
                {{
                  totalMonthlyExpenses() > 0
                    ? currencyService.format(-totalMonthlyExpenses())
                    : currencyService.format(0)
                }}
              </span>
            </div>
          }

          @if (hasIncomeRules()) {
            <div class="recurring-section__summary-item">
              <span
                class="recurring-section__summary-label"
                i18n="@@settingsRecurring.summaryIncomeLabel"
              >
                Przychody cykliczne:
              </span>
              <span
                class="recurring-section__summary-amount recurring-section__summary-amount--income"
                data-testid="recurring-total-income"
              >
                {{ currencyService.format(totalMonthlyIncome()) }}
              </span>
            </div>
          }
        </div>
      }

      <!-- Rules list -->
      @if (rules().length === 0) {
        <div class="recurring-section__empty" data-testid="recurring-empty">
          <mat-icon class="recurring-section__empty-icon">event_repeat</mat-icon>
          <p class="recurring-section__empty-text" i18n="@@settingsRecurring.empty">
            Brak zdefiniowanych transakcji cyklicznych. Możesz dodać nową transakcję powyżej lub
            zaznaczyć opcję cykliczności podczas wpisywania transakcji.
          </p>
        </div>
      } @else {
        <div class="recurring-section__list" data-testid="recurring-list">
          @for (rule of rules(); track rule.id) {
            <div
              class="recurring-item"
              [class.recurring-item--inactive]="!rule.isActive"
              data-testid="recurring-item"
            >
              <div class="recurring-item__main">
                <div
                  class="recurring-item__icon"
                  [style.background-color]="getCategoryColor(rule.categoryId)"
                >
                  <mat-icon>{{ getCategoryIcon(rule.categoryId) }}</mat-icon>
                </div>

                <div class="recurring-item__details">
                  <div class="recurring-item__title-row">
                    <span class="recurring-item__name">
                      {{ rule.comment || categoryMap()[rule.categoryId]?.name || fallbackName }}
                    </span>
                    @if (rule.comment && categoryMap()[rule.categoryId]?.name) {
                      <span class="recurring-item__category-badge">
                        {{ categoryMap()[rule.categoryId]?.name }}
                      </span>
                    }
                  </div>

                  <span class="recurring-item__schedule">
                    {{ getScheduleLabel(rule.dayOfMonth) }}
                  </span>
                </div>
              </div>

              <div class="recurring-item__right">
                <span
                  class="recurring-item__amount"
                  [class.recurring-item__amount--income]="isIncomeRule(rule)"
                  data-testid="recurring-item-amount"
                >
                  {{ currencyService.format(getSignedAmount(rule)) }}
                </span>

                <div class="recurring-item__controls">
                  <mat-slide-toggle
                    [checked]="rule.isActive"
                    (toggleChange)="toggleActive(rule)"
                    [matTooltip]="rule.isActive ? pauseTooltip : activateTooltip"
                    [aria-label]="rule.isActive ? pauseTooltip : activateTooltip"
                    data-testid="recurring-item-toggle"
                  />

                  <button
                    mat-icon-button
                    type="button"
                    (click)="openEditDialog(rule)"
                    matTooltip="Edytuj"
                    i18n-matTooltip="@@settingsRecurring.editTooltip"
                    aria-label="Edytuj"
                    i18n-aria-label="@@settingsRecurring.editAria"
                    data-testid="recurring-item-edit"
                  >
                    <mat-icon>edit</mat-icon>
                  </button>

                  <button
                    mat-icon-button
                    type="button"
                    color="warn"
                    (click)="deleteRule(rule)"
                    matTooltip="Usuń"
                    i18n-matTooltip="@@settingsRecurring.deleteTooltip"
                    aria-label="Usuń"
                    i18n-aria-label="@@settingsRecurring.deleteAria"
                    data-testid="recurring-item-delete"
                  >
                    <mat-icon>delete</mat-icon>
                  </button>
                </div>
              </div>
            </div>
          }
        </div>
      }
    </section>
  `,
  styleUrl: './settings-recurring-section.scss',
})
export class SettingsRecurringSectionComponent {
  private readonly recurringService = inject(RecurringRuleService);
  private readonly categoryService = inject(CategoryService);
  protected readonly currencyService = inject(CurrencyService);
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);

  protected readonly rules = this.recurringService.rules;
  protected readonly categoryMap = this.categoryService.categoryMap;

  protected readonly fallbackName = $localize`:@@settingsRecurring.fallbackName:Transakcja`;
  protected readonly pauseTooltip = $localize`:@@settingsRecurring.pauseTooltip:Wstrzymaj transakcję`;
  protected readonly activateTooltip = $localize`:@@settingsRecurring.activateTooltip:Aktywuj transakcję`;

  protected getScheduleLabel(dayOfMonth: number): string {
    return $localize`:@@settingsRecurring.scheduleDay:Każdego ${dayOfMonth}:day:. dnia miesiąca`;
  }

  protected readonly hasExpenseRules = computed(() =>
    this.rules().some((r) => !r.isDeleted && !this.isIncomeRule(r)),
  );

  protected readonly hasIncomeRules = computed(() =>
    this.rules().some((r) => !r.isDeleted && this.isIncomeRule(r)),
  );

  protected readonly totalMonthlyExpenses = computed(() =>
    roundHalfUp(
      this.rules()
        .filter((r) => r.isActive && !r.isDeleted && !this.isIncomeRule(r))
        .reduce((sum, r) => sum + Math.abs(r.amount), 0),
      2,
    ),
  );

  protected readonly totalMonthlyIncome = computed(() =>
    roundHalfUp(
      this.rules()
        .filter((r) => r.isActive && !r.isDeleted && this.isIncomeRule(r))
        .reduce((sum, r) => sum + Math.abs(r.amount), 0),
      2,
    ),
  );

  protected isIncomeRule(rule: RecurringTransactionRule): boolean {
    return this.categoryMap()[rule.categoryId]?.transactionType === 'income';
  }

  protected getSignedAmount(rule: RecurringTransactionRule): number {
    return this.isIncomeRule(rule) ? Math.abs(rule.amount) : -Math.abs(rule.amount);
  }

  protected getCategoryColor(categoryId: string): string {
    return this.categoryMap()[categoryId]?.colorHex || '#64748b';
  }

  protected getCategoryIcon(categoryId: string): string {
    return this.categoryMap()[categoryId]?.icon || 'repeat';
  }

  protected openAddDialog(): void {
    const dialogRef = this.dialog.open(RecurringEditDialogComponent, {
      width: '100%',
      maxWidth: '440px',
    });

    dialogRef.afterClosed().subscribe(async (result) => {
      if (!result) {
        return;
      }

      const ruleId = crypto.randomUUID();
      const nowIso = new Date().toISOString();
      const currentMonth = nowIso.slice(0, 7);

      const newRule: RecurringTransactionRule = {
        id: ruleId,
        amount: result.amount,
        categoryId: result.categoryId,
        accountId: 'default',
        comment: result.comment,
        dayOfMonth: result.dayOfMonth,
        startDate: nowIso.slice(0, 10),
        lastGeneratedMonth: currentMonth,
        isActive: true,
        updatedAt: nowIso,
      };

      await this.recurringService.addRuleAsync(newRule);
      this.snackBar.open(
        $localize`:@@settingsRecurring.addedToast:Dodano transakcję cykliczną.`,
        undefined,
        { duration: 3000 },
      );
    });
  }

  protected openEditDialog(rule: RecurringTransactionRule): void {
    const dialogRef = this.dialog.open(RecurringEditDialogComponent, {
      data: { rule } as RecurringEditDialogData,
      width: '100%',
      maxWidth: '440px',
    });

    dialogRef.afterClosed().subscribe(async (result) => {
      if (!result) {
        return;
      }

      const updated: RecurringTransactionRule = {
        ...rule,
        amount: result.amount,
        categoryId: result.categoryId,
        dayOfMonth: result.dayOfMonth,
        comment: result.comment,
        updatedAt: new Date().toISOString(),
      };

      await this.recurringService.updateRuleAsync(updated);
      this.snackBar.open(
        $localize`:@@settingsRecurring.updatedToast:Zaktualizowano transakcję cykliczną.`,
        undefined,
        { duration: 3000 },
      );
    });
  }

  protected async toggleActive(rule: RecurringTransactionRule): Promise<void> {
    await this.recurringService.toggleRuleActiveAsync(rule.id);
  }

  protected async deleteRule(rule: RecurringTransactionRule): Promise<void> {
    await this.recurringService.deleteRuleAsync(rule.id);
    this.snackBar.open(
      $localize`:@@settingsRecurring.deletedToast:Usunięto transakcję cykliczną.`,
      undefined,
      { duration: 3000 },
    );
  }
}
