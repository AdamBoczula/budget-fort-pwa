// spec: docs/specs/budget/future-month-budget-planning.md

import { render, screen } from '@testing-library/angular';
import { BudgetOverviewSectionComponent } from './budget-overview-section.component';

describe('BudgetOverviewSectionComponent', () => {
  // covers: docs/specs/budget/future-month-budget-planning.md#AC-2
  it('should render title, selected period card, and previous month card without quick actions', async () => {
    await render(BudgetOverviewSectionComponent, {
      inputs: {
        pageTitle: 'Budżet miesięczny',
        selectedCardTitle: 'Bieżący miesiąc',
        selectedCardIcon: 'today',
        spent: 500,
        limit: 2000,
        percentage: 25,
        previousSummary: {
          monthLabel: 'Listopad 2026',
          totalSpent: 1500,
          totalSpentFormatted: '1 500 zł',
          budgetLimit: 2000,
          budgetLimitFormatted: '2 000 zł',
          categorySummaries: [],
        },
        comparison: { diff: -1000, pct: -67, isMore: false },
      },
    });

    expect(screen.getByRole('heading', { name: 'Budżet miesięczny' })).toBeInTheDocument();
    expect(screen.getByText('Bieżący miesiąc')).toBeInTheDocument();
    expect(screen.getByText('Listopad 2026')).toBeInTheDocument();
    expect(screen.queryByText(/Dodaj transakcję/i)).toBeNull();
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-4
  it('should omit previous month card when previousSummary is null', async () => {
    await render(BudgetOverviewSectionComponent, {
      inputs: {
        pageTitle: 'Styczeń 2027',
        selectedCardTitle: 'Plan na styczeń 2027',
        selectedCardIcon: 'event_upcoming',
        spent: 0,
        limit: 3000,
        percentage: 0,
        previousSummary: null,
        comparison: null,
      },
    });

    expect(screen.getByText('Plan na styczeń 2027')).toBeInTheDocument();
    expect(screen.queryByText('W budżecie')).toBeNull();
  });
});
