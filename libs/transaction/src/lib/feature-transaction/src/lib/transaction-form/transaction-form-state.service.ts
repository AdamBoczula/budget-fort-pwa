// spec: docs/qa/2026-10-21-ui-ux-audit.md
// spec: docs/specs/budget/poprawa-ux-ui-mvp.md
// spec: docs/specs/transaction/recurring-transactions.md

import { computed, inject, resource, Service, signal } from '@angular/core';
import { form, hidden, max, min, required, submit, validate } from '@angular/forms/signals';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import {
  Category,
  CategoryService,
  RecurringRuleService,
  SubcategoryService,
  TransactionType,
} from '@data-access-transaction';
import {
  TransactionFormData,
  TransactionFormModel,
  TransactionFormResult,
} from './transaction-form.types';

/**
 * Component-scoped state, Signal Forms schema, dirty tracking, and persistence logic
 * for the transaction create/edit dialog.
 */
@Service({ autoProvided: false })
export class TransactionFormStateService {
  private readonly categoryService = inject(CategoryService);
  private readonly subcategoryService = inject(SubcategoryService);
  private readonly recurringRuleService = inject(RecurringRuleService, { optional: true });
  private readonly dialogData = inject<TransactionFormData>(MAT_DIALOG_DATA);

  /** All subcategories for the selected category (from DB). */
  readonly subcategories = resource({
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

  /** Subcategories filtered by input text (case-insensitive, ignoring whitespace). */
  readonly filteredSubcategories = computed(() => {
    const all = this.subcategories.value() ?? [];
    const query = this.formModel().subcategory.replace(/\s/g, '').toLowerCase();
    if (!query) {
      return all;
    }
    return all.filter((sub) => sub.name.replace(/\s/g, '').toLowerCase().includes(query));
  });

  /** Expense categories for the category picker menu. */
  readonly expenseCategories = this.categoryService.expenseCategories;

  /** Income categories for the category picker menu. */
  readonly incomeCategories = this.categoryService.incomeCategories;

  /** Whether the form is in edit mode. */
  readonly isEditMode = Boolean(this.dialogData.transaction);
  readonly selectedCategory = signal<Category>(this.dialogData.category);
  readonly selectedType = computed<TransactionType>(
    () => this.selectedCategory().transactionType ?? 'expense',
  );
  readonly formModel = signal<TransactionFormModel>(this.createInitialModel());
  readonly transactionForm = form(this.formModel, (s) => {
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

  readonly changeCategoryAriaLabel = computed(
    () =>
      $localize`:@@transactionForm.changeCategoryAriaWithName:Zmień kategorię: ${this.selectedCategory().name}:categoryName:`,
  );

  readonly recurringToggleLabel = computed(() =>
    this.selectedType() === 'income'
      ? $localize`:@@transactionForm.recurringIncomeToggle:Ustaw jako przychód cykliczny`
      : $localize`:@@transactionForm.recurringToggle:Ustaw jako wydatek cykliczny`,
  );

  readonly isDirty = computed(() => {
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

  readonly saveDisabledTooltip = computed(() =>
    this.isEditMode && !this.isDirty()
      ? $localize`:@@transactionForm.saveDisabledTooltip:Dokonaj zmian, aby móc zapisać transakcję.`
      : '',
  );

  readonly canSave = computed(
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

  selectCategory(category: Category): void {
    this.selectedCategory.set(category);
    this.formModel.update((model) => ({ ...model, subcategory: '' }));
  }

  selectSubcategoryChip(name: string): void {
    this.formModel.update((model) => ({
      ...model,
      subcategory: model.subcategory === name ? '' : name,
    }));
  }

  async save(): Promise<TransactionFormResult | null> {
    if (!this.canSave()) {
      return null;
    }

    let result: TransactionFormResult | null = null;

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

      result = {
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
      };
    });

    return result;
  }
}
