// spec: docs/qa/2026-10-21-ui-ux-audit.md

import { computed, inject, Service, signal } from '@angular/core';
import { form, min, required, submit, validate } from '@angular/forms/signals';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Category, CategoryService, TransactionType } from '@data-access-transaction';
import {
  CategoryEditDialogData,
  CategoryEditDialogResult,
  CategoryEditFormModel,
  DEFAULT_CATEGORY_COLORS,
  DEFAULT_CATEGORY_ICONS,
} from './category-edit-dialog.types';

@Service({ autoProvided: false })
export class CategoryEditDialogStateService {
  private readonly categoryService = inject(CategoryService);
  private readonly dialogData = inject<CategoryEditDialogData | null>(MAT_DIALOG_DATA, {
    optional: true,
  });

  readonly isEditMode = Boolean(this.dialogData?.category);
  readonly allowDelete = Boolean(this.dialogData?.category && this.dialogData?.allowDelete);
  readonly editingCategoryName = this.dialogData?.category?.name ?? '';
  readonly colors = DEFAULT_CATEGORY_COLORS;
  readonly icons = DEFAULT_CATEGORY_ICONS;

  readonly formModel = signal<CategoryEditFormModel>(this.createInitialModel());

  readonly categoryForm = form(this.formModel, (s) => {
    required(s.name);
    validate(s.name, ({ value }) => (value().trim().length > 0 ? undefined : { kind: 'blank' }));

    required(s.colorHex);
    required(s.icon);

    required(s.sortOrder);
    min(s.sortOrder, 0);
    validate(s.sortOrder, ({ value }) => {
      const sortOrder = value();
      if (sortOrder === null) {
        return undefined;
      }
      return Number.isFinite(sortOrder) && sortOrder >= 0 ? undefined : { kind: 'min' };
    });
  });

  readonly canSave = computed(() => this.categoryForm().valid());

  private createInitialModel(): CategoryEditFormModel {
    const existing = this.dialogData?.category;
    if (existing) {
      return {
        name: existing.name,
        colorHex: existing.colorHex,
        icon: existing.icon,
        sortOrder: existing.sortOrder,
        transactionType: existing.transactionType ?? 'expense',
        isHidden: existing.isHidden,
      };
    }

    return {
      name: '',
      colorHex: '#16A34A',
      icon: 'restaurant',
      sortOrder: 99,
      transactionType: 'expense',
      isHidden: false,
    };
  }

  selectColor(hex: string): void {
    this.formModel.update((model) => ({ ...model, colorHex: hex }));
  }

  selectIcon(icon: string): void {
    this.formModel.update((model) => ({ ...model, icon }));
  }

  setTransactionType(transactionType: TransactionType): void {
    this.formModel.update((model) => ({ ...model, transactionType }));
  }

  async save(): Promise<CategoryEditDialogResult | null> {
    if (!this.canSave()) {
      return null;
    }

    let result: CategoryEditDialogResult | null = null;

    await submit(this.categoryForm, async () => {
      const model = this.formModel();
      if (model.sortOrder === null) {
        return;
      }

      const now = new Date().toISOString();
      const existing = this.dialogData?.category;
      const category: Category = existing
        ? {
            ...existing,
            name: model.name.trim(),
            colorHex: model.colorHex,
            icon: model.icon,
            sortOrder: model.sortOrder,
            isHidden: model.isHidden,
            transactionType: model.transactionType,
            updatedAt: now,
          }
        : {
            id: crypto.randomUUID(),
            name: model.name.trim(),
            colorHex: model.colorHex,
            icon: model.icon,
            sortOrder: model.sortOrder,
            isHidden: model.isHidden,
            transactionType: model.transactionType,
            createdAt: now,
            updatedAt: now,
          };

      if (existing) {
        await this.categoryService.updateCategoryAsync(category);
      } else {
        await this.categoryService.createCategoryAsync(category);
      }

      result = { action: 'save', category };
    });

    return result;
  }

  async deleteCategory(): Promise<CategoryEditDialogResult | null> {
    const existing = this.dialogData?.category;
    if (!this.allowDelete || !existing) {
      return null;
    }

    await this.categoryService.deleteCategoryAsync(existing.id);
    return { action: 'delete', categoryId: existing.id };
  }
}
