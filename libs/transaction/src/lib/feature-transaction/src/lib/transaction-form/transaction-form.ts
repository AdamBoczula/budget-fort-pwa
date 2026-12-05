// spec: docs/qa/2026-10-21-ui-ux-audit.md
// spec: docs/specs/budget/poprawa-ux-ui-mvp.md

import {
  AfterViewInit,
  Component,
  computed,
  ElementRef,
  inject,
  resource,
  signal,
  ViewChild,
} from '@angular/core';
import {
  form,
  FormField,
  hidden,
  max,
  min,
  required,
  submit,
  validate,
} from '@angular/forms/signals';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { take } from 'rxjs';
import {
  Category,
  CategoryService,
  RecurringRuleService,
  SubcategoryService,
  Transaction,
  TransactionType,
} from '@data-access-transaction';

export const TRANSACTION_FORM_DIALOG_CONFIG = {
  width: '100vw',
  height: '100dvh',
  maxWidth: '100vw',
  maxHeight: '100dvh',
  panelClass: 'transaction-fullscreen-dialog',
} as const;

export type TransactionFormData = {
  category: Category;
  /** When present, the form is in edit mode and pre-fills the fields. */
  transaction?: Transaction;
};
export type TransactionFormResult = {
  categoryId: string;
  amount: number;
  type: TransactionType;
  date: string;
  comment: string;
  accountId: string;
  subcategory?: string;
  transaction?: Transaction;
  isRecurring?: boolean;
  recurringDayOfMonth?: number;
};

type TransactionFormModel = {
  amount: number | null;
  isRecurring: boolean;
  recurringDayOfMonth: number | null;
  subcategory: string;
  comment: string;
  selectedDate: Date | null;
};

@Component({
  selector: 'transaction-form-dialog',
  imports: [
    FormField,
    MatAutocompleteModule,
    MatButtonModule,
    MatDatepickerModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatSlideToggleModule,
    MatTooltipModule,
  ],
  template: `
    <header class="form-header">
      <button
        mat-icon-button
        type="button"
        class="form-header__close"
        (click)="cancel()"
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
              <button mat-menu-item (click)="selectCategory(cat)">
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
              <button mat-menu-item (click)="selectCategory(cat)">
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
        (click)="save()"
        [disabled]="!canSave()"
        [matTooltip]="saveDisabledTooltip()"
        matTooltipPosition="below"
        i18n="@@transactionForm.save"
      >
        Zapisz
      </button>
    </header>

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
              [formField]="transactionForm.amount"
              (keydown.enter)="onEnterSave($event)"
              i18n-placeholder="@@transactionForm.amountPlaceholder"
            />
          </mat-form-field>

          <div class="recurring-toggle-wrapper">
            <mat-slide-toggle
              [formField]="transactionForm.isRecurring"
              color="primary"
              i18n="@@transactionForm.recurringToggle"
            >
              Ustaw jako wydatek cykliczny
            </mat-slide-toggle>
          </div>
        </div>

        @if (!transactionForm.recurringDayOfMonth().hidden()) {
          <mat-form-field
            appearance="outline"
            subscriptSizing="dynamic"
            class="recurring-day-field"
          >
            <mat-label i18n="@@transactionForm.recurringDayLabel">Dzień miesiąca</mat-label>
            <input matInput type="number" [formField]="transactionForm.recurringDayOfMonth" />
            <span matSuffix i18n="@@transactionForm.daySuffix">. dzień</span>
          </mat-form-field>
        }

        @if (subcategories.value(); as quickSubs) {
          @if (quickSubs.length > 0) {
            <div
              class="subcategory-chips"
              role="group"
              i18n-aria-label="@@transactionForm.quickSubcategoriesAria"
              aria-label="Szybki wybór podkategorii"
            >
              @for (sub of quickSubs; track sub.id) {
                <button
                  type="button"
                  class="subcategory-chip"
                  [class.subcategory-chip--active]="formModel().subcategory === sub.name"
                  (click)="selectSubcategoryChip(sub.name)"
                >
                  {{ sub.name }}
                </button>
              }
            </div>
          }
        }

        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label i18n="@@transactionForm.subcategoryLabel">Podkategoria (opcjonalna)</mat-label>
          <input
            matInput
            type="text"
            [formField]="transactionForm.subcategory"
            [matAutocomplete]="auto"
            i18n-placeholder="@@transactionForm.subcategoryPlaceholder"
            placeholder="Np. Naprawa"
          />
          <mat-autocomplete #auto="matAutocomplete">
            @if (filteredSubcategories(); as subs) {
              @for (sub of subs; track sub.id) {
                <mat-option [value]="sub.name">{{ sub.name }}</mat-option>
              }
            }
          </mat-autocomplete>
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="full-width">
          <mat-label i18n="@@transactionForm.commentLabel">Komentarz (opcjonalny)</mat-label>
          <input
            matInput
            type="text"
            [formField]="transactionForm.comment"
            (keydown.enter)="onEnterSave($event)"
            i18n-placeholder="@@transactionForm.commentPlaceholder"
            placeholder="Np. Obiad w pracy"
          />
        </mat-form-field>

        <mat-form-field appearance="outline" subscriptSizing="dynamic" class="date-field">
          <mat-label i18n="@@transactionForm.dateLabel">Data</mat-label>
          <input matInput [matDatepicker]="datePicker" [formField]="transactionForm.selectedDate" />
          <mat-datepicker-toggle matIconSuffix [for]="datePicker" />
          <mat-datepicker #datePicker />
        </mat-form-field>
      </div>
    </mat-dialog-content>
  `,
  styleUrl: './transaction-form.scss',
})
export class TransactionFormComponent implements AfterViewInit {
  private readonly categoryService = inject(CategoryService);
  private readonly subcategoryService = inject(SubcategoryService);
  private readonly recurringRuleService = inject(RecurringRuleService, { optional: true });
  private readonly dialogRef = inject(MatDialogRef<TransactionFormComponent>);
  private readonly dialogData = inject<TransactionFormData>(MAT_DIALOG_DATA);

  @ViewChild('amountInput') amountInput!: ElementRef<HTMLInputElement>;

  /** Wszystkie podkategorie dla wybranej kategorii (z DB). */
  protected readonly subcategories = resource({
    params: () => ({
      categoryId: this.selectedCategory().id,
      revision:
        typeof this.subcategoryService.revision === 'function'
          ? this.subcategoryService.revision()
          : 0,
    }),
    loader: async ({ params }) => {
      return this.subcategoryService.getSubcategoriesAsync(params.categoryId);
    },
  });

  /** Podkategorie przefiltrowane po wpisanym tekście (case-insensitive, ignorując spacje). */
  protected readonly filteredSubcategories = computed(() => {
    const all = this.subcategories.value() ?? [];
    const query = this.formModel().subcategory.replace(/\s/g, '').toLowerCase();
    if (!query) {
      return all;
    }
    return all.filter((sub) => sub.name.replace(/\s/g, '').toLowerCase().includes(query));
  });

  /** Kategorie wydatków do menu wyboru kategorii. */
  protected readonly expenseCategories = this.categoryService.expenseCategories;

  /** Kategorie przychodów do menu wyboru kategorii. */
  protected readonly incomeCategories = this.categoryService.incomeCategories;

  /** Whether the form is in edit mode. */
  protected readonly isEditMode = Boolean(this.dialogData.transaction);
  protected readonly selectedCategory = signal<Category>(this.dialogData.category);
  protected readonly selectedType = computed<TransactionType>(
    () => this.selectedCategory().transactionType ?? 'expense',
  );
  protected readonly formModel = signal<TransactionFormModel>(this.createInitialModel());
  protected readonly transactionForm = form(this.formModel, (s) => {
    required(s.amount);
    validate(s.amount, ({ value }) => {
      const amount = value();
      if (amount === null) {
        return undefined;
      }
      return Number.isFinite(amount) && amount > 0 ? undefined : { kind: 'positive' };
    });

    required(s.selectedDate);
    validate(s.selectedDate, ({ value }) => {
      const date = value();
      if (date === null) {
        return undefined;
      }
      return date instanceof Date && !Number.isNaN(date.getTime())
        ? undefined
        : { kind: 'invalidDate' };
    });

    hidden(s.recurringDayOfMonth, {
      when: ({ valueOf }) => !valueOf(s.isRecurring),
    });
    required(s.recurringDayOfMonth);
    min(s.recurringDayOfMonth, 1);
    max(s.recurringDayOfMonth, 31);
    validate(s.recurringDayOfMonth, ({ value }) => {
      const day = value();
      if (day === null) {
        return undefined;
      }
      return Number.isInteger(day) ? undefined : { kind: 'integer' };
    });
  });

  private readonly originalCategoryId = this.dialogData.category.id;
  private readonly originalType: TransactionType =
    this.dialogData.category.transactionType ?? 'expense';
  private readonly originalAmount: number | null;
  private readonly originalDate: Date;
  private readonly originalComment: string;
  private readonly originalSubcategory: string;
  private readonly originalIsRecurring: boolean;
  private readonly originalRecurringDayOfMonth: number;

  protected readonly changeCategoryAriaLabel = computed(
    () =>
      $localize`:@@transactionForm.changeCategoryAriaWithName:Zmień kategorię: ${this.selectedCategory().name}:categoryName:`,
  );

  protected readonly isDirty = computed(() => {
    if (!this.isEditMode) {
      return true;
    }

    const model = this.formModel();
    const amountChanged = model.amount !== this.originalAmount;
    const commentChanged = model.comment.trim() !== this.originalComment;
    const categoryChanged = this.selectedCategory().id !== this.originalCategoryId;
    const typeChanged = this.selectedType() !== this.originalType;
    const dateChanged = !model.selectedDate || !this.sameDay(model.selectedDate, this.originalDate);
    const subcategoryChanged = model.subcategory.trim() !== this.originalSubcategory;
    const recurringChanged =
      model.isRecurring !== this.originalIsRecurring ||
      (model.isRecurring && model.recurringDayOfMonth !== this.originalRecurringDayOfMonth);

    return (
      amountChanged ||
      commentChanged ||
      categoryChanged ||
      typeChanged ||
      dateChanged ||
      subcategoryChanged ||
      recurringChanged
    );
  });

  protected readonly saveDisabledTooltip = computed(() =>
    this.isEditMode && !this.isDirty()
      ? $localize`:@@transactionForm.saveDisabledTooltip:Dokonaj zmian, aby móc zapisać transakcję.`
      : '',
  );

  protected readonly canSave = computed(
    () => this.transactionForm().valid() && (!this.isEditMode || this.isDirty()),
  );

  constructor() {
    const initialModel = this.formModel();
    this.originalAmount = initialModel.amount;
    this.originalDate = new Date(initialModel.selectedDate ?? new Date());
    this.originalComment = initialModel.comment.trim();
    this.originalSubcategory = initialModel.subcategory.trim();
    this.originalIsRecurring = initialModel.isRecurring;
    this.originalRecurringDayOfMonth = initialModel.recurringDayOfMonth ?? new Date().getDate();
  }

  private createInitialModel(): TransactionFormModel {
    const existingTx = this.dialogData.transaction;
    if (existingTx) {
      const selectedDate = new Date(existingTx.date);
      let recurringDayOfMonth = new Date().getDate();
      if (existingTx.recurringRuleId) {
        const existingRule = this.recurringRuleService
          ?.rules()
          .find((r) => r.id === existingTx.recurringRuleId);
        recurringDayOfMonth = existingRule?.dayOfMonth ?? selectedDate.getDate();
      }
      return {
        amount: Math.abs(existingTx.amount),
        isRecurring: Boolean(existingTx.recurringRuleId),
        recurringDayOfMonth,
        subcategory: existingTx.subcategory ?? '',
        comment: existingTx.comment ?? '',
        selectedDate,
      };
    }

    return {
      amount: null,
      isRecurring: false,
      recurringDayOfMonth: new Date().getDate(),
      subcategory: '',
      comment: '',
      selectedDate: new Date(),
    };
  }

  private sameDay(a: Date, b: Date): boolean {
    return (
      a.getFullYear() === b.getFullYear() &&
      a.getMonth() === b.getMonth() &&
      a.getDate() === b.getDate()
    );
  }

  ngAfterViewInit(): void {
    if (this.isEditMode) {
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

  protected selectCategory(category: Category): void {
    this.selectedCategory.set(category);
    this.formModel.update((model) => ({ ...model, subcategory: '' }));
  }

  protected selectSubcategoryChip(name: string): void {
    this.formModel.update((model) => ({
      ...model,
      subcategory: model.subcategory === name ? '' : name,
    }));
  }

  protected async save(): Promise<void> {
    if (!this.canSave()) {
      return;
    }
    await submit(this.transactionForm, async () => {
      const model = this.formModel();
      if (model.amount === null || !model.selectedDate) {
        return;
      }
      const trimmedSubcategory = model.subcategory.trim();
      if (trimmedSubcategory) {
        await this.subcategoryService.upsertSubcategoryAsync(
          this.selectedCategory().id,
          trimmedSubcategory,
        );
      }
      const transactionType = this.selectedType();
      const signedAmount =
        transactionType === 'expense' ? -Math.abs(model.amount) : Math.abs(model.amount);
      this.dialogRef.close({
        categoryId: this.selectedCategory().id,
        amount: signedAmount,
        type: transactionType,
        date: model.selectedDate.toISOString(),
        comment: model.comment,
        subcategory: trimmedSubcategory || undefined,
        accountId: 'default',
        transaction: this.isEditMode ? this.dialogData.transaction : undefined,
        isRecurring: model.isRecurring,
        recurringDayOfMonth: model.recurringDayOfMonth ?? this.originalRecurringDayOfMonth,
      });
    });
  }

  protected cancel(): void {
    this.dialogRef.close();
  }

  protected onEnterSave(event: Event): void {
    if (!this.canSave()) {
      return;
    }
    event.preventDefault();
    void this.save();
  }
}
