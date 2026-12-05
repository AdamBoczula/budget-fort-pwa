// spec: docs/specs/transaction/recurring-transactions.md

import { signal } from '@angular/core';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { CategoryService, RecurringTransactionRule } from '@data-access-transaction';
import { RecurringEditDialogComponent } from './recurring-edit-dialog';

describe('RecurringEditDialogComponent', () => {
  const mockCategories = [{ id: 'housing', name: 'Mieszkanie', colorHex: '#3b82f6', icon: 'home' }];
  const mockCategoryService = {
    categories: signal(mockCategories).asReadonly(),
    getCategoriesAsync: vi.fn().mockResolvedValue(mockCategories),
  };

  function createMockDialogRef(): MatDialogRef<RecurringEditDialogComponent> {
    return { close: vi.fn() } as unknown as MatDialogRef<RecurringEditDialogComponent>;
  }

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  it('should prefill dayOfMonth with the current day when creating a new rule', async () => {
    await render(RecurringEditDialogComponent, {
      providers: [
        { provide: CategoryService, useValue: mockCategoryService },
        { provide: MatDialogRef, useValue: createMockDialogRef() },
      ],
    });

    const dayInput = screen.getByTestId('recurring-dialog-day');
    expect(dayInput).toHaveValue(new Date().getDate());
    expect(screen.getByTestId('recurring-dialog-save')).toBeDisabled();
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  it('should keep existing rule dayOfMonth when editing a rule', async () => {
    const existingRule: RecurringTransactionRule = {
      id: 'rule-1',
      amount: 100,
      categoryId: 'housing',
      accountId: 'default',
      dayOfMonth: 5,
      startDate: '2026-01-01',
      lastGeneratedMonth: '2026-11',
      isActive: true,
      updatedAt: '2026-11-01T00:00:00.000Z',
    };

    await render(RecurringEditDialogComponent, {
      providers: [
        { provide: CategoryService, useValue: mockCategoryService },
        { provide: MatDialogRef, useValue: createMockDialogRef() },
        { provide: MAT_DIALOG_DATA, useValue: { rule: existingRule } },
      ],
    });

    const dayInput = screen.getByTestId('recurring-dialog-day');
    expect(dayInput).toHaveValue(5);
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  it('should validate amount (> 0) and dayOfMonth (1-31) before enabling save', async () => {
    const user = userEvent.setup();
    const existingRule: RecurringTransactionRule = {
      id: 'rule-1',
      amount: 100,
      categoryId: 'housing',
      accountId: 'default',
      dayOfMonth: 5,
      startDate: '2026-01-01',
      lastGeneratedMonth: '2026-11',
      isActive: true,
      updatedAt: '2026-11-01T00:00:00.000Z',
    };

    await render(RecurringEditDialogComponent, {
      providers: [
        { provide: CategoryService, useValue: mockCategoryService },
        { provide: MatDialogRef, useValue: createMockDialogRef() },
        { provide: MAT_DIALOG_DATA, useValue: { rule: existingRule } },
      ],
    });

    const saveBtn = screen.getByTestId('recurring-dialog-save');
    const amountInput = screen.getByTestId('recurring-dialog-amount');
    const dayInput = screen.getByTestId('recurring-dialog-day');

    expect(saveBtn).toBeEnabled();

    await user.clear(amountInput);
    await user.type(amountInput, '0');
    expect(saveBtn).toBeDisabled();

    await user.clear(amountInput);
    await user.type(amountInput, '150');
    expect(saveBtn).toBeEnabled();

    await user.clear(dayInput);
    await user.type(dayInput, '32');
    expect(saveBtn).toBeDisabled();

    await user.clear(dayInput);
    await user.type(dayInput, '0');
    expect(saveBtn).toBeDisabled();
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  it('should close dialog with trimmed payload (or undefined comment) on save and close empty on cancel', async () => {
    const user = userEvent.setup();
    const dialogRef = createMockDialogRef();

    await render(RecurringEditDialogComponent, {
      providers: [
        { provide: CategoryService, useValue: mockCategoryService },
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    });

    await user.click(screen.getByTestId('recurring-dialog-category'));
    await user.click(await screen.findByRole('option', { name: /Mieszkanie/i }));
    await user.type(screen.getByTestId('recurring-dialog-amount'), '2500');
    const dayInput = screen.getByTestId('recurring-dialog-day');
    await user.clear(dayInput);
    await user.type(dayInput, '15');
    await user.type(screen.getByTestId('recurring-dialog-comment'), '   ');

    const saveBtn = screen.getByTestId('recurring-dialog-save');
    expect(saveBtn).toBeEnabled();
    await user.click(saveBtn);

    expect(dialogRef.close).toHaveBeenCalledWith({
      categoryId: 'housing',
      amount: 2500,
      dayOfMonth: 15,
      comment: undefined,
    });

    await user.click(screen.getByRole('button', { name: /anuluj/i }));
    expect(dialogRef.close).toHaveBeenCalledWith();
  });
});
