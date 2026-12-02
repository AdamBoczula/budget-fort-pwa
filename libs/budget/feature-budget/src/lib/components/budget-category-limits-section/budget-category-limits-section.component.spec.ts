// spec: docs/specs/budget/future-month-budget-planning.md

import { FormControl } from '@angular/forms';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { render, screen, fireEvent } from '@testing-library/angular';
import { vi } from 'vitest';
import type { Category } from '@data-access-transaction';
import { BudgetCategoryLimitsSectionComponent } from './budget-category-limits-section.component';

const MOCK_CATEGORIES: Category[] = [
  {
    id: 'food',
    name: 'Jedzenie',
    colorHex: '#16A34A',
    icon: 'restaurant',
    sortOrder: 1,
    isHidden: false,
    transactionType: 'expense',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];

describe('BudgetCategoryLimitsSectionComponent', () => {
  // covers: docs/specs/budget/future-month-budget-planning.md#AC-2
  it('should render category cards and emit copyFromPrevious and editCategory events', async () => {
    const onCopy = vi.fn();
    const onEdit = vi.fn();
    const control = new FormControl<number | null>(500);

    await render(BudgetCategoryLimitsSectionComponent, {
      providers: [provideNoopAnimations()],
      inputs: {
        categories: MOCK_CATEGORIES,
        categorySpendingMap: new Map(),
        canCopyFromPrevious: true,
        getControl: () => control,
      },
      on: {
        copyFromPrevious: onCopy,
        editCategory: onEdit,
      },
    });

    expect(screen.getByRole('heading', { name: 'Limity kategorii' })).toBeInTheDocument();
    expect(screen.getByText('Jedzenie')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Kopiuj limity/i }));
    expect(onCopy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Edytuj kategorię Jedzenie/i }));
    expect(onEdit).toHaveBeenCalledWith(MOCK_CATEGORIES[0]);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-7
  it('should render empty state when there are no expense categories', async () => {
    await render(BudgetCategoryLimitsSectionComponent, {
      providers: [provideNoopAnimations()],
      inputs: {
        categories: [],
        categorySpendingMap: new Map(),
        canCopyFromPrevious: false,
        getControl: () => new FormControl<number | null>(0),
      },
    });

    expect(screen.getByText('Brak kategorii wydatkowych')).toBeInTheDocument();
  });
});
