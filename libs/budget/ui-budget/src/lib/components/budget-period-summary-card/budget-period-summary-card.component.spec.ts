// spec: docs/specs/budget/future-month-budget-planning.md

import { render, screen } from '@testing-library/angular';
import { BudgetPeriodSummaryCardComponent } from './budget-period-summary-card.component';

describe('BudgetPeriodSummaryCardComponent', () => {
  // covers: docs/specs/budget/future-month-budget-planning.md#AC-2
  it('should render current/planned month mode with progress bar and limit summary', async () => {
    await render(BudgetPeriodSummaryCardComponent, {
      inputs: {
        title: 'Plan na styczeń 2027',
        icon: 'event_upcoming',
        spent: 0,
        limit: 3000,
        percentage: 0,
        showProgressBar: true,
        showLimitSummary: true,
      },
    });

    expect(screen.getByText('Plan na styczeń 2027')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toBeInTheDocument();
    expect(screen.getByText(/Suma limitów kategorii:/i)).toBeInTheDocument();
    expect(screen.queryByText('W budżecie')).toBeNull();
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-4
  it('should render previous month mode with status badge and comparison without progress bar', async () => {
    await render(BudgetPeriodSummaryCardComponent, {
      inputs: {
        title: 'Listopad 2026',
        icon: 'calendar_month',
        spent: 1800,
        limit: 2000,
        showProgressBar: false,
        showStatusBadge: true,
        comparison: { pct: -10, isMore: false },
      },
    });

    expect(screen.getByText('Listopad 2026')).toBeInTheDocument();
    expect(screen.getByText('W budżecie')).toBeInTheDocument();
    expect(screen.getByText(/Wydajesz 10% mniej niż w listopad 2026/i)).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-4
  it('should show Przekroczony badge when spent exceeds limit', async () => {
    await render(BudgetPeriodSummaryCardComponent, {
      inputs: {
        title: 'Październik 2026',
        icon: 'calendar_month',
        spent: 2500,
        limit: 2000,
        showStatusBadge: true,
      },
    });

    expect(screen.getByText('Przekroczony')).toBeInTheDocument();
  });
});
