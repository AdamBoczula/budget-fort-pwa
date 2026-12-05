// spec: docs/qa/2026-10-21-ui-ux-audit.md

import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Category, CategoryService } from '@data-access-transaction';
import { CategoryEditDialogStateService } from './category-edit-dialog-state.service';
import { CategoryEditDialogData } from './category-edit-dialog.types';

const MOCK_CATEGORY: Category = {
  id: 'cat-1',
  name: 'Jedzenie',
  colorHex: '#2563EB',
  icon: 'shopping_cart',
  sortOrder: 10,
  isHidden: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
  transactionType: 'expense',
};

describe('CategoryEditDialogStateService', () => {
  const setup = (
    dialogData?: CategoryEditDialogData | null,
  ): {
    service: CategoryEditDialogStateService;
    createCategoryAsync: ReturnType<typeof vi.fn>;
    updateCategoryAsync: ReturnType<typeof vi.fn>;
    deleteCategoryAsync: ReturnType<typeof vi.fn>;
  } => {
    const createCategoryAsync = vi.fn().mockImplementation(async (cat: Category) => cat);
    const updateCategoryAsync = vi.fn().mockImplementation(async (cat: Category) => cat);
    const deleteCategoryAsync = vi.fn().mockResolvedValue(undefined);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        CategoryEditDialogStateService,
        {
          provide: CategoryService,
          useValue: {
            createCategoryAsync,
            updateCategoryAsync,
            deleteCategoryAsync,
          },
        },
        ...(dialogData !== undefined ? [{ provide: MAT_DIALOG_DATA, useValue: dialogData }] : []),
      ],
    });

    return {
      service: TestBed.inject(CategoryEditDialogStateService),
      createCategoryAsync,
      updateCategoryAsync,
      deleteCategoryAsync,
    };
  };

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should initialize defaults in create mode and handle missing MAT_DIALOG_DATA', () => {
    const { service } = setup(undefined);

    expect(service.isEditMode).toBe(false);
    expect(service.allowDelete).toBe(false);
    expect(service.formModel()).toEqual({
      name: '',
      colorHex: '#16A34A',
      icon: 'restaurant',
      sortOrder: 99,
      transactionType: 'expense',
      isHidden: false,
    });
    expect(service.canSave()).toBe(false);
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should handle null MAT_DIALOG_DATA gracefully', () => {
    const { service } = setup(null);

    expect(service.isEditMode).toBe(false);
    expect(service.allowDelete).toBe(false);
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should call createCategoryAsync (not updateCategoryAsync) in create mode and return save result', async () => {
    const { service, createCategoryAsync, updateCategoryAsync } = setup({});

    service.formModel.update((m) => ({ ...m, name: '  Kawa  ' }));
    service.selectColor('#DC2626');
    service.selectIcon('coffee');
    service.setTransactionType('income');

    expect(service.canSave()).toBe(true);
    const result = await service.save();

    expect(createCategoryAsync).toHaveBeenCalledOnce();
    expect(updateCategoryAsync).not.toHaveBeenCalled();

    const saved = createCategoryAsync.mock.calls[0][0] as Category;
    expect(saved.id).toBeTruthy();
    expect(saved.name).toBe('Kawa');
    expect(saved.colorHex).toBe('#DC2626');
    expect(saved.icon).toBe('coffee');
    expect(saved.transactionType).toBe('income');
    expect(saved.createdAt).toBeTruthy();
    expect(saved.updatedAt).toBeTruthy();
    expect(result).toEqual({ action: 'save', category: saved });
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should pre-fill fields in edit mode and call updateCategoryAsync on save', async () => {
    const { service, createCategoryAsync, updateCategoryAsync } = setup({
      category: MOCK_CATEGORY,
    });

    expect(service.isEditMode).toBe(true);
    expect(service.allowDelete).toBe(false);
    expect(service.formModel()).toEqual({
      name: 'Jedzenie',
      colorHex: '#2563EB',
      icon: 'shopping_cart',
      sortOrder: 10,
      transactionType: 'expense',
      isHidden: false,
    });

    service.formModel.update((m) => ({ ...m, name: '  Zakupy  ', isHidden: true }));
    const result = await service.save();

    expect(updateCategoryAsync).toHaveBeenCalledOnce();
    expect(createCategoryAsync).not.toHaveBeenCalled();

    const updated = updateCategoryAsync.mock.calls[0][0] as Category;
    expect(updated.id).toBe('cat-1');
    expect(updated.name).toBe('Zakupy');
    expect(updated.isHidden).toBe(true);
    expect(updated.createdAt).toBe(MOCK_CATEGORY.createdAt);
    expect(result).toEqual({ action: 'save', category: updated });
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should disable canSave when name is empty or whitespace-only, or sortOrder is negative or null', async () => {
    const { service, createCategoryAsync } = setup({ category: MOCK_CATEGORY });

    service.formModel.update((m) => ({ ...m, name: '' }));
    expect(service.canSave()).toBe(false);

    service.formModel.update((m) => ({ ...m, name: '   ' }));
    expect(service.canSave()).toBe(false);

    service.formModel.update((m) => ({ ...m, name: 'Jedzenie', sortOrder: -1 }));
    expect(service.canSave()).toBe(false);

    service.formModel.update((m) => ({ ...m, sortOrder: null }));
    expect(service.canSave()).toBe(false);

    const result = await service.save();
    expect(result).toBeNull();
    expect(createCategoryAsync).not.toHaveBeenCalled();
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should enforce allowDelete strictly when both category and allowDelete: true are provided', async () => {
    const createCase = setup({ allowDelete: true });
    expect(createCase.service.allowDelete).toBe(false);
    expect(await createCase.service.deleteCategory()).toBeNull();
    expect(createCase.deleteCategoryAsync).not.toHaveBeenCalled();

    const editWithoutFlag = setup({ category: MOCK_CATEGORY });
    expect(editWithoutFlag.service.allowDelete).toBe(false);
    expect(await editWithoutFlag.service.deleteCategory()).toBeNull();
    expect(editWithoutFlag.deleteCategoryAsync).not.toHaveBeenCalled();

    const editWithFlag = setup({ category: MOCK_CATEGORY, allowDelete: true });
    expect(editWithFlag.service.allowDelete).toBe(true);
    const deleteResult = await editWithFlag.service.deleteCategory();
    expect(editWithFlag.deleteCategoryAsync).toHaveBeenCalledWith('cat-1');
    expect(deleteResult).toEqual({ action: 'delete', categoryId: 'cat-1' });
  });
});
