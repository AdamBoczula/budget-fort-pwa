// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { test, expect, type Page } from '@playwright/test';
import { setGuestMode } from './utils/auth-e2e-utils';

type MockLanguageModelConfig = {
  initialAvailability: 'available' | 'downloadable';
};

async function installWebMcpAndGeminiMock(
  page: Page,
  config: MockLanguageModelConfig,
): Promise<void> {
  await page.addInitScript(({ initialAvailability }) => {
    const registeredTools = new Map<string, unknown>();
    Object.defineProperty(document, 'modelContext', {
      configurable: true,
      value: {
        registerTool: async (tool: { name: string }) => {
          registeredTools.set(tool.name, tool);
        },
        unregisterTool: async (name: string) => {
          registeredTools.delete(name);
        },
      },
    });

    let currentAvailability = initialAvailability;
    let firstCategoryId = '';

    (globalThis as Record<string, unknown>)['LanguageModel'] = {
      availability: async () => currentAvailability,
      create: async (options?: {
        monitor?: (m: {
          addEventListener: (type: string, cb: (ev: Event) => void) => void;
        }) => void;
      }) => {
        if (currentAvailability === 'downloadable' && options?.monitor) {
          const listeners: Array<(ev: Event) => void> = [];
          options.monitor({
            addEventListener: (_type, cb) => listeners.push(cb),
          });
          const progressEvent = Object.assign(new Event('downloadprogress'), {
            loaded: 0.5,
            total: 1,
          });
          listeners.forEach((cb) => cb(progressEvent));
          await new Promise((resolve) => setTimeout(resolve, 120));
          currentAvailability = 'available';
        }

        let phase: 'idle' | 'await_categories' | 'await_summary' | 'await_add_tx' = 'idle';

        return {
          prompt: async (input: string) => {
            if (input.includes('Tool "list_categories" returned JSON:')) {
              const jsonMatch = input.match(/returned JSON:\n([\s\S]*?)\nProceed/);
              if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[1]) as {
                  ok: boolean;
                  data?: { categories: Array<{ id: string; transactionType: string }> };
                };
                const expenseCat = parsed.data?.categories.find(
                  (c) => c.transactionType === 'expense',
                );
                firstCategoryId = expenseCat?.id ?? '';
              }
              phase = 'await_add_tx';
              return JSON.stringify({
                action: 'call_tool',
                toolName: 'add_transaction',
                arguments: {
                  amount: 45,
                  categoryId: firstCategoryId,
                  comment: 'Kawa ze specyfikacji',
                },
              });
            }

            if (input.includes('Tool "get_budget_summary" returned JSON:')) {
              phase = 'idle';
              return JSON.stringify({
                action: 'final_answer',
                answer: 'Podsumowanie miesiąca jest gotowe.',
              });
            }

            if (input.includes('Tool "add_transaction" returned JSON:')) {
              phase = 'idle';
              return JSON.stringify({
                action: 'final_answer',
                answer: 'Dodano wydatek 45,00 zł.',
              });
            }

            if (input.includes('was cancelled by the user')) {
              phase = 'idle';
              return JSON.stringify({
                action: 'final_answer',
                answer: 'Rozumiem, anulowano dodanie wydatku.',
              });
            }

            if (/podsumuj/i.test(input)) {
              phase = 'await_summary';
              return JSON.stringify({
                action: 'call_tool',
                toolName: 'get_budget_summary',
                arguments: {},
              });
            }

            if (/dodaj wydatek/i.test(input)) {
              phase = 'await_categories';
              return JSON.stringify({
                action: 'call_tool',
                toolName: 'list_categories',
                arguments: {},
              });
            }

            void phase;
            return JSON.stringify({
              action: 'final_answer',
              answer: 'Gotowe.',
            });
          },
          destroy: () => undefined,
        };
      },
    };
  }, config);
}

test.describe('Local AI Chat Sidebar (Gemini Nano + WebMCP)', () => {
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-1
  test('AC-1: should hide AI chat trigger when WebMCP or Gemini Nano is unavailable', async ({
    page,
  }) => {
    await setGuestMode(page);
    await page.goto('/home');
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 5000 });

    await expect(page.getByTestId('ai-chat-trigger')).toHaveCount(0);
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-2
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-5
  test('AC-2 & AC-5: should show trigger and handle downloadable -> downloading -> ready transition', async ({
    page,
  }) => {
    await setGuestMode(page);
    await installWebMcpAndGeminiMock(page, { initialAvailability: 'downloadable' });

    await page.goto('/home');
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 5000 });

    const trigger = page.getByTestId('ai-chat-trigger');
    await expect(trigger).toBeVisible();
    await trigger.click();

    await expect(page.getByTestId('ai-chat-downloadable-state')).toBeVisible();
    await page.getByTestId('ai-chat-download-btn').click();

    await expect(page.getByTestId('ai-chat-downloading-state')).toBeVisible();
    await expect(page.getByTestId('ai-chat-empty')).toBeVisible({ timeout: 5000 });
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-3
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-4
  test('AC-3 & AC-4: should open in side mode on desktop and 70dvh expandable bottom sheet with Back close on mobile', async ({
    page,
  }) => {
    await setGuestMode(page);
    await installWebMcpAndGeminiMock(page, { initialAvailability: 'available' });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/home');
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 5000 });

    await page.getByTestId('ai-chat-trigger').click();
    const aiSidenav = page.locator('.transaction-shell__ai-sidenav');
    await expect(aiSidenav).toBeVisible();
    await expect(aiSidenav).toHaveClass(/mat-drawer-side/);
    await expect(page.getByTestId('ai-chat-bottom-sheet')).toHaveCount(0);

    await page.setViewportSize({ width: 390, height: 844 });
    const bottomSheet = page.getByTestId('ai-chat-bottom-sheet');
    await expect(bottomSheet).toBeVisible();

    const mobileContainerMetrics = await page.locator('mat-sidenav-container').evaluate((el) => ({
      scrollLeft: el.scrollLeft,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(mobileContainerMetrics.scrollLeft).toBe(0);
    expect(mobileContainerMetrics.scrollWidth).toBeLessThanOrEqual(
      mobileContainerMetrics.clientWidth,
    );

    const initialBox = await bottomSheet.boundingBox();
    expect(initialBox?.height ?? 0).toBeGreaterThanOrEqual(560);
    expect(initialBox?.height ?? 0).toBeLessThanOrEqual(620);

    await expect(async () => {
      const alignment = await page.getByTestId('ai-chat-send-btn').evaluate((btn) => {
        const icon = btn.querySelector('mat-icon');
        if (!icon) {
          return null;
        }
        const btnRect = btn.getBoundingClientRect();
        const iconRect = icon.getBoundingClientRect();
        return {
          deltaX: Math.abs(btnRect.left + btnRect.width / 2 - (iconRect.left + iconRect.width / 2)),
          deltaY: Math.abs(btnRect.top + btnRect.height / 2 - (iconRect.top + iconRect.height / 2)),
        };
      });
      expect(alignment).not.toBeNull();
      expect(alignment?.deltaX ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(2);
      expect(alignment?.deltaY ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(2);
    }).toPass({ timeout: 2000 });

    await page.getByTestId('ai-chat-expand-btn').click();
    await expect(bottomSheet).toHaveClass(/bf-bottom-sheet--expanded/);
    await page.waitForTimeout(260);
    const expandedBox = await bottomSheet.boundingBox();
    expect(expandedBox?.height ?? 0).toBeGreaterThan(650);

    await page.getByTestId('ai-chat-expand-btn').click();
    await expect(bottomSheet).not.toHaveClass(/bf-bottom-sheet--expanded/);

    await page.goBack();
    await expect(bottomSheet).toBeHidden({ timeout: 3000 });
    await expect(page).toHaveURL(/\/home$/);

    const afterCloseMetrics = await page.locator('mat-sidenav-container').evaluate((el) => ({
      scrollLeft: el.scrollLeft,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    }));
    expect(afterCloseMetrics.scrollLeft).toBe(0);
    expect(afterCloseMetrics.scrollWidth).toBeLessThanOrEqual(afterCloseMetrics.clientWidth);
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-6
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-7
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-8
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-9
  test('AC-6..AC-9: should run read-only tools automatically, gate mutations with confirmation, and keep ephemeral memory', async ({
    page,
  }) => {
    await setGuestMode(page);
    await installWebMcpAndGeminiMock(page, { initialAvailability: 'available' });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/home');
    await expect(page.locator('.categories-quick-add__grid')).toBeVisible({ timeout: 5000 });

    await page.getByTestId('ai-chat-trigger').click();
    await expect(page.getByTestId('ai-chat-empty')).toBeVisible();

    // AC-6: Read-only starter prompt executes without confirmation
    await page.getByTestId('ai-chat-starter-summary').click();
    await expect(page.getByText('Podsumowanie miesiąca jest gotowe.')).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByTestId('ai-chat-confirmation-card')).toHaveCount(0);

    // AC-7 & AC-8 (Cancel): Mutating prompt pauses for confirmation; Cancel keeps IndexedDB unchanged
    await page.getByTestId('ai-chat-input').fill('Dodaj wydatek 45 zł na kawę');
    await page.getByTestId('ai-chat-send-btn').click();

    await expect(page.getByTestId('ai-chat-confirmation-card')).toBeVisible({ timeout: 5000 });
    await page.getByTestId('ai-chat-cancel-btn').click();
    await expect(page.getByText('Rozumiem, anulowano dodanie wydatku.')).toBeVisible({
      timeout: 5000,
    });
    await expect(page.getByTestId('last-transaction-item')).toHaveCount(0);

    // AC-8 (Confirm): Re-run and Confirm saves transaction and updates /home reactively
    await page.getByTestId('ai-chat-input').fill('Dodaj wydatek 45 zł na kawę');
    await page.getByTestId('ai-chat-send-btn').click();

    await expect(page.getByTestId('ai-chat-confirm-btn')).toBeVisible({ timeout: 5000 });
    await page.getByTestId('ai-chat-confirm-btn').click();
    await expect(page.getByText('Dodano wydatek 45,00 zł.')).toBeVisible({ timeout: 5000 });
    await expect(page.getByTestId('last-transaction-item')).toHaveCount(1, { timeout: 5000 });

    // AC-9: Closing and reopening sidebar preserves ephemeral messages; page reload clears them
    await page.getByTestId('ai-chat-close-btn').click();
    await expect(page.getByTestId('ai-chat-sidebar')).toBeHidden();

    await page.getByTestId('ai-chat-trigger').click();
    await expect(page.getByText('Dodano wydatek 45,00 zł.')).toBeVisible();

    await page.reload();
    await page.getByTestId('ai-chat-trigger').click();
    await expect(page.getByTestId('ai-chat-empty')).toBeVisible({ timeout: 5000 });
  });
});
