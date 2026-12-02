// spec: docs/specs/budget/future-month-budget-planning.md
// spec: docs/specs/budget/przeglad-historii-budzetu.md

import { Component, input } from '@angular/core';
import { BudgetPeriodSummaryCardComponent } from '@ui-budget';
import type {
  MonthComparison,
  PreviousMonthSummary,
} from '../../services/budget-aggregation.service';

@Component({
  selector: 'budget-overview-section',
  imports: [BudgetPeriodSummaryCardComponent],
  template: `
    <section class="overview-section">
      <h1 class="overview-section__title">{{ pageTitle() }}</h1>

      <budget-period-summary-card
        [title]="selectedCardTitle()"
        [icon]="selectedCardIcon()"
        [spent]="spent()"
        [limit]="limit()"
        [percentage]="percentage()"
        [showProgressBar]="true"
        [showLimitSummary]="true"
      />

      @if (previousSummary(); as summary) {
        <budget-period-summary-card
          [title]="summary.monthLabel"
          icon="calendar_month"
          [spent]="summary.totalSpent"
          [limit]="summary.budgetLimit"
          [showStatusBadge]="true"
          [comparison]="comparison()"
        />
      }
    </section>
  `,
  styleUrl: './budget-overview-section.component.scss',
})
export class BudgetOverviewSectionComponent {
  readonly pageTitle = input.required<string>();
  readonly selectedCardTitle = input.required<string>();
  readonly selectedCardIcon = input<string>('today');
  readonly spent = input.required<number>();
  readonly limit = input.required<number>();
  readonly percentage = input<number>(0);
  readonly previousSummary = input<PreviousMonthSummary | null>(null);
  readonly comparison = input<MonthComparison | null>(null);
}
