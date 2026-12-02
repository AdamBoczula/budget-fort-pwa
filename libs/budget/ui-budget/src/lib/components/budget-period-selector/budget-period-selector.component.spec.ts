// spec: docs/specs/budget/future-month-budget-planning.md

import { render, screen, fireEvent } from '@testing-library/angular';
import { vi } from 'vitest';
import { BudgetPeriodSelectorComponent } from './budget-period-selector.component';

describe('BudgetPeriodSelectorComponent', () => {
  // covers: docs/specs/budget/future-month-budget-planning.md#AC-1
  it('should render period label, navigation state, and emit navigation/mode events', async () => {
    const onPrevious = vi.fn();
    const onNext = vi.fn();
    const onModeChange = vi.fn();

    await render(BudgetPeriodSelectorComponent, {
      inputs: {
        periodLabel: 'grudzień 2026',
        periodMode: 'month',
        canGoPrevious: true,
        canGoNext: true,
      },
      on: {
        previous: onPrevious,
        next: onNext,
        modeChange: onModeChange,
      },
    });

    expect(screen.getByText('grudzień 2026')).toBeInTheDocument();

    const prevBtn = screen.getByRole('button', { name: /poprzedni okres/i });
    const nextBtn = screen.getByRole('button', { name: /następny okres/i });
    expect(prevBtn).toBeEnabled();
    expect(nextBtn).toBeEnabled();

    fireEvent.click(prevBtn);
    fireEvent.click(nextBtn);
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('radio', { name: /Rok/i }));
    expect(onModeChange).toHaveBeenCalledWith('year');
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-1
  it('should disable navigation arrows when inputs are false', async () => {
    await render(BudgetPeriodSelectorComponent, {
      inputs: {
        periodLabel: 'styczeń 2027',
        periodMode: 'month',
        canGoPrevious: false,
        canGoNext: false,
      },
    });

    expect(screen.getByRole('button', { name: /poprzedni okres/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /następny okres/i })).toBeDisabled();
  });
});
