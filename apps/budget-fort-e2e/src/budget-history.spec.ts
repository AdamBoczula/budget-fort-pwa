// spec: docs/specs/budget/przeglad-historii-budzetu.md
// spec: docs/specs/budget/future-month-budget-planning.md
// Tests for budget history browsing, +1 month planning, and sticky total summary

import { test, expect } from '@playwright/test';
import { setGuestMode } from './utils/auth-e2e-utils';
import { clearBudgetData } from './utils/seed-budget';

test.describe('Budget History – period selector and read-only mode', () => {
  test.beforeEach(async ({ page }) => {
    await setGuestMode(page);
    await page.goto('/budget');
    // Wait for either the budget page or a redirect
    await page.waitForLoadState('domcontentloaded');

    // If the budget page loaded, wait for it to finish loading
    const title = page.getByText('Budżet miesięczny').first();
    if (await title.isVisible({ timeout: 2000 }).catch(() => false)) {
      await expect(page.locator('.settings-budget__loading')).not.toBeVisible({
        timeout: 5000,
      });
    }
  });

  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-1
  test('AC-1: Budget screen has period selector on load', async ({ page }) => {
    // The period selector is built into the budget screen now
    const periodSelector = page.locator('.period-selector');
    await expect(periodSelector).toBeVisible({ timeout: 5000 });

    // The period selector should have navigation arrows
    const leftArrow = periodSelector.getByRole('button', { name: /poprzedni okres/i });
    const rightArrow = periodSelector.getByRole('button', { name: /następny okres/i });
    await expect(leftArrow).toBeVisible({ timeout: 3000 });
    await expect(rightArrow).toBeVisible({ timeout: 3000 });

    // Verify mode toggle buttons exist (Miesiąc / Rok) — they render as radio buttons in mat-button-toggle-group
    await expect(periodSelector.getByRole('radio', { name: /Miesiąc/i })).toBeVisible({
      timeout: 3000,
    });
    await expect(periodSelector.getByRole('radio', { name: /Rok/i })).toBeVisible({
      timeout: 3000,
    });
  });

  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-2
  test('AC-2: Navigate to previous month – read-only mode (no limits, no save button)', async ({
    page,
  }) => {
    // First verify we're in edit mode (current month)
    const saveButton = page.getByRole('button', { name: /Zapisz/i });

    // Navigate to previous month
    const leftArrow = page
      .locator('.period-selector')
      .getByRole('button', { name: /poprzedni okres/i });
    await expect(leftArrow).toBeEnabled({ timeout: 3000 });
    await leftArrow.click();

    // Wait for the page to update
    await page.waitForLoadState('domcontentloaded');

    // In read-only mode: limits section and save button should be hidden
    await expect(page.getByText('Limity kategorii').first()).not.toBeVisible({ timeout: 3000 });
    await expect(saveButton).not.toBeVisible({ timeout: 3000 });
    await expect(page.getByText('Kopiuj limity z poprzedniego').first()).not.toBeVisible({
      timeout: 3000,
    });

    // But the spending card should still be visible
    await expect(page.locator('budget-period-summary-card').first()).toBeVisible({ timeout: 3000 });
  });

  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-3
  test('AC-3: Return to current month – edit mode restored', async ({ page }) => {
    // Navigate to previous month first
    const leftArrow = page
      .locator('.period-selector')
      .getByRole('button', { name: /poprzedni okres/i });
    await leftArrow.click();
    await page.waitForLoadState('domcontentloaded');

    // Now navigate back to current month
    const rightArrow = page
      .locator('.period-selector')
      .getByRole('button', { name: /następny okres/i });
    await expect(rightArrow).toBeVisible({ timeout: 3000 });
    await rightArrow.click();

    // Verify right arrow is enabled (can plan +1 month ahead)
    await expect(rightArrow).toBeEnabled({ timeout: 3000 });

    // Verify edit mode is restored and quick-add transaction action is not rendered on budget screen
    await expect(page.getByText('Budżet miesięczny').first()).toBeVisible({ timeout: 3000 });
    await expect(page.getByText('Limity kategorii').first()).toBeVisible({ timeout: 3000 });
    await expect(page.getByRole('button', { name: /Zapisz/i })).toBeVisible({ timeout: 3000 });
    await expect(page.getByText('Dodaj transakcję')).not.toBeVisible({ timeout: 2000 });
  });

  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-9
  // covers: docs/specs/budget/future-month-budget-planning.md#AC-1
  // covers: docs/specs/budget/future-month-budget-planning.md#AC-2
  test('AC-9 / Future AC-1: Next month (+1) is editable and further future months are blocked', async ({
    page,
  }) => {
    const rightArrow = page
      .locator('.period-selector')
      .getByRole('button', { name: /następny okres/i });

    // On current month, next arrow is enabled to allow planning +1 month ahead
    await expect(rightArrow).toBeVisible({ timeout: 3000 });
    await expect(rightArrow).toBeEnabled({ timeout: 3000 });

    await rightArrow.click();
    await page.waitForLoadState('domcontentloaded');

    // On +1 month: edit mode is active and next arrow becomes disabled (strict +1 limit)
    await expect(page.getByText('Limity kategorii').first()).toBeVisible({ timeout: 3000 });
    await expect(page.getByRole('button', { name: /Zapisz/i })).toBeVisible({ timeout: 3000 });
    await expect(rightArrow).toBeDisabled({ timeout: 3000 });
  });

  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-10
  test('AC-10: Year mode shows yearly data', async ({ page }) => {
    const periodSelector = page.locator('.period-selector');

    // Switch to year mode
    const yearToggle = periodSelector.getByRole('radio', { name: /Rok/i });
    await expect(yearToggle).toBeVisible({ timeout: 3000 });
    await yearToggle.click();
    await page.waitForLoadState('domcontentloaded');

    // The period label should now show a year (e.g., "2026")
    const periodLabel = periodSelector.locator('.period-selector__label');
    await expect(periodLabel).toHaveText(/^\s*\d{4}\s*$/, { timeout: 5000 });

    // Navigate to previous year
    const leftArrow = periodSelector.getByRole('button', { name: /poprzedni okres/i });
    await leftArrow.click();
    await page.waitForLoadState('domcontentloaded');

    // In year mode for a past year – read-only (no limits, no save)
    await expect(page.getByText('Limity kategorii').first()).not.toBeVisible({ timeout: 3000 });
    await expect(page.getByRole('button', { name: /Zapisz/i })).not.toBeVisible({ timeout: 3000 });
  });

  // covers: docs/specs/budget/przeglad-historii-budzetu.md#AC-12
  test('AC-12: Refresh returns to current month (default state)', async ({ page }) => {
    // Navigate to a previous month
    const leftArrow = page
      .locator('.period-selector')
      .getByRole('button', { name: /poprzedni okres/i });
    await leftArrow.click();
    await page.waitForLoadState('domcontentloaded');

    // Refresh the page
    await page.reload();
    await page.waitForLoadState('domcontentloaded');

    // Wait for budget page to load
    await expect(page.getByText('Budżet miesięczny').first()).toBeVisible({
      timeout: 5000,
    });

    // Verify we're on the current month (next arrow enabled for +1 planning)
    const rightArrow = page
      .locator('.period-selector')
      .getByRole('button', { name: /następny okres/i });
    await expect(rightArrow).toBeEnabled({ timeout: 3000 });

    // Verify edit mode (limits section visible)
    await expect(page.getByText('Limity kategorii').first()).toBeVisible({ timeout: 3000 });
    await expect(page.getByRole('button', { name: /Zapisz/i })).toBeVisible({ timeout: 3000 });
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-3
  test('should plan next month budget independently without overwriting current month', async ({
    page,
  }) => {
    await expect(page.locator('.period-selector')).toBeVisible({ timeout: 5000 });
    await clearBudgetData(page);
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByText('Budżet miesięczny').first()).toBeVisible({ timeout: 5000 });

    const firstLimitInput = page.locator('budget-category-card input[type="number"]').first();
    await expect(firstLimitInput).toBeVisible({ timeout: 5000 });
    await firstLimitInput.fill('1200');

    await page.getByRole('button', { name: /Zapisz/i }).click();
    await expect(page.getByText('Zapisano limity budżetu.')).toBeVisible({ timeout: 5000 });

    // Switch to +1 month
    const rightArrow = page
      .locator('.period-selector')
      .getByRole('button', { name: /następny okres/i });
    await rightArrow.click();
    await expect(rightArrow).toBeDisabled({ timeout: 3000 });

    // Next month starts with 0 for unplanned month
    await expect(firstLimitInput).toHaveValue('0', { timeout: 5000 });
    await firstLimitInput.fill('2500');
    await page.getByRole('button', { name: /Zapisz/i }).click();
    await expect(page.getByText('Zapisano limity budżetu.')).toBeVisible({ timeout: 5000 });

    // Go back to current month and verify original limit remained 1200
    const leftArrow = page
      .locator('.period-selector')
      .getByRole('button', { name: /poprzedni okres/i });
    await leftArrow.click();
    await expect(page.getByText('Budżet miesięczny').first()).toBeVisible({ timeout: 5000 });
    await expect(firstLimitInput).toHaveValue('1200', { timeout: 5000 });

    // Reload and navigate back to +1 month to verify persistence
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByText('Budżet miesięczny').first()).toBeVisible({ timeout: 5000 });
    await rightArrow.click();
    await expect(firstLimitInput).toHaveValue('2500', { timeout: 5000 });
  });

  // covers: docs/specs/budget/future-month-budget-planning.md#AC-6
  test('should keep sticky total budgeted summary visible when scrolling down and update live', async ({
    page,
  }) => {
    await expect(page.locator('.period-selector')).toBeVisible({ timeout: 5000 });
    await page.setViewportSize({ width: 390, height: 640 });
    await clearBudgetData(page);
    await page.reload();
    await page.waitForLoadState('domcontentloaded');
    await expect(page.getByText('Budżet miesięczny').first()).toBeVisible({ timeout: 5000 });
    await expect(page.locator('budget-category-card').first()).toBeVisible({ timeout: 5000 });

    const lastCard = page.locator('budget-category-card').last();
    await lastCard.scrollIntoViewIfNeeded();

    const stickyBar = page.getByTestId('budget-sticky-summary');
    await expect(stickyBar).toBeVisible({ timeout: 3000 });
    await expect(stickyBar).toBeInViewport();

    const lastInput = lastCard.locator('input[type="number"]');
    await lastInput.fill('777');

    const stickyTotal = page.getByTestId('sticky-overall-budget');
    await expect(stickyTotal).toContainText('777', { timeout: 3000 });
  });
});
