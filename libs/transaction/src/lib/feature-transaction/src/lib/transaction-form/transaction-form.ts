// spec: docs/qa/2026-10-21-ui-ux-audit.md
// spec: docs/specs/budget/poprawa-ux-ui-mvp.md

import { AfterViewInit, Component, ElementRef, inject, ViewChild } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { take } from 'rxjs';
import { TransactionFormHeaderComponent } from './transaction-form-header/transaction-form-header';
import { TransactionFormStateService } from './transaction-form-state.service';
import { TransactionSubcategoryFieldComponent } from './transaction-subcategory-field/transaction-subcategory-field';

export { TRANSACTION_FORM_DIALOG_CONFIG } from './transaction-form.types';
export type { TransactionFormData, TransactionFormResult } from './transaction-form.types';

@Component({
  selector: 'transaction-form-dialog',
  providers: [TransactionFormStateService],
  imports: [
    FormField,
    MatDatepickerModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSlideToggleModule,
    TransactionFormHeaderComponent,
    TransactionSubcategoryFieldComponent,
  ],
  template: `
    <transaction-form-header
      [selectedCategory]="state.selectedCategory()"
      [expenseCategories]="state.expenseCategories()"
      [incomeCategories]="state.incomeCategories()"
      [canSave]="state.canSave()"
      [saveDisabledTooltip]="state.saveDisabledTooltip()"
      [changeCategoryAriaLabel]="state.changeCategoryAriaLabel()"
      (categorySelect)="state.selectCategory($event)"
      (saveClick)="save()"
      (cancelClick)="cancel()"
    />

    <mat-dialog-content class="form-content">
      <div class="form-fields">
        <div class="amount-recurring-row">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="amount-field">
            <mat-label i18n="@@transactionForm.amountLabel">Kwota</mat-label>
            <input
              matInput
              type="number"
              #amountInput
              step="0.01"
              inputmode="decimal"
              cdkFocusInitial
              placeholder="0.00"
              [formField]="state.transactionForm.amount"
              (keydown.enter)="onEnterSave($event)"
              i18n-placeholder="@@transactionForm.amountPlaceholder"
            />
          </mat-form-field>

          <div class="recurring-toggle-wrapper">
            <mat-slide-toggle
              [formField]="state.transactionForm.isRecurring"
              color="primary"
              i18n="@@transactionForm.recurringToggle"
            >
              Ustaw jako wydatek cykliczny
            </mat-slide-toggle>
          </div>
        </div>

        @if (!state.transactionForm.recurringDayOfMonth().hidden()) {
          <mat-form-field
            appearance="outline"
            subscriptSizing="dynamic"
            class="recurring-day-field"
          >
            <mat-label i18n="@@transactionForm.recurringDayLabel">Dzień miesiąca</mat-label>
            <input matInput type="number" [formField]="state.transactionForm.recurringDayOfMonth" />
            <span matSuffix i18n="@@transactionForm.daySuffix">. dzień</span>
          </mat-form-field>
        }

        <transaction-subcategory-field
          [field]="state.transactionForm.subcategory"
          [quickSubcategories]="state.subcategories.value() ?? []"
          [filteredSubcategories]="state.filteredSubcategories()"
          [selectedSubcategory]="state.formModel().subcategory"
          (chipSelect)="state.selectSubcategoryChip($event)"
        />

        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label i18n="@@transactionForm.commentLabel">Komentarz (opcjonalny)</mat-label>
          <input
            matInput
            type="text"
            [formField]="state.transactionForm.comment"
            (keydown.enter)="onEnterSave($event)"
            i18n-placeholder="@@transactionForm.commentPlaceholder"
            placeholder="Np. Obiad w pracy"
          />
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="date-field">
          <mat-label i18n="@@transactionForm.dateLabel">Data</mat-label>
          <input
            matInput
            [matDatepicker]="datePicker"
            [formField]="state.transactionForm.selectedDate"
          />
          <mat-datepicker-toggle matIconSuffix [for]="datePicker" />
          <mat-datepicker #datePicker />
        </mat-form-field>
      </div>
    </mat-dialog-content>
  `,
  styleUrl: './transaction-form.scss',
})
export class TransactionFormComponent implements AfterViewInit {
  protected readonly state = inject(TransactionFormStateService);
  private readonly dialogRef = inject(MatDialogRef<TransactionFormComponent>);

  @ViewChild('amountInput') amountInput!: ElementRef<HTMLInputElement>;

  ngAfterViewInit(): void {
    if (this.state.isEditMode) {
      return;
    }
    this.focusAmountInput();
    this.dialogRef
      .afterOpened?.()
      .pipe(take(1))
      .subscribe(() => {
        this.focusAmountInput();
      });
  }

  private focusAmountInput(): void {
    const input = this.amountInput?.nativeElement;
    if (input) {
      input.focus();
    }
  }

  protected async save(): Promise<void> {
    const result = await this.state.save();
    if (result) {
      this.dialogRef.close(result);
    }
  }

  protected cancel(): void {
    this.dialogRef.close();
  }

  protected onEnterSave(event: Event): void {
    if (!this.state.canSave()) {
      return;
    }
    event.preventDefault();
    void this.save();
  }
}
