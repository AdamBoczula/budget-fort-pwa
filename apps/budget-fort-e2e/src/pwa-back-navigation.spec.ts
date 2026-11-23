// spec: docs/specs/pwa/02-pwa-back-navigation.md

import { test, expect } from '@playwright/test';
import { setGuestMode } from './utils/auth-e2e-utils';

test.describe('PWA Back Navigation', () => {
  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-1
  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-2
  test('AC-1 & AC-2: Back closes MatDialog and programmatic close leaves clean history', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setGuestMode(page);
    await page.goto('/home');
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 5000 });

    // Open transaction form dialog
    await page.locator('.categories-quick-add__grid .category-card').first().click();
    await expect(page.locator('transaction-form-dialog')).toBeVisible({ timeout: 3000 });

    // Back closes dialog and keeps user on /home
    await page.goBack();
    await expect(page.locator('transaction-form-dialog')).toBeHidden({ timeout: 3000 });
    await expect(page).toHaveURL(/\/home$/);

    // Open dialog again and close programmatically via header close button
    await page.locator('.categories-quick-add__grid .category-card').first().click();
    await expect(page.locator('transaction-form-dialog')).toBeVisible({ timeout: 3000 });
    await page.locator('.form-header__close').click();
    await expect(page.locator('transaction-form-dialog')).toBeHidden({ timeout: 3000 });

    // Navigate to /settings, then press Back once — should return immediately to /home
    await page.locator('[data-testid="transaction-bottom-nav"]').getByText('Ustawienia').click();
    await expect(page).toHaveURL(/\/settings$/);

    await page.goBack();
    await expect(page).toHaveURL(/\/home$/);
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-3
  test('AC-3: Back closes navigation drawer and drawer link navigation works cleanly', async ({
    page,
  }) => {
    await setGuestMode(page);
    await page.goto('/home');
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 5000 });

    const menuBtn = page.getByRole('button', { name: /otworz nawigacj/i });
    await menuBtn.click();
    await expect(page.locator('transaction-navigation-drawer')).toBeVisible({ timeout: 3000 });

    // Back closes drawer without leaving /home
    await page.goBack();
    await expect(page.locator('transaction-navigation-drawer')).toBeHidden({ timeout: 3000 });
    await expect(page).toHaveURL(/\/home$/);

    // Open drawer again and click Budżet
    await menuBtn.click();
    await expect(page.locator('transaction-navigation-drawer')).toBeVisible({ timeout: 3000 });
    await page.locator('transaction-navigation-drawer').getByText('Budżet').first().click();

    await expect(page.locator('transaction-navigation-drawer')).toBeHidden({ timeout: 3000 });
    await expect(page).toHaveURL(/\/budget$/);
    await expect(page.getByText('Budżet miesięczny').first()).toBeVisible({ timeout: 5000 });

    await page.goBack();
    await expect(page).toHaveURL(/\/home$/);
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-4
  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-5
  test('AC-4 & AC-5: Secondary tabs follow Option A and clicking Start returns cleanly without loop', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await setGuestMode(page);
    await page.goto('/home');
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 5000 });

    const bottomNav = page.locator('[data-testid="transaction-bottom-nav"]');
    await bottomNav.getByText('Analiza').click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await bottomNav.getByText('Budżet').click();
    await expect(page).toHaveURL(/\/budget$/);

    await bottomNav.getByText('Ustawienia').click();
    await expect(page).toHaveURL(/\/settings$/);

    // Single Back returns directly to /home (skipping /budget and /dashboard)
    await page.goBack();
    await expect(page).toHaveURL(/\/home$/);

    // Clicking Start from /dashboard pops back cleanly without leaving /dashboard below /home
    await bottomNav.getByText('Analiza').click();
    await expect(page).toHaveURL(/\/dashboard$/);

    await bottomNav.getByText('Start').click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 5000 });
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-6
  test('AC-6: Direct entry on /settings returns to /home on Back after user interaction', async ({
    page,
  }) => {
    await setGuestMode(page);
    await page.goto('/settings');
    await expect(page.getByText('Kategorie i podkategorie').first()).toBeVisible({ timeout: 5000 });

    // Trigger user activation before pressing Back
    await page.getByText('Kategorie i podkategorie').first().click();

    await page.goBack();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 5000 });
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-7
  test('AC-7: Standalone PWA on /home shows double-back exit snackbar on first Back', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      const origMatchMedia = window.matchMedia.bind(window);
      window.matchMedia = (query: string): MediaQueryList => {
        if (query === '(display-mode: standalone)') {
          return {
            matches: true,
            media: query,
            onchange: null,
            addListener: () => undefined,
            removeListener: () => undefined,
            addEventListener: () => undefined,
            removeEventListener: () => undefined,
            dispatchEvent: () => false,
          } as MediaQueryList;
        }
        return origMatchMedia(query);
      };
    });

    await setGuestMode(page);
    await page.goto('/home');
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 5000 });

    // User activation arms the root exit guard
    await page.locator('.categories-quick-add__title').click();

    await page.goBack();
    await expect(page).toHaveURL(/\/home$/);
    await expect(
      page.locator('.mat-mdc-snack-bar-container').getByText('Naciśnij ponownie, aby wyjść'),
    ).toBeVisible({ timeout: 3000 });
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-8
  test('AC-8: Non-standalone browser does not show double-back exit snackbar on /home', async ({
    page,
  }) => {
    await setGuestMode(page);
    await page.goto('/home');
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 5000 });

    await page.locator('.categories-quick-add__title').click();

    const snackbar = page.locator('.mat-mdc-snack-bar-container');
    await expect(snackbar.getByText('Naciśnij ponownie, aby wyjść')).toHaveCount(0);
  });

  // covers: docs/specs/pwa/02-pwa-back-navigation.md#AC-9
  test('AC-9: Login and logout use replaceUrl so Back does not return to /auth/login or /home', async ({
    page,
  }) => {
    await page.goto('/auth/login');
    await page.evaluate(() => localStorage.clear());
    await page.reload();

    const lengthBeforeLogin = await page.evaluate(() => window.history.length);

    await page.locator('.bf-auth-page__guest-btn').click();
    await expect(page).toHaveURL(/\/home$/);
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 10000 });

    const lengthAfterLogin = await page.evaluate(() => window.history.length);
    expect(lengthAfterLogin).toBe(lengthBeforeLogin);

    await page.locator('.transaction-header-toolbar__logout-btn').click();
    await expect(page).toHaveURL(/\/auth\/login/);

    const lengthAfterLogout = await page.evaluate(() => window.history.length);
    expect(lengthAfterLogout).toBe(lengthAfterLogin);
  });
});
