// spec: docs/specs/budget/future-month-budget-planning.md

import { Component, signal } from '@angular/core';
import { applyEach, FieldTree, form, min } from '@angular/forms/signals';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { render, screen, fireEvent } from '@testing-library/angular';
import { vi } from 'vitest';
import type { Category } from '@data-access-transaction';
import { CategorySpendingSummary } from '../../services/budget-aggregation.service';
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

@Component({
  selector: 'budget-category-limits-section-host',
  imports: [BudgetCategoryLimitsSectionComponent],
  template: `
    <budget-category-limits-section
      [categories]="categories()"
      [categorySpendingMap]="categorySpendingMap()"
      [canCopyFromPrevious]="canCopyFromPrevious()"
      [getField]="getField"
      (copyFromPrevious)="onCopy()"
      (editCategory)="onEdit($event)"
    />
  `,
})
class CategoryLimitsSectionHostComponent {
  readonly categories = signal<Category[]>(MOCK_CATEGORIES);
  readonly categorySpendingMap = signal(new Map<string, CategorySpendingSummary>());
  readonly canCopyFromPrevious = signal(true);
  readonly model = signal<Record<string, number | null>>({ food: 500 });
  readonly limitsForm = form(this.model, (limits) => {
    applyEach(limits, (limit) => {
      min(limit, 0);
    });
  });
  readonly onCopy = vi.fn();
  readonly onEdit = vi.fn();

  readonly getField = (categoryId: string): FieldTree<number | null, string> | undefined =>
    this.limitsForm[categoryId];
}

describe('BudgetCategoryLimitsSectionComponent', () => {
  // covers: docs/specs/budget/future-month-budget-planning.md#AC-2
  it('should render category cards and emit copyFromPrevious and editCategory events', async () => {
    const { fixture } = await render(CategoryLimitsSectionHostComponent, {
      providers: [provideNoopAnimations()],
    });
    const host = fixture.componentInstance;

    expect(screen.getByRole('heading', { name: 'Limity kategorii' })).toBeInTheDocument();
    expect(screen.getByText('Jedzenie')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Kopiuj limity/i }));
    expect(host.onCopy).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: /Edytuj kategorię Jedzenie/i }));
    expect(host.onEdit).toHaveBeenCalledWith(MOCK_CATEGORIES[0]);
  });

  // covers: docs/specs/budget/planowanie-budzetu.md#AC-7
  it('should render empty state when there are no expense categories', async () => {
    const { fixture } = await render(CategoryLimitsSectionHostComponent, {
      providers: [provideNoopAnimations()],
    });
    fixture.componentInstance.categories.set([]);
    fixture.componentInstance.canCopyFromPrevious.set(false);
    fixture.detectChanges();

    expect(screen.getByText('Brak kategorii wydatkowych')).toBeInTheDocument();
  });
});
