// spec: docs/specs/transaction/recurring-transactions.md

import { Component, computed, inject, signal } from '@angular/core';
import { form, FormField, max, min, required, submit, validate } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { CategoryService, RecurringTransactionRule } from '@data-access-transaction';

export type RecurringEditDialogData = {
  rule?: RecurringTransactionRule;
};

type RecurringEditFormModel = {
  categoryId: string;
  amount: number | null;
  dayOfMonth: number | null;
  comment: string;
};

@Component({
  selector: 'transaction-recurring-edit-dialog',
  imports: [
    FormField,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
  ],
  template: `
    <h2 mat-dialog-title class="dialog-title">
      {{ dialogTitle }}
    </h2>

    <mat-dialog-content class="dialog-content">
      <div class="dialog-fields">
        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label i18n="@@recurringDialog.categoryLabel">Kategoria</mat-label>
          <mat-select
            [formField]="recurringForm.categoryId"
            panelClass="recurring-category-select-panel"
            data-testid="recurring-dialog-category"
          >
            @if (selectedCategory(); as selected) {
              <mat-select-trigger>
                <span class="category-option">
                  <span
                    class="category-option__dot"
                    [style.background-color]="selected.colorHex"
                  ></span>
                  <mat-icon class="category-option__icon" aria-hidden="true">{{
                    selected.icon
                  }}</mat-icon>
                  <span class="category-option__name">{{ selected.name }}</span>
                </span>
              </mat-select-trigger>
            }

            @if (expenseCategories().length > 0) {
              <mat-optgroup i18n-label="@@recurringDialog.expenseGroup" label="Wydatek">
                @for (cat of expenseCategories(); track cat.id) {
                  <mat-option [value]="cat.id">
                    <span class="category-option">
                      <span
                        class="category-option__dot"
                        [style.background-color]="cat.colorHex"
                      ></span>
                      <mat-icon class="category-option__icon" aria-hidden="true">{{
                        cat.icon
                      }}</mat-icon>
                      <span class="category-option__name">{{ cat.name }}</span>
                    </span>
                  </mat-option>
                }
              </mat-optgroup>
            }

            @if (incomeCategories().length > 0) {
              <mat-optgroup i18n-label="@@recurringDialog.incomeGroup" label="Przychód">
                @for (cat of incomeCategories(); track cat.id) {
                  <mat-option [value]="cat.id">
                    <span class="category-option">
                      <span
                        class="category-option__dot"
                        [style.background-color]="cat.colorHex"
                      ></span>
                      <mat-icon class="category-option__icon" aria-hidden="true">{{
                        cat.icon
                      }}</mat-icon>
                      <span class="category-option__name">{{ cat.name }}</span>
                    </span>
                  </mat-option>
                }
              </mat-optgroup>
            }
          </mat-select>
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label i18n="@@recurringDialog.amountLabel">Kwota (zł)</mat-label>
          <input
            matInput
            type="number"
            step="0.01"
            inputmode="decimal"
            [formField]="recurringForm.amount"
            placeholder="0.00"
            data-testid="recurring-dialog-amount"
          />
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label i18n="@@recurringDialog.dayLabel">Dzień miesiąca (1-31)</mat-label>
          <input
            matInput
            type="number"
            inputmode="numeric"
            [formField]="recurringForm.dayOfMonth"
            data-testid="recurring-dialog-day"
          />
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label i18n="@@recurringDialog.commentLabel">Nazwa / Opis (opcjonalny)</mat-label>
          <input
            matInput
            type="text"
            [formField]="recurringForm.comment"
            i18n-placeholder="@@recurringDialog.commentPlaceholder"
            placeholder="np. Netflix, Czynsz, Wynagrodzenie"
            data-testid="recurring-dialog-comment"
          />
        </mat-form-field>
      </div>
    </mat-dialog-content>

    <mat-dialog-actions align="end" class="dialog-actions">
      <button mat-button type="button" (click)="cancel()" i18n="@@recurringDialog.cancel">
        Anuluj
      </button>
      <button
        mat-flat-button
        type="button"
        (click)="save()"
        [disabled]="!isValid()"
        color="primary"
        data-testid="recurring-dialog-save"
        i18n="@@recurringDialog.save"
      >
        Zapisz
      </button>
    </mat-dialog-actions>
  `,
  styleUrl: './recurring-edit-dialog.scss',
})
export class RecurringEditDialogComponent {
  private readonly categoryService = inject(CategoryService);
  private readonly dialogRef = inject(MatDialogRef<RecurringEditDialogComponent>);
  private readonly data = inject<RecurringEditDialogData>(MAT_DIALOG_DATA, { optional: true });

  protected readonly isEditMode = Boolean(this.data?.rule);
  protected readonly dialogTitle = this.isEditMode
    ? $localize`:@@recurringDialog.editTitle:Edytuj transakcję cykliczną`
    : $localize`:@@recurringDialog.addTitle:Dodaj transakcję cykliczną`;

  protected readonly expenseCategories = computed(() =>
    this.categoryService
      .categories()
      .filter(
        (cat) =>
          (!cat.isHidden || cat.id === this.data?.rule?.categoryId) &&
          (cat.transactionType ?? 'expense') !== 'income',
      ),
  );

  protected readonly incomeCategories = computed(() =>
    this.categoryService
      .categories()
      .filter(
        (cat) =>
          (!cat.isHidden || cat.id === this.data?.rule?.categoryId) &&
          cat.transactionType === 'income',
      ),
  );

  protected readonly selectedCategory = computed(() =>
    this.categoryService.categories().find((c) => c.id === this.formModel().categoryId),
  );

  protected readonly formModel = signal<RecurringEditFormModel>({
    categoryId: this.data?.rule?.categoryId ?? '',
    amount: this.data?.rule?.amount ?? null,
    dayOfMonth: this.data?.rule?.dayOfMonth ?? new Date().getDate(),
    comment: this.data?.rule?.comment ?? '',
  });

  protected readonly recurringForm = form(this.formModel, (s) => {
    required(s.categoryId);

    required(s.amount);
    validate(s.amount, ({ value }) => {
      const amount = value();
      if (amount === null) {
        return undefined;
      }
      return Number.isFinite(amount) && amount > 0 ? undefined : { kind: 'positive' };
    });

    required(s.dayOfMonth);
    min(s.dayOfMonth, 1);
    max(s.dayOfMonth, 31);
    validate(s.dayOfMonth, ({ value }) => {
      const day = value();
      if (day === null) {
        return undefined;
      }
      return Number.isInteger(day) ? undefined : { kind: 'integer' };
    });
  });

  protected readonly isValid = computed(() => this.recurringForm().valid());

  protected async save(): Promise<void> {
    if (!this.isValid()) {
      return;
    }

    await submit(this.recurringForm, async () => {
      const model = this.formModel();
      if (model.amount === null || model.dayOfMonth === null) {
        return;
      }

      this.dialogRef.close({
        categoryId: model.categoryId,
        amount: model.amount,
        dayOfMonth: model.dayOfMonth,
        comment: model.comment.trim() || undefined,
      });
    });
  }

  protected cancel(): void {
    this.dialogRef.close();
  }
}
