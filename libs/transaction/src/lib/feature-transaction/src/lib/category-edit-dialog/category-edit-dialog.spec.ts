// spec: docs/qa/2026-10-21-ui-ux-audit.md

import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Category, CategoryService } from '@data-access-transaction';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import {
  CategoryEditDialogComponent,
  CategoryEditDialogData,
  CategoryEditDialogResult,
} from './category-edit-dialog';

const MOCK_CATEGORY: Category = {
  id: 'cat-1',
  name: 'Jedzenie',
  colorHex: '#16A34A',
  icon: 'restaurant',
  sortOrder: 10,
  isHidden: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-10-01T00:00:00.000Z',
  transactionType: 'expense',
};

function createMockDialogRef(): MatDialogRef<CategoryEditDialogComponent> {
  return { close: vi.fn() } as unknown as MatDialogRef<CategoryEditDialogComponent>;
}

describe('CategoryEditDialogComponent', () => {
  let mockDialogRef: MatDialogRef<CategoryEditDialogComponent>;
  const mockCategoryService = {
    createCategoryAsync: vi.fn().mockImplementation(async (cat: Category) => cat),
    updateCategoryAsync: vi.fn().mockImplementation(async (cat: Category) => cat),
    deleteCategoryAsync: vi.fn().mockResolvedValue(undefined),
  };

  async function setup(data: CategoryEditDialogData = { category: MOCK_CATEGORY }): Promise<void> {
    vi.clearAllMocks();
    mockDialogRef = createMockDialogRef();

    await render(CategoryEditDialogComponent, {
      providers: [
        { provide: MatDialogRef, useValue: mockDialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: CategoryService, useValue: mockCategoryService },
      ],
    });
  }

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should render dialog title "Edytuj kategorię" in edit mode', async () => {
    await setup();
    expect(screen.getByRole('heading', { name: /edytuj kategorię/i })).toBeVisible();
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should render dialog title "Dodaj kategorię" and create category on Add click', async () => {
    await setup({});

    expect(screen.getByRole('heading', { name: /^dodaj kategorię$/i })).toBeVisible();
    expect(screen.queryByRole('button', { name: /usuń kategorię/i })).toBeNull();

    const addButton = screen.getByRole('button', { name: /^dodaj$/i });
    expect(addButton).toBeDisabled();

    const nameInput = screen.getByRole('textbox', { name: /nazwa kategorii/i });
    await userEvent.type(nameInput, 'Transport');
    expect(addButton).toBeEnabled();

    await userEvent.click(addButton);

    expect(mockCategoryService.createCategoryAsync).toHaveBeenCalledOnce();
    expect(mockCategoryService.updateCategoryAsync).not.toHaveBeenCalled();

    const createdCategory: Category = mockCategoryService.createCategoryAsync.mock.calls[0][0];
    expect(createdCategory.name).toBe('Transport');
    expect(mockDialogRef.close).toHaveBeenCalledWith({
      action: 'save',
      category: createdCategory,
    } satisfies CategoryEditDialogResult);
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should pre-fill form fields with category data', async () => {
    await setup();

    const nameInput = screen.getByRole('textbox', { name: /nazwa kategorii/i });
    expect(nameInput).toHaveValue('Jedzenie');

    const sortOrderInput = screen.getByRole('spinbutton', {
      name: /kolejność sortowania/i,
    });
    expect(sortOrderInput).toHaveValue(10);

    const colorSwatches = screen.getAllByRole('radio', {
      name: /kolor/i,
    });
    const selectedColor = colorSwatches.find((el) => el.getAttribute('aria-checked') === 'true');
    expect(selectedColor).toBeTruthy();
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should disable Save button when name is cleared or whitespace-only', async () => {
    await setup();

    const nameInput = screen.getByRole('textbox', { name: /nazwa kategorii/i });
    await userEvent.clear(nameInput);

    const saveButton = screen.getByRole('button', { name: /zapisz/i });
    expect(saveButton).toBeDisabled();

    await userEvent.type(nameInput, '   ');
    expect(saveButton).toBeDisabled();
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should call updateCategoryAsync and close dialog on Save', async () => {
    await setup();

    const saveButton = screen.getByRole('button', { name: /zapisz/i });
    await userEvent.click(saveButton);

    expect(mockCategoryService.updateCategoryAsync).toHaveBeenCalledOnce();
    const updatedCategory: Category = mockCategoryService.updateCategoryAsync.mock.calls[0][0];
    expect(updatedCategory.id).toBe('cat-1');
    expect(updatedCategory.name).toBe('Jedzenie');

    expect(mockDialogRef.close).toHaveBeenCalledWith({
      action: 'save',
      category: expect.objectContaining({ id: 'cat-1' }),
    } satisfies CategoryEditDialogResult);
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should update category name and save', async () => {
    await setup();

    const nameInput = screen.getByRole('textbox', { name: /nazwa kategorii/i });
    await userEvent.clear(nameInput);
    await userEvent.type(nameInput, 'Nowa nazwa');

    const saveButton = screen.getByRole('button', { name: /zapisz/i });
    await userEvent.click(saveButton);

    const updatedCategory: Category = mockCategoryService.updateCategoryAsync.mock.calls[0][0];
    expect(updatedCategory.name).toBe('Nowa nazwa');
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should persist transactionType toggle and isHidden slide toggle on Save', async () => {
    await setup();

    const incomeToggle = screen.getByRole('radio', { name: /przychód/i });
    await userEvent.click(incomeToggle);

    const hiddenToggle = screen.getByRole('switch', { name: /ukryta kategoria/i });
    await userEvent.click(hiddenToggle);

    const saveButton = screen.getByRole('button', { name: /zapisz/i });
    await userEvent.click(saveButton);

    const updatedCategory: Category = mockCategoryService.updateCategoryAsync.mock.calls[0][0];
    expect(updatedCategory.transactionType).toBe('income');
    expect(updatedCategory.isHidden).toBe(true);
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should close dialog without result on Cancel', async () => {
    await setup();

    const cancelButton = screen.getByRole('button', { name: /anuluj/i });
    await userEvent.click(cancelButton);

    expect(mockDialogRef.close).toHaveBeenCalledWith();
    expect(mockCategoryService.updateCategoryAsync).not.toHaveBeenCalled();
    expect(mockCategoryService.deleteCategoryAsync).not.toHaveBeenCalled();
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should hide delete button in edit mode when allowDelete is omitted', async () => {
    await setup({ category: MOCK_CATEGORY });

    expect(screen.getByRole('button', { name: /zapisz/i })).toBeVisible();
    expect(screen.getByRole('button', { name: /anuluj/i })).toBeVisible();
    expect(screen.queryByRole('button', { name: /usuń kategorię/i })).toBeNull();
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should show confirmation and call deleteCategoryAsync on Delete when allowDelete is true', async () => {
    const originalConfirm = window.confirm;
    window.confirm = vi.fn().mockReturnValue(true);

    try {
      await setup({ category: MOCK_CATEGORY, allowDelete: true });

      const deleteBtn = screen.getByRole('button', {
        name: /usuń kategorię/i,
      });
      await userEvent.click(deleteBtn);

      expect(window.confirm).toHaveBeenCalledWith(expect.stringContaining('Jedzenie'));
      expect(mockCategoryService.deleteCategoryAsync).toHaveBeenCalledWith('cat-1');
      expect(mockDialogRef.close).toHaveBeenCalledWith({
        action: 'delete',
        categoryId: 'cat-1',
      } satisfies CategoryEditDialogResult);
    } finally {
      window.confirm = originalConfirm;
    }
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should not delete when confirmation is cancelled', async () => {
    const originalConfirm = window.confirm;
    window.confirm = vi.fn().mockReturnValue(false);

    try {
      await setup({ category: MOCK_CATEGORY, allowDelete: true });

      const deleteBtn = screen.getByRole('button', {
        name: /usuń kategorię/i,
      });
      await userEvent.click(deleteBtn);

      expect(window.confirm).toHaveBeenCalled();
      expect(mockCategoryService.deleteCategoryAsync).not.toHaveBeenCalled();
      expect(mockDialogRef.close).not.toHaveBeenCalled();
    } finally {
      window.confirm = originalConfirm;
    }
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should have Color picker with selectable swatches and persist choice on Save', async () => {
    await setup();

    const colorSwatches = screen.getAllByRole('radio', { name: /kolor/i });
    expect(colorSwatches.length).toBeGreaterThanOrEqual(10);

    const targetSwatch = colorSwatches.find((el) => el.getAttribute('aria-checked') !== 'true');
    expect(targetSwatch).toBeTruthy();
    if (!targetSwatch) {
      throw new Error('No unselected color found');
    }
    await userEvent.click(targetSwatch);

    expect(targetSwatch.getAttribute('aria-checked')).toBe('true');

    await userEvent.click(screen.getByRole('button', { name: /zapisz/i }));
    const updatedCategory: Category = mockCategoryService.updateCategoryAsync.mock.calls[0][0];
    expect(targetSwatch.getAttribute('aria-label')).toContain(updatedCategory.colorHex);
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should have Icon picker with selectable icons and persist choice on Save', async () => {
    await setup();

    const iconRadios = screen.getAllByRole('radio', { name: /ikona/i });
    expect(iconRadios.length).toBeGreaterThanOrEqual(15);

    const targetIcon = iconRadios.find((el) => el.getAttribute('aria-checked') !== 'true');
    expect(targetIcon).toBeTruthy();
    if (!targetIcon) {
      throw new Error('No unselected icon found');
    }
    await userEvent.click(targetIcon);

    expect(targetIcon.getAttribute('aria-checked')).toBe('true');

    await userEvent.click(screen.getByRole('button', { name: /zapisz/i }));
    const updatedCategory: Category = mockCategoryService.updateCategoryAsync.mock.calls[0][0];
    expect(targetIcon.getAttribute('aria-label')).toContain(updatedCategory.icon);
  });

  // covers: docs/qa/2026-10-21-ui-ux-audit.md#UI-03
  it('should have all required action buttons when allowDelete is true', async () => {
    await setup({ category: MOCK_CATEGORY, allowDelete: true });

    expect(screen.getByRole('button', { name: /zapisz/i })).toBeVisible();
    expect(screen.getByRole('button', { name: /usuń kategorię/i })).toBeVisible();
    expect(screen.getByRole('button', { name: /anuluj/i })).toBeVisible();
  });
});
