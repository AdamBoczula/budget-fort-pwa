// spec: docs/specs/transaction/recurring-transactions.md

import { test, expect } from '@playwright/test';
import { setGuestMode } from './utils/auth-e2e-utils';

test.describe('Recurring Transactions E2E', () => {
  test.beforeEach(async ({ page }) => {
    await setGuestMode(page);
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  // covers: docs/specs/transaction/recurring-transactions.md#AC-6
  test('should display recurring section in settings and allow adding a new recurring expense rule', async ({
    page,
  }) => {
    await page.goto('/feature-transaction/settings');

    // Verify recurring section header
    const section = page.getByTestId('settings-recurring-section');
    await expect(section).toBeVisible({ timeout: 10000 });
    await expect(
      section.getByRole('heading', { name: 'Transakcje cykliczne', level: 2 }),
    ).toBeVisible();

    // Open Add Recurring Rule dialog
    const addBtn = page.getByTestId('add-recurring-rule-btn');
    await expect(addBtn).toBeVisible();
    await addBtn.click();

    // Dialog should open
    const dialog = page.locator('mat-dialog-container');
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await expect(dialog.getByRole('heading', { name: 'Dodaj transakcję cykliczną' })).toBeVisible();

    // Select expense category
    await page.getByTestId('recurring-dialog-category').click();
    await page.locator('mat-optgroup[label="Wydatek"] mat-option').first().click();

    // Enter amount
    await page.getByTestId('recurring-dialog-amount').fill('150');

    // Enter description
    await page.getByTestId('recurring-dialog-comment').fill('Karnet siłownia');

    // Save
    await page.getByTestId('recurring-dialog-save').click();
    await expect(dialog).toBeHidden();

    // Verify expense item appeared in list with negative amount and expenses summary
    const expenseItem = page.getByTestId('recurring-item').filter({ hasText: 'Karnet siłownia' });
    await expect(expenseItem).toBeVisible();
    const expenseAmount = expenseItem.getByTestId('recurring-item-amount');
    await expect(expenseAmount).toContainText(/^\s*-/);
    await expect(expenseAmount).toContainText(/150/);

    const summary = page.getByTestId('recurring-summary');
    await expect(summary).toBeVisible();
    const totalExpenses = summary.getByTestId('recurring-total-expenses');
    await expect(totalExpenses).toBeVisible();
    await expect(totalExpenses).toContainText(/^\s*-/);
    await expect(totalExpenses).toContainText(/150/);
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-4
  // covers: docs/specs/transaction/recurring-transactions.md#AC-6
  test('should allow adding a recurring income rule in settings and display income summary', async ({
    page,
  }) => {
    await page.goto('/feature-transaction/settings');

    const section = page.getByTestId('settings-recurring-section');
    await expect(section).toBeVisible({ timeout: 10000 });

    // Open Add Recurring Rule dialog
    await page.getByTestId('add-recurring-rule-btn').click();

    const dialog = page.locator('mat-dialog-container');
    await expect(dialog).toBeVisible({ timeout: 5000 });
    await expect(dialog.getByRole('heading', { name: 'Dodaj transakcję cykliczną' })).toBeVisible();

    // Select income category from Przychód optgroup
    await page.getByTestId('recurring-dialog-category').click();
    await page.locator('mat-optgroup[label="Przychód"] mat-option').first().click();

    // Enter amount and description
    await page.getByTestId('recurring-dialog-amount').fill('5000');
    await page.getByTestId('recurring-dialog-comment').fill('Wynagrodzenie');

    // Save
    await page.getByTestId('recurring-dialog-save').click();
    await expect(dialog).toBeHidden();

    // Verify income item appears with positive amount (no leading minus)
    const incomeItem = page.getByTestId('recurring-item').filter({ hasText: 'Wynagrodzenie' });
    await expect(incomeItem).toBeVisible();
    const incomeAmount = incomeItem.getByTestId('recurring-item-amount');
    await expect(incomeAmount).toBeVisible();
    await expect(incomeAmount).not.toContainText(/^\s*-/);
    await expect(incomeAmount).toContainText(/5\s*000/);

    // Verify income summary is visible
    const summary = page.getByTestId('recurring-summary');
    await expect(summary).toBeVisible();
    const totalIncome = summary.getByTestId('recurring-total-income');
    await expect(totalIncome).toBeVisible();
    await expect(totalIncome).toContainText(/5\s*000/);
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-1
  test('should show expense recurring toggle in transaction form dialog', async ({ page }) => {
    await page.goto('/feature-transaction/home');

    // Click quick add category button to open transaction form
    const categoryBtn = page
      .locator('button.category-btn, .categories-quick-add .category-card')
      .first();
    await expect(categoryBtn).toBeVisible({ timeout: 10000 });
    await categoryBtn.click();

    // Verify transaction form dialog opens
    await expect(page.locator('mat-dialog-container')).toBeVisible({ timeout: 5000 });

    // Verify expense recurring toggle label
    const recurringToggle = page
      .locator('mat-slide-toggle')
      .filter({ hasText: 'Ustaw jako wydatek cykliczny' });
    await expect(recurringToggle).toBeVisible();
    await expect(page.getByText('Ustaw jako przychód cykliczny')).toBeHidden();

    // Toggle on
    await recurringToggle.click();

    // Day of month field should now be visible and prefilled with current day
    const dayField = page.getByLabel('Dzień miesiąca');
    await expect(dayField).toBeVisible();
    await expect(dayField).toHaveValue(String(new Date().getDate()));
  });

  // covers: docs/specs/transaction/recurring-transactions.md#AC-1
  test('should show income recurring toggle in transaction form dialog when opened from income FAB', async ({
    page,
  }) => {
    await page.goto('/feature-transaction/home');

    // Open FAB speed-dial and select income
    const fabTrigger = page.getByRole('button', { name: 'Dodaj transakcję' });
    await expect(fabTrigger).toBeVisible({ timeout: 10000 });
    await fabTrigger.click();

    const incomeAction = page.getByRole('button', { name: 'Dodaj przychód' });
    await expect(incomeAction).toBeVisible();
    await incomeAction.click();

    // Verify transaction form dialog opens
    await expect(page.locator('mat-dialog-container')).toBeVisible({ timeout: 5000 });

    // Verify income recurring toggle label (and not expense label)
    const recurringToggle = page
      .locator('mat-slide-toggle')
      .filter({ hasText: 'Ustaw jako przychód cykliczny' });
    await expect(recurringToggle).toBeVisible();
    await expect(page.getByText('Ustaw jako wydatek cykliczny')).toBeHidden();

    // Toggle on
    await recurringToggle.click();

    // Day of month field should now be visible and prefilled with current day
    const dayField = page.getByLabel('Dzień miesiąca');
    await expect(dayField).toBeVisible();
    await expect(dayField).toHaveValue(String(new Date().getDate()));
  });
});
