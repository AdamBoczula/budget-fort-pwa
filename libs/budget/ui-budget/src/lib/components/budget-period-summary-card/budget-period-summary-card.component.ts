// spec: docs/specs/budget/future-month-budget-planning.md

import { CommonModule } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { CurrencyService } from '@currency';
import { BudgetProgressBarComponent } from '../budget-progress-bar.component';

export type BudgetPeriodComparison = {
  pct: number;
  isMore: boolean;
};

@Component({
  selector: 'budget-period-summary-card',
  imports: [CommonModule, MatCardModule, MatIconModule, BudgetProgressBarComponent],
  template: `
    <mat-card class="period-summary-card" appearance="outlined">
      <mat-card-content>
        <div class="period-summary-card__header">
          <mat-icon class="period-summary-card__header-icon">{{ icon() }}</mat-icon>
          <span class="period-summary-card__header-text">{{ title() }}</span>
          @if (showStatusBadge()) {
            <span
              class="period-summary-card__header-badge"
              [class.period-summary-card__header-badge--under]="!overBudget()"
              [class.period-summary-card__header-badge--over]="overBudget()"
            >
              {{ overBudget() ? 'Przekroczony' : 'W budżecie' }}
            </span>
          }
        </div>

        @if (showProgressBar()) {
          <budget-progress-bar
            class="period-summary-card__progress"
            [spent]="spent()"
            [limit]="limit()"
          />
        }

        <div class="period-summary-card__totals">
          <span class="period-summary-card__label">Wydano</span>
          <span
            class="period-summary-card__value"
            [class.period-summary-card__value--under]="isUnderState()"
            [class.period-summary-card__value--warn]="isWarnState()"
            [class.period-summary-card__value--over]="isOverState()"
          >
            {{ formatInteger(spent()) }} {{ currencySymbol }}
          </span>
          <span class="period-summary-card__separator">/</span>
          <span class="period-summary-card__label">Zaplanowano</span>
          <span class="period-summary-card__limit"
            >{{ formatInteger(limit()) }} {{ currencySymbol }}</span
          >
        </div>

        @if (showLimitSummary()) {
          <div class="period-summary-card__summary">
            Suma limitów kategorii:
            <strong>{{ formatInteger(limit()) }} {{ currencySymbol }}</strong>
          </div>
        }

        @if (comparison(); as cmp) {
          <div
            class="period-summary-card__comparison"
            [class.period-summary-card__comparison--more]="cmp.isMore"
            [class.period-summary-card__comparison--less]="!cmp.isMore"
          >
            @if (cmp.isMore) {
              <mat-icon class="period-summary-card__comparison-icon">trending_up</mat-icon>
              <span>Wydajesz {{ cmp.pct }}% więcej niż w {{ title() | lowercase }}</span>
            } @else if (cmp.pct < 0) {
              <mat-icon class="period-summary-card__comparison-icon">trending_down</mat-icon>
              <span>Wydajesz {{ -cmp.pct }}% mniej niż w {{ title() | lowercase }}</span>
            } @else {
              <mat-icon class="period-summary-card__comparison-icon">trending_flat</mat-icon>
              <span>Wydajesz tyle samo co w {{ title() | lowercase }}</span>
            }
          </div>
        }
      </mat-card-content>
    </mat-card>
  `,
  styleUrl: './budget-period-summary-card.component.scss',
})
export class BudgetPeriodSummaryCardComponent {
  private readonly currencyService = inject(CurrencyService);

  readonly title = input.required<string>();
  readonly icon = input<string>('today');
  readonly spent = input.required<number>();
  readonly limit = input.required<number>();
  readonly percentage = input<number>(0);
  readonly showProgressBar = input<boolean>(false);
  readonly showLimitSummary = input<boolean>(false);
  readonly showStatusBadge = input<boolean>(false);
  readonly comparison = input<BudgetPeriodComparison | null>(null);

  protected readonly currencySymbol = this.currencyService.getSymbol();

  protected readonly overBudget = computed(() => this.spent() > this.limit());

  protected readonly isUnderState = computed(() => {
    if (this.showProgressBar()) {
      return this.percentage() < 80;
    }
    return !this.overBudget();
  });

  protected readonly isWarnState = computed(
    () => this.showProgressBar() && this.percentage() >= 80 && this.percentage() < 100,
  );

  protected readonly isOverState = computed(() => {
    if (this.showProgressBar()) {
      return this.percentage() >= 100;
    }
    return this.overBudget();
  });

  protected formatInteger(value: number): string {
    return new Intl.NumberFormat(this.currencyService.currentLocale(), {
      maximumFractionDigits: 0,
    }).format(value);
  }
}
