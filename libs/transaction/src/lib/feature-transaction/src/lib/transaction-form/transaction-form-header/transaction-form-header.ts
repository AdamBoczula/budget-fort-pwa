// spec: docs/qa/2026-10-21-ui-ux-audit.md
// spec: docs/specs/budget/poprawa-ux-ui-mvp.md

import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Category } from '@data-access-transaction';

@Component({
  selector: 'transaction-form-header',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule],
  template: `
    <header class="form-header">
      <button
        mat-icon-button
        type="button"
        class="form-header__close"
        (click)="cancelClick.emit()"
        i18n-aria-label="@@transactionForm.cancel"
        aria-label="Anuluj"
      >
        <mat-icon>close</mat-icon>
      </button>

      @if (selectedCategory(); as category) {
        <button
          type="button"
          class="form-header__category-badge"
          [class.form-header__category-badge--income]="category.transactionType === 'income'"
          [style.background-color]="
            category.transactionType !== 'income' ? category.colorHex : undefined
          "
          [matMenuTriggerFor]="categoryMenu"
          [attr.aria-label]="changeCategoryAriaLabel()"
        >
          <mat-icon>{{ category.icon }}</mat-icon>
          <span>{{ category.name }}</span>
          <mat-icon class="form-header__change-icon">arrow_drop_down</mat-icon>
        </button>
      }

      <mat-menu #categoryMenu="matMenu">
        @if (expenseCategories(); as expenses) {
          @if (expenses.length > 0) {
            <div class="category-menu-header" i18n="@@transactionForm.expense">Wydatek</div>
            @for (cat of expenses; track cat.id) {
              <button mat-menu-item (click)="categorySelect.emit(cat)">
                <span class="category-menu-item">
                  <span
                    class="category-menu-item__dot"
                    [style.background-color]="cat.colorHex"
                  ></span>
                  <mat-icon>{{ cat.icon }}</mat-icon>
                  {{ cat.name }}
                </span>
              </button>
            }
          }
        }
        @if (incomeCategories(); as incomes) {
          @if (incomes.length > 0) {
            <div class="category-menu-header" i18n="@@transactionForm.income">Przychód</div>
            @for (cat of incomes; track cat.id) {
              <button mat-menu-item (click)="categorySelect.emit(cat)">
                <span class="category-menu-item">
                  <span
                    class="category-menu-item__dot"
                    [style.background-color]="cat.colorHex"
                  ></span>
                  <mat-icon>{{ cat.icon }}</mat-icon>
                  {{ cat.name }}
                </span>
              </button>
            }
          }
        }
      </mat-menu>

      <button
        mat-flat-button
        type="button"
        class="form-header__save"
        (click)="saveClick.emit()"
        [disabled]="!canSave()"
        [matTooltip]="saveDisabledTooltip()"
        matTooltipPosition="below"
        i18n="@@transactionForm.save"
      >
        Zapisz
      </button>
    </header>
  `,
  styleUrl: './transaction-form-header.scss',
})
export class TransactionFormHeaderComponent {
  readonly selectedCategory = input.required<Category>();
  readonly expenseCategories = input.required<Category[]>();
  readonly incomeCategories = input.required<Category[]>();
  readonly canSave = input.required<boolean>();
  readonly saveDisabledTooltip = input.required<string>();
  readonly changeCategoryAriaLabel = input.required<string>();

  readonly categorySelect = output<Category>();
  readonly saveClick = output<void>();
  readonly cancelClick = output<void>();
}
