// spec: docs/specs/budget/future-month-budget-planning.md

import { render, screen, fireEvent } from '@testing-library/angular';
import { vi } from 'vitest';
import { BudgetStickySaveBarComponent } from './budget-sticky-save-bar.component';

describe('BudgetStickySaveBarComponent', () => {
  // covers: docs/specs/budget/future-month-budget-planning.md#AC-6
  it('should render total budgeted amount and emit save on click', async () => {
    const onSave = vi.fn();

    await render(BudgetStickySaveBarComponent, {
      inputs: {
        formattedTotal: '3 500 zł',
        saving: false,
      },
      on: {
        save: onSave,
      },
    });

    expect(screen.getByText('Zaplanowano')).toBeInTheDocument();
    expect(screen.getByTestId('sticky-overall-budget')).toHaveTextContent('3 500 zł');

    const saveBtn = screen.getByRole('button', { name: /Zapisz/i });
    expect(saveBtn).toBeEnabled();
    fireEvent.click(saveBtn);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-6
  it('should disable save button while saving', async () => {
    await render(BudgetStickySaveBarComponent, {
      inputs: {
        formattedTotal: '2 000 zł',
        saving: true,
      },
    });

    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();
  });
});
