// spec: docs/specs/budget/future-month-budget-planning.md
// spec: docs/specs/budget/planowanie-budzetu.md

import { Component, input, output } from '@angular/core';
import type { FieldTree } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatIconModule } from '@angular/material/icon';
import type { Category } from '@data-access-transaction';
import type { CategorySpendingSummary } from '../../services/budget-aggregation.service';
import { BudgetCategoryCardComponent } from '../budget-category-card/budget-category-card.component';

@Component({
  selector: 'budget-category-limits-section',
  imports: [
    MatButtonModule,
    MatCardModule,
    MatExpansionModule,
    MatIconModule,
    BudgetCategoryCardComponent,
  ],
  template: `
    <section class="category-limits-section">
      <div class="category-limits-section__header">
        <h2 class="category-limits-section__title">Limity kategorii</h2>
        @if (canCopyFromPrevious()) {
          <button mat-button type="button" color="primary" (click)="copyFromPrevious.emit()">
            <mat-icon>content_copy</mat-icon>
            Kopiuj limity z poprzedniego miesiąca
          </button>
        }
      </div>

      @if (categories().length === 0) {
        <p class="category-limits-section__empty">Brak kategorii wydatkowych</p>
      } @else {
        <mat-accordion displayMode="flat">
          <mat-expansion-panel [expanded]="true">
            <mat-expansion-panel-header>
              <mat-panel-title>
                <mat-icon>category</mat-icon>
                <span>Kategorie wydatków ({{ categories().length }})</span>
              </mat-panel-title>
            </mat-expansion-panel-header>

            @for (category of categories(); track category.id) {
              @if (getField()(category.id); as limitField) {
                <mat-card class="category-limits-section__card" appearance="outlined">
                  <mat-card-content>
                    <budget-category-card
                      [category]="category"
                      [spending]="categorySpendingMap().get(category.id)"
                      [field]="limitField"
                      (editCategory)="editCategory.emit(category)"
                    />
                  </mat-card-content>
                </mat-card>
              }
            }
          </mat-expansion-panel>
        </mat-accordion>
      }
    </section>
  `,
  styleUrl: './budget-category-limits-section.component.scss',
})
export class BudgetCategoryLimitsSectionComponent {
  readonly categories = input.required<Category[]>();
  readonly categorySpendingMap = input.required<Map<string, CategorySpendingSummary>>();
  readonly canCopyFromPrevious = input<boolean>(false);
  readonly getField =
    input.required<(categoryId: string) => FieldTree<number | null> | undefined>();

  readonly copyFromPrevious = output<void>();
  readonly editCategory = output<Category>();
}
