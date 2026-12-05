// spec: docs/specs/budget/przeglad-historii-budzetu.md
// spec: docs/specs/qa/2026-10-21-ui-ux-audit.md
// spec: docs/specs/budget/future-month-budget-planning.md

import { Component, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import type { Category } from '@data-access-transaction';
import {
  CategoryEditDialogComponent,
  CategoryEditDialogData,
  CategoryEditDialogResult,
} from '@feature-transaction';
import { BudgetPeriodSelectorComponent, BudgetStickySaveBarComponent } from '@ui-budget';
import { SettingsBudgetStateService } from '../../services/settings-budget-state.service';
import { BudgetCategoryLimitsSectionComponent } from '../budget-category-limits-section/budget-category-limits-section.component';
import { BudgetOverviewSectionComponent } from '../budget-overview-section/budget-overview-section.component';

@Component({
  selector: 'budget-settings-budget-screen',
  providers: [SettingsBudgetStateService],
  imports: [
    MatProgressSpinnerModule,
    MatSnackBarModule,
    BudgetPeriodSelectorComponent,
    BudgetOverviewSectionComponent,
    BudgetCategoryLimitsSectionComponent,
    BudgetStickySaveBarComponent,
  ],
  template: `
    <div class="settings-budget">
      @if (state.loading()) {
        <div class="settings-budget__loading" aria-busy="true">
          <mat-progress-spinner mode="indeterminate" diameter="40" />
          <span>Ładowanie...</span>
        </div>
      } @else {
        <budget-period-selector
          [periodLabel]="state.periodLabel()"
          [periodMode]="state.periodMode()"
          [canGoPrevious]="state.canGoPrevious()"
          [canGoNext]="state.canGoNext()"
          (previous)="state.goToPrevious()"
          (next)="state.goToNext()"
          (modeChange)="state.onModeChange($event)"
        />

        <budget-overview-section
          [pageTitle]="state.pageTitle()"
          [selectedCardTitle]="state.overviewCardTitle()"
          [selectedCardIcon]="state.overviewCardIcon()"
          [spent]="state.selectedPeriodSpent()"
          [limit]="state.agg.overallBudget()"
          [percentage]="state.agg.selectedPeriodPercentage()"
          [previousSummary]="state.agg.selectedPreviousPeriodSummary()"
          [comparison]="state.isFuturePeriod() ? null : state.agg.selectedPeriodComparison()"
        />

        @if (state.isEditablePeriod()) {
          <budget-category-limits-section
            [categories]="state.expenseCategories()"
            [categorySpendingMap]="state.agg.categorySpendingMap()"
            [canCopyFromPrevious]="!!state.agg.selectedPreviousPeriodSummary()"
            [getControl]="state.getCategoryControl"
            (copyFromPrevious)="state.copyLimitsFromPreviousMonth()"
            (editCategory)="editCategory($event)"
          />

          <budget-sticky-save-bar
            [formattedTotal]="state.formattedOverallBudget()"
            [saving]="state.saving()"
            (save)="onSave()"
          />
        }
      }
    </div>
  `,
  styleUrl: './settings-budget-screen.component.scss',
})
export class SettingsBudgetScreenComponent {
  readonly state = inject(SettingsBudgetStateService);

  private readonly snackBar = inject(MatSnackBar);
  private readonly dialog = inject(MatDialog);

  async editCategory(category: Category): Promise<void> {
    const dialogRef = this.dialog.open<
      CategoryEditDialogComponent,
      CategoryEditDialogData,
      CategoryEditDialogResult | undefined
    >(CategoryEditDialogComponent, {
      data: { category, allowDelete: true },
      width: '480px',
      maxWidth: '95vw',
    });

    const result = await new Promise<CategoryEditDialogResult | undefined>((resolve) => {
      dialogRef.afterClosed().subscribe(resolve);
    });

    if (!result) {
      return;
    }

    if (result.action === 'save') {
      this.snackBar.open(`Zapisano zmiany dla kategorii "${result.category.name}".`, undefined, {
        duration: 3000,
      });
      this.state.reloadAfterCategoryChange();
    } else if (result.action === 'delete') {
      this.snackBar.open('Usunięto kategorię.', undefined, { duration: 3000 });
      this.state.reloadAfterCategoryChange();
    }
  }

  async onSave(): Promise<void> {
    const outcome = await this.state.save();
    if (outcome === 'saved') {
      this.snackBar.open('Zapisano limity budżetu.', undefined, { duration: 3000 });
    } else if (outcome === 'error') {
      this.snackBar.open('Nie udało się zapisać limitów budżetu.', undefined, {
        duration: 3000,
      });
    }
  }
}
