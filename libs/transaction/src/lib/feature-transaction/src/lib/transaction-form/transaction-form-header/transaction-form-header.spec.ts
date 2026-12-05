import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { Category } from '@data-access-transaction';
import { TransactionFormHeaderComponent } from './transaction-form-header';

describe('TransactionFormHeaderComponent', () => {
  const expenseCategory: Category = {
    id: 'food',
    name: 'Jedzenie',
    colorHex: '#16A34A',
    icon: 'restaurant',
    sortOrder: 10,
    isHidden: false,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  };

  const incomeCategory: Category = {
    id: 'income',
    name: 'Zarobek',
    colorHex: '#10B981',
    icon: 'savings',
    sortOrder: 5,
    isHidden: false,
    transactionType: 'income',
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  };

  it('should render selected expense category badge and disabled save button', async () => {
    await render(TransactionFormHeaderComponent, {
      inputs: {
        selectedCategory: expenseCategory,
        expenseCategories: [expenseCategory],
        incomeCategories: [incomeCategory],
        canSave: false,
        saveDisabledTooltip: 'Dokonaj zmian',
        changeCategoryAriaLabel: 'Zmień kategorię: Jedzenie',
      },
    });

    const badge = screen.getByRole('button', { name: 'Zmień kategorię: Jedzenie' });
    expect(badge).toBeInTheDocument();
    expect(badge).not.toHaveClass('form-header__category-badge--income');
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();
  });

  it('should apply income modifier class when income category is selected', async () => {
    await render(TransactionFormHeaderComponent, {
      inputs: {
        selectedCategory: incomeCategory,
        expenseCategories: [expenseCategory],
        incomeCategories: [incomeCategory],
        canSave: true,
        saveDisabledTooltip: '',
        changeCategoryAriaLabel: 'Zmień kategorię: Zarobek',
      },
    });

    const badge = screen.getByRole('button', { name: 'Zmień kategorię: Zarobek' });
    expect(badge).toHaveClass('form-header__category-badge--income');
    expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();
  });

  it('should emit categorySelect, saveClick, and cancelClick events', async () => {
    const categorySelectSpy = vi.fn();
    const saveClickSpy = vi.fn();
    const cancelClickSpy = vi.fn();
    const user = userEvent.setup();

    await render(TransactionFormHeaderComponent, {
      inputs: {
        selectedCategory: expenseCategory,
        expenseCategories: [expenseCategory],
        incomeCategories: [incomeCategory],
        canSave: true,
        saveDisabledTooltip: '',
        changeCategoryAriaLabel: 'Zmień kategorię: Jedzenie',
      },
      on: {
        categorySelect: categorySelectSpy,
        saveClick: saveClickSpy,
        cancelClick: cancelClickSpy,
      },
    });

    await user.click(screen.getByRole('button', { name: /Zmień kategorię: Jedzenie/i }));
    await user.click(screen.getByRole('menuitem', { name: /Zarobek/i }));
    expect(categorySelectSpy).toHaveBeenCalledWith(incomeCategory);

    await user.click(screen.getByRole('button', { name: /Zapisz/i }));
    expect(saveClickSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: /Anuluj/i }));
    expect(cancelClickSpy).toHaveBeenCalledTimes(1);
  });
});
