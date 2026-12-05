import { signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { of } from 'rxjs';
import { TransactionFormComponent } from './transaction-form';
import { TransactionFormStateService } from './transaction-form-state.service';
import {
  Category,
  CategoryService,
  RecurringRuleService,
  SubcategoryService,
  Transaction,
} from '@data-access-transaction';

describe('TransactionFormComponent', () => {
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
  const anotherExpenseCategory: Category = {
    id: 'transport',
    name: 'Transport',
    colorHex: '#0EA5E9',
    icon: 'directions_car',
    sortOrder: 20,
    isHidden: false,
    createdAt: '2026-08-01T00:00:00.000Z',
    updatedAt: '2026-08-01T00:00:00.000Z',
  };
  const mockService = {
    expenseCategories: signal([expenseCategory, anotherExpenseCategory]).asReadonly(),
    incomeCategories: signal([incomeCategory]).asReadonly(),
    getVisibleCategoriesAsync: () =>
      Promise.resolve([expenseCategory, anotherExpenseCategory, incomeCategory]),
    getCategoriesAsync: () =>
      Promise.resolve([expenseCategory, anotherExpenseCategory, incomeCategory]),
  };
  const mockSubcategoryService = {
    revision: signal(0).asReadonly(),
    getSubcategoriesAsync: () => Promise.resolve([]),
    upsertSubcategoryAsync: () => Promise.resolve(),
  };
  const mockDialogRef = { close: () => void 0, afterClosed: () => of(undefined) };

  const renderForm = (category: Category): ReturnType<typeof render<TransactionFormComponent>> =>
    render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: mockDialogRef },
        { provide: MAT_DIALOG_DATA, useValue: { category } },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        provideNativeDateAdapter(),
      ],
    });

  it('should render category name and amount field', async () => {
    await renderForm(expenseCategory);
    expect(screen.getByText('Jedzenie')).toBeInTheDocument();
    expect(screen.getByLabelText('Kwota')).toBeInTheDocument();
    expect(screen.getByLabelText('Data')).toBeInTheDocument();
  });

  it('should render income category with savings icon', async () => {
    await renderForm(incomeCategory);
    expect(screen.getByText('Zarobek')).toBeInTheDocument();
    const savingsIcons = document.querySelectorAll('mat-icon');
    const found = Array.from(savingsIcons).find((i) => i.textContent?.trim() === 'savings');
    expect(found).toBeDefined();
  });

  it('should auto-focus amount field in create mode and set decimal inputmode', async () => {
    await renderForm(expenseCategory);
    const amountInput = screen.getByLabelText('Kwota');
    expect(amountInput).toHaveFocus();
    expect(amountInput).toHaveAttribute('inputmode', 'decimal');
  });

  it('should not auto-focus amount field in edit mode', async () => {
    const existingTransaction: Transaction = {
      id: 'tx-1',
      amount: -42.5,
      date: new Date(2026, 7, 15, 12, 0, 0).toISOString(),
      categoryId: 'food',
      accountId: 'default',
      comment: 'Lunch',
    };
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: mockDialogRef },
        {
          provide: MAT_DIALOG_DATA,
          useValue: { category: expenseCategory, transaction: existingTransaction },
        },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        provideNativeDateAdapter(),
      ],
    });
    expect(screen.getByLabelText('Kwota')).not.toHaveFocus();
  });

  it('should save expense with negative amount', async () => {
    const closeSpy = vi.fn();
    const user = userEvent.setup();
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: closeSpy, afterClosed: () => of(undefined) } },
        { provide: MAT_DIALOG_DATA, useValue: { category: expenseCategory } },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        provideNativeDateAdapter(),
      ],
    });
    await user.clear(screen.getByLabelText('Kwota'));
    await user.type(screen.getByLabelText('Kwota'), '42.50');
    await user.click(screen.getByRole('button', { name: /Zapisz/i }));
    expect(closeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: 'food',
        amount: -42.5,
        type: 'expense',
      }),
    );
  });

  it('should save income with positive amount', async () => {
    const closeSpy = vi.fn();
    const user = userEvent.setup();
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: closeSpy, afterClosed: () => of(undefined) } },
        { provide: MAT_DIALOG_DATA, useValue: { category: incomeCategory } },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        provideNativeDateAdapter(),
      ],
    });
    await user.clear(screen.getByLabelText('Kwota'));
    await user.type(screen.getByLabelText('Kwota'), '100');
    await user.click(screen.getByRole('button', { name: /Zapisz/i }));
    expect(closeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: 'income',
        amount: 100,
        type: 'income',
      }),
    );
  });

  it('should disable save button when amount is empty', async () => {
    await renderForm(expenseCategory);
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();
  });

  it('should save with subcategory', async () => {
    const closeSpy = vi.fn();
    const user = userEvent.setup();
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: closeSpy, afterClosed: () => of(undefined) } },
        { provide: MAT_DIALOG_DATA, useValue: { category: expenseCategory } },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        provideNativeDateAdapter(),
      ],
    });
    await user.clear(screen.getByLabelText('Kwota'));
    await user.type(screen.getByLabelText('Kwota'), '42.50');
    await user.type(screen.getByLabelText('Podkategoria (opcjonalna)'), 'Naprawa');
    await user.click(screen.getByRole('button', { name: /Zapisz/i }));
    expect(closeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: 'food',
        amount: -42.5,
        subcategory: 'Naprawa',
      }),
    );
  });

  it('should filter subcategories by query ignoring case and spaces', async () => {
    const { fixture } = await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: vi.fn(), afterClosed: () => of(undefined) } },
        { provide: MAT_DIALOG_DATA, useValue: { category: expenseCategory } },
        { provide: CategoryService, useValue: mockService },
        {
          provide: SubcategoryService,
          useValue: {
            getSubcategoriesAsync: () =>
              Promise.resolve([
                { id: 's1', categoryId: 'food', name: 'buty' },
                { id: 's2', categoryId: 'food', name: 'bluzy' },
                { id: 's3', categoryId: 'food', name: 'kurtka puchowa' },
              ]),
            upsertSubcategoryAsync: () => Promise.resolve(),
          },
        },
        provideNativeDateAdapter(),
      ],
    });
    const state = fixture.debugElement.injector.get(TransactionFormStateService);
    const subcategoryInput = screen.getByLabelText('Podkategoria (opcjonalna)');

    await vi.waitFor(
      () => {
        expect(state.subcategories.status()).toBe('resolved');
      },
      { timeout: 3000 },
    );

    const user = userEvent.setup();
    await user.click(subcategoryInput);

    const filterFor = async (query: string): Promise<string[]> => {
      await user.clear(subcategoryInput);
      if (query) {
        await user.type(subcategoryInput, query);
      }
      fixture.detectChanges();
      return screen.getAllByRole('option').map((o) => o.textContent?.trim() ?? '');
    };

    // Typing 'uz' should match 'bluzy' (contains 'uz')
    await expect(filterFor('uz')).resolves.toEqual(['bluzy']);

    // Typing 'but' should match 'buty'
    await expect(filterFor('but')).resolves.toEqual(['buty']);

    // Typing 'y' should match 'buty' and 'bluzy'
    await expect(filterFor('y')).resolves.toEqual(['buty', 'bluzy']);

    // Typing 'kurtkap' (ignoring spaces: 'kurtka puchowa' -> 'kurtkapuchowa') should match 'kurtka puchowa'
    await expect(filterFor('kurtkap')).resolves.toEqual(['kurtka puchowa']);

    // Empty query should return all subcategories
    await expect(filterFor('')).resolves.toHaveLength(3);
  });

  it('should select and toggle subcategory via quick chip', async () => {
    const { fixture } = await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: vi.fn(), afterClosed: () => of(undefined) } },
        { provide: MAT_DIALOG_DATA, useValue: { category: expenseCategory } },
        { provide: CategoryService, useValue: mockService },
        {
          provide: SubcategoryService,
          useValue: {
            getSubcategoriesAsync: () =>
              Promise.resolve([
                { id: 's1', categoryId: 'food', name: 'Biedronka' },
                { id: 's2', categoryId: 'food', name: 'Lidl' },
              ]),
            upsertSubcategoryAsync: () => Promise.resolve(),
          },
        },
        provideNativeDateAdapter(),
      ],
    });

    const chip = await screen.findByRole('button', { name: 'Biedronka' });
    const user = userEvent.setup();
    await user.click(chip);
    fixture.detectChanges();

    const subcategoryInput = screen.getByLabelText('Podkategoria (opcjonalna)') as HTMLInputElement;
    await vi.waitFor(() => {
      expect(subcategoryInput.value).toBe('Biedronka');
    });

    await user.click(chip);
    fixture.detectChanges();
    await vi.waitFor(() => {
      expect(subcategoryInput.value).toBe('');
    });
  });

  it('should show both expense and income categories when clicking the category chip', async () => {
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: vi.fn(), afterClosed: () => of(undefined) } },
        { provide: MAT_DIALOG_DATA, useValue: { category: expenseCategory } },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        provideNativeDateAdapter(),
      ],
    });
    const categoryChip = await screen.findByRole('button', { name: /Jedzenie/i });
    await userEvent.setup().click(categoryChip);

    const menuItems = screen.getAllByRole('menuitem');
    const menuTexts = menuItems.map((item) => item.textContent?.trim());
    expect(menuTexts.some((t) => t?.includes('Jedzenie'))).toBe(true);
    expect(menuTexts.some((t) => t?.includes('Zarobek'))).toBe(true);
  });

  it('should not render income/expense type toggle and should switch type via category menu', async () => {
    const closeSpy = vi.fn();
    const user = userEvent.setup();
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: closeSpy, afterClosed: () => of(undefined) } },
        { provide: MAT_DIALOG_DATA, useValue: { category: expenseCategory } },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        provideNativeDateAdapter(),
      ],
    });

    await screen.findByText('Jedzenie');
    expect(document.querySelector('mat-button-toggle-group')).toBeNull();

    await user.click(screen.getByRole('button', { name: /Jedzenie/i }));
    await user.click(screen.getByRole('menuitem', { name: /Zarobek/i }));

    expect(screen.getByRole('button', { name: /Zarobek/i })).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Kwota'));
    await user.type(screen.getByLabelText('Kwota'), '250');
    await user.click(screen.getByRole('button', { name: /Zapisz/i }));

    expect(closeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        categoryId: 'income',
        amount: 250,
        type: 'income',
      }),
    );
  });

  it('should close dialog on cancel', async () => {
    const closeSpy = vi.fn();
    const user = userEvent.setup();
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: closeSpy, afterClosed: () => of(undefined) } },
        { provide: MAT_DIALOG_DATA, useValue: { category: expenseCategory } },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        provideNativeDateAdapter(),
      ],
    });
    await user.click(screen.getByRole('button', { name: /Anuluj/i }));
    expect(closeSpy).toHaveBeenCalledWith();
  });

  describe('edit mode dirty check', () => {
    const existingTransaction: Transaction = {
      id: 'tx-1',
      amount: -42.5,
      date: new Date(2026, 7, 15, 12, 0, 0).toISOString(),
      categoryId: 'food',
      accountId: 'default',
      comment: 'Lunch',
    };

    const renderEditForm = (): ReturnType<typeof render<TransactionFormComponent>> =>
      render(TransactionFormComponent, {
        providers: [
          { provide: MatDialogRef, useValue: mockDialogRef },
          {
            provide: MAT_DIALOG_DATA,
            useValue: { category: expenseCategory, transaction: existingTransaction },
          },
          { provide: CategoryService, useValue: mockService },
          { provide: SubcategoryService, useValue: mockSubcategoryService },
          provideNativeDateAdapter(),
        ],
      });

    it('should disable save button when no changes are made in edit mode', async () => {
      await renderEditForm();
      expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();
    });

    it('should enable save button when amount is changed', async () => {
      const user = userEvent.setup();
      await renderEditForm();
      await user.clear(screen.getByLabelText('Kwota'));
      await user.type(screen.getByLabelText('Kwota'), '99.99');
      expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();
    });

    it('should enable save button when comment is changed', async () => {
      const user = userEvent.setup();
      await renderEditForm();
      await user.type(screen.getByLabelText('Komentarz (opcjonalny)'), ' changed');
      expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();
    });

    it('should enable save button when subcategory is changed', async () => {
      const user = userEvent.setup();
      await renderEditForm();
      await user.type(screen.getByLabelText('Podkategoria (opcjonalna)'), ' Nowa');
      expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();
    });

    it('should enable save button when category is changed', async () => {
      const user = userEvent.setup();
      await renderEditForm();
      await user.click(screen.getByRole('button', { name: /Jedzenie/i }));
      await user.click(screen.getByRole('menuitem', { name: /Transport/i }));
      expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();
    });

    it('should enable save button when date is changed', async () => {
      const user = userEvent.setup();
      await renderEditForm();
      const dateInput = screen.getByLabelText('Data');
      await user.clear(dateInput);
      await user.type(dateInput, '08/14/2026');
      await user.tab();
      expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();
    });

    it('should disable save again when changes are reverted', async () => {
      const user = userEvent.setup();
      await renderEditForm();
      await user.clear(screen.getByLabelText('Kwota'));
      await user.type(screen.getByLabelText('Kwota'), '99.99');
      expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();

      await user.clear(screen.getByLabelText('Kwota'));
      await user.type(screen.getByLabelText('Kwota'), '42.50');
      expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();
    });
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-1
  it('should include recurring data in dialog close when toggle is checked', async () => {
    const user = userEvent.setup();
    const closeSpy = vi.fn();
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: closeSpy, afterOpened: () => of(undefined) } },
        { provide: MAT_DIALOG_DATA, useValue: { category: expenseCategory } },
        { provide: CategoryService, useValue: mockService },
        {
          provide: SubcategoryService,
          useValue: {
            getSubcategoriesAsync: () => Promise.resolve([]),
            upsertSubcategoryAsync: () => Promise.resolve(),
          },
        },
        provideNativeDateAdapter(),
      ],
    });

    await user.type(screen.getByLabelText('Kwota'), '120');
    const toggle = screen.getByRole('switch', { name: /Ustaw jako wydatek cykliczny/i });
    await user.click(toggle);

    const dayInput = screen.getByLabelText('Dzień miesiąca');
    expect(dayInput).toHaveValue(new Date().getDate());
    await user.clear(dayInput);
    await user.type(dayInput, '5');

    await user.click(screen.getByRole('button', { name: /Zapisz/i }));

    expect(closeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: -120,
        isRecurring: true,
        recurringDayOfMonth: 5,
      }),
    );
  });

  it('should show recurring toggle in edit mode and enable save when toggled on', async () => {
    const user = userEvent.setup();
    const closeSpy = vi.fn();
    const existingTransaction: Transaction = {
      id: 'tx-1',
      amount: -42.5,
      date: new Date(2026, 7, 15, 12, 0, 0).toISOString(),
      categoryId: 'food',
      accountId: 'default',
      comment: 'Lunch',
    };
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: closeSpy, afterOpened: () => of(undefined) } },
        {
          provide: MAT_DIALOG_DATA,
          useValue: { category: expenseCategory, transaction: existingTransaction },
        },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        provideNativeDateAdapter(),
      ],
    });

    const toggle = screen.getByRole('switch', { name: /Ustaw jako wydatek cykliczny/i });
    expect(toggle).not.toBeChecked();
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();

    await user.click(toggle);
    expect(toggle).toBeChecked();
    expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();

    const dayInput = screen.getByLabelText('Dzień miesiąca');
    await user.clear(dayInput);
    await user.type(dayInput, '10');
    await user.click(screen.getByRole('button', { name: /Zapisz/i }));

    expect(closeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: -42.5,
        isRecurring: true,
        recurringDayOfMonth: 10,
      }),
    );
  });

  it('should prefill recurring toggle and day of month in edit mode when transaction has recurringRuleId', async () => {
    const existingTransaction: Transaction = {
      id: 'tx-rec',
      amount: -60,
      date: new Date(2026, 7, 15, 12, 0, 0).toISOString(),
      categoryId: 'food',
      accountId: 'default',
      recurringRuleId: 'rule-1',
    };
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: mockDialogRef },
        {
          provide: MAT_DIALOG_DATA,
          useValue: { category: expenseCategory, transaction: existingTransaction },
        },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        {
          provide: RecurringRuleService,
          useValue: {
            rules: () => [{ id: 'rule-1', dayOfMonth: 22 }],
          },
        },
        provideNativeDateAdapter(),
      ],
    });

    const toggle = screen.getByRole('switch', { name: /Ustaw jako wydatek cykliczny/i });
    await vi.waitFor(() => {
      expect(toggle).toBeChecked();
    });
    expect(screen.getByLabelText('Dzień miesiąca')).toHaveValue(22);
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();
  });

  it('should allow detaching recurring in edit mode and disable save when reverted', async () => {
    const user = userEvent.setup();
    const closeSpy = vi.fn();
    const existingTransaction: Transaction = {
      id: 'tx-rec-detach',
      amount: -60,
      date: new Date(2026, 7, 15, 12, 0, 0).toISOString(),
      categoryId: 'food',
      accountId: 'default',
      recurringRuleId: 'rule-1',
    };
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: closeSpy, afterOpened: () => of(undefined) } },
        {
          provide: MAT_DIALOG_DATA,
          useValue: { category: expenseCategory, transaction: existingTransaction },
        },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        {
          provide: RecurringRuleService,
          useValue: {
            rules: () => [{ id: 'rule-1', dayOfMonth: 22 }],
          },
        },
        provideNativeDateAdapter(),
      ],
    });

    const toggle = screen.getByRole('switch', { name: /Ustaw jako wydatek cykliczny/i });
    await vi.waitFor(() => {
      expect(toggle).toBeChecked();
    });

    await user.click(toggle);
    expect(toggle).not.toBeChecked();
    expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();

    // Reverting back ON should disable save again
    await user.click(toggle);
    expect(toggle).toBeChecked();
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();

    // Toggling OFF and saving should close with isRecurring: false
    await user.click(toggle);
    await user.click(screen.getByRole('button', { name: /Zapisz/i }));
    expect(closeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        isRecurring: false,
      }),
    );
  });

  it('should validate recurringDayOfMonth and track dirty state when day changes in edit mode', async () => {
    const user = userEvent.setup();
    const existingTransaction: Transaction = {
      id: 'tx-rec-day',
      amount: -60,
      date: new Date(2026, 7, 15, 12, 0, 0).toISOString(),
      categoryId: 'food',
      accountId: 'default',
      recurringRuleId: 'rule-1',
    };
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: mockDialogRef },
        {
          provide: MAT_DIALOG_DATA,
          useValue: { category: expenseCategory, transaction: existingTransaction },
        },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        {
          provide: RecurringRuleService,
          useValue: {
            rules: () => [{ id: 'rule-1', dayOfMonth: 22 }],
          },
        },
        provideNativeDateAdapter(),
      ],
    });

    const dayInput = screen.getByLabelText('Dzień miesiąca');
    await vi.waitFor(() => {
      expect(dayInput).toHaveValue(22);
    });
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();

    await user.clear(dayInput);
    await user.type(dayInput, '32');
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();

    await user.clear(dayInput);
    await user.type(dayInput, '0');
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();

    await user.clear(dayInput);
    await user.type(dayInput, '15');
    expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();
  });

  it('should disable save button for zero or negative amount via Signal Forms validation', async () => {
    const user = userEvent.setup();
    const { fixture } = await renderForm(expenseCategory);
    const state = fixture.debugElement.injector.get(TransactionFormStateService);
    const amountInput = screen.getByLabelText('Kwota');

    await user.type(amountInput, '0');
    expect(state.transactionForm.amount().invalid()).toBe(true);
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();

    await user.clear(amountInput);
    await user.type(amountInput, '-5');
    expect(state.transactionForm.amount().invalid()).toBe(true);
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();

    await user.clear(amountInput);
    await user.type(amountInput, '10');
    expect(state.transactionForm.amount().valid()).toBe(true);
    expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();
  });

  it('should reject fractional recurringDayOfMonth and ignore hidden field validation when recurring is toggled off', async () => {
    const user = userEvent.setup();
    await renderForm(expenseCategory);

    await user.type(screen.getByLabelText('Kwota'), '50');
    const toggle = screen.getByRole('switch', { name: /Ustaw jako wydatek cykliczny/i });
    await user.click(toggle);

    const dayInput = screen.getByLabelText('Dzień miesiąca');
    await user.clear(dayInput);
    await user.type(dayInput, '12.5');
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();

    await user.click(toggle);
    expect(screen.queryByLabelText('Dzień miesiąca')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();
  });

  it('should sync MatAutocomplete option selection and MatDatepicker input with Signal Forms model', async () => {
    const user = userEvent.setup();
    const closeSpy = vi.fn();
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: closeSpy, afterClosed: () => of(undefined) } },
        { provide: MAT_DIALOG_DATA, useValue: { category: expenseCategory } },
        { provide: CategoryService, useValue: mockService },
        {
          provide: SubcategoryService,
          useValue: {
            revision: signal(0).asReadonly(),
            getSubcategoriesAsync: () =>
              Promise.resolve([
                { id: 's1', categoryId: 'food', name: 'Biedronka' },
                { id: 's2', categoryId: 'food', name: 'Lidl' },
              ]),
            upsertSubcategoryAsync: () => Promise.resolve(),
          },
        },
        provideNativeDateAdapter(),
      ],
    });

    await user.type(screen.getByLabelText('Kwota'), '75');
    const subcategoryInput = screen.getByLabelText('Podkategoria (opcjonalna)');
    await user.click(subcategoryInput);
    await user.type(subcategoryInput, 'Lid');
    const option = await screen.findByRole('option', { name: 'Lidl' });
    await user.click(option);

    const dateInput = screen.getByLabelText('Data');
    await user.clear(dateInput);
    await user.type(dateInput, '10/15/2026');
    await user.tab();

    await user.click(screen.getByRole('button', { name: /Zapisz/i }));

    expect(closeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: -75,
        subcategory: 'Lidl',
      }),
    );
    const savedArg = closeSpy.mock.calls[0][0] as { date: string };
    const savedDate = new Date(savedArg.date);
    expect(savedDate.getFullYear()).toBe(2026);
    expect(savedDate.getMonth()).toBe(9);
    expect(savedDate.getDate()).toBe(15);
  });

  it('should disable save button when date is cleared or invalid', async () => {
    const user = userEvent.setup();
    await renderForm(expenseCategory);

    await user.type(screen.getByLabelText('Kwota'), '20');
    expect(screen.getByRole('button', { name: /Zapisz/i })).not.toBeDisabled();

    const dateInput = screen.getByLabelText('Data');
    await user.clear(dateInput);
    await user.tab();
    expect(screen.getByRole('button', { name: /Zapisz/i })).toBeDisabled();
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-1
  it('should display recurring income toggle label and save positive recurring income', async () => {
    const user = userEvent.setup();
    const closeSpy = vi.fn();
    await render(TransactionFormComponent, {
      providers: [
        { provide: MatDialogRef, useValue: { close: closeSpy, afterOpened: () => of(undefined) } },
        { provide: MAT_DIALOG_DATA, useValue: { category: incomeCategory } },
        { provide: CategoryService, useValue: mockService },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
        provideNativeDateAdapter(),
      ],
    });

    await user.type(screen.getByLabelText('Kwota'), '5000');
    const toggle = screen.getByRole('switch', { name: /Ustaw jako przychód cykliczny/i });
    expect(toggle).toBeInTheDocument();
    await user.click(toggle);

    const dayInput = screen.getByLabelText('Dzień miesiąca');
    await user.clear(dayInput);
    await user.type(dayInput, '10');

    await user.click(screen.getByRole('button', { name: /Zapisz/i }));

    expect(closeSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        amount: 5000,
        type: 'income',
        isRecurring: true,
        recurringDayOfMonth: 10,
      }),
    );
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-1
  it('should update recurring toggle label reactively when switching from expense to income category', async () => {
    const user = userEvent.setup();
    await renderForm(expenseCategory);

    expect(
      screen.getByRole('switch', { name: /Ustaw jako wydatek cykliczny/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Jedzenie/i }));
    await user.click(screen.getByRole('menuitem', { name: /Zarobek/i }));

    expect(
      screen.getByRole('switch', { name: /Ustaw jako przychód cykliczny/i }),
    ).toBeInTheDocument();
  });
});
