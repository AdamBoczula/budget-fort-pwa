// spec: docs/specs/budget/planowanie-budzetu.md
// spec: docs/specs/budget/poprawa-ux-ui-mvp.md

import { Component, signal } from '@angular/core';
import { form, min } from '@angular/forms/signals';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { CurrencyService } from '@currency';
import type { Category } from '@data-access-transaction';
import { render, RenderResult, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import type { CategorySpendingSummary } from '../../services/budget-aggregation.service';
import { BudgetCategoryCardComponent } from './budget-category-card.component';

const MOCK_CATEGORY: Category = {
  id: 'food',
  name: 'Jedzenie',
  colorHex: '#16A34A',
  icon: 'restaurant',
  sortOrder: 1,
  isHidden: false,
  transactionType: 'expense',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

@Component({
  selector: 'budget-category-card-host',
  imports: [BudgetCategoryCardComponent],
  template: `
    <budget-category-card
      [category]="category()"
      [spending]="spending()"
      [field]="limitForm.limit"
      (editCategory)="onEdit()"
    />
  `,
})
class BudgetCategoryCardHostComponent {
  readonly category = signal<Category>(MOCK_CATEGORY);
  readonly spending = signal<CategorySpendingSummary | undefined>(undefined);
  readonly model = signal<{ limit: number | null }>({ limit: 500 });
  readonly limitForm = form(this.model, (s) => {
    min(s.limit, 0);
  });
  readonly onEdit = vi.fn();
}

describe('BudgetCategoryCardComponent', () => {
  async function setup(): Promise<RenderResult<BudgetCategoryCardHostComponent>> {
    return render(BudgetCategoryCardHostComponent, {
      providers: [
        provideNoopAnimations(),
        {
          provide: CurrencyService,
          useValue: {
            getSymbol: () => 'zł',
          },
        },
      ],
    });
  }

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-2
  it('should render category name, spending summary, and sync limit input with Signal Forms model', async () => {
    const user = userEvent.setup();
    const { fixture } = await setup();
    const host = fixture.componentInstance;

    host.spending.set({
      categoryId: 'food',
      categoryName: 'Jedzenie',
      spent: 350,
      spentFormatted: '350 zł',
      limit: 500,
      limitFormatted: '500 zł',
      isOverLimit: false,
    });
    fixture.detectChanges();

    expect(screen.getByText('Jedzenie')).toBeInTheDocument();
    expect(screen.getByText('350 zł')).toBeInTheDocument();
    expect(screen.getByText(/500 zł/)).toBeInTheDocument();

    const input = screen.getByRole('spinbutton', { name: /Limit dla Jedzenie/i });
    expect(input).toHaveValue(500);

    await user.clear(input);
    await user.type(input, '1200');
    expect(host.model().limit).toBe(1200);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md
  it('should display validation error when limit is negative and field is touched', async () => {
    const user = userEvent.setup();
    await setup();

    const input = screen.getByRole('spinbutton', { name: /Limit dla Jedzenie/i });
    await user.clear(input);
    await user.type(input, '-50');
    await user.tab();

    expect(await screen.findByText('Limit nie może być ujemny')).toBeVisible();
  });

  // covers: docs/specs/budget/poprawa-ux-ui-mvp.md
  it('should emit editCategory when clicking the edit icon button', async () => {
    const user = userEvent.setup();
    const { fixture } = await setup();
    const host = fixture.componentInstance;

    await user.click(screen.getByRole('button', { name: /Edytuj kategorię Jedzenie/i }));
    expect(host.onEdit).toHaveBeenCalledTimes(1);
  });
});
