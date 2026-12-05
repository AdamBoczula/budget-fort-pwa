import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Subcategory, SubcategoryService } from '@data-access-transaction';
import { render, screen } from '@testing-library/angular';
import userEvent from '@testing-library/user-event';
import {
  SubcategoryEditDialogComponent,
  SubcategoryEditDialogData,
  SubcategoryEditDialogResult,
} from './subcategory-edit-dialog';

const MOCK_SUBCATEGORY: Subcategory = {
  id: 'sub-1',
  categoryId: 'cat-1',
  name: 'Biedronka',
};

describe('SubcategoryEditDialogComponent', () => {
  let mockDialogRef: MatDialogRef<SubcategoryEditDialogComponent>;
  const mockSubcategoryService = {
    updateSubcategoryAsync: vi.fn().mockResolvedValue(undefined),
    upsertSubcategoryAsync: vi.fn().mockResolvedValue(undefined),
  };

  async function setup(data: SubcategoryEditDialogData = { categoryId: 'cat-1' }): Promise<void> {
    vi.clearAllMocks();
    mockDialogRef = { close: vi.fn() } as unknown as MatDialogRef<SubcategoryEditDialogComponent>;

    await render(SubcategoryEditDialogComponent, {
      providers: [
        { provide: MatDialogRef, useValue: mockDialogRef },
        { provide: MAT_DIALOG_DATA, useValue: data },
        { provide: SubcategoryService, useValue: mockSubcategoryService },
      ],
    });
  }

  it('should render add mode title, disable submit for empty/whitespace input, and upsert trimmed name', async () => {
    const user = userEvent.setup();
    await setup({ categoryId: 'cat-1' });

    expect(screen.getByRole('heading', { name: /dodaj podkategorię/i })).toBeVisible();

    const addButton = screen.getByRole('button', { name: /^dodaj$/i });
    expect(addButton).toBeDisabled();

    const nameInput = screen.getByRole('textbox', { name: /nazwa podkategorii/i });
    await user.type(nameInput, '   ');
    expect(addButton).toBeDisabled();

    await user.clear(nameInput);
    await user.type(nameInput, '  Lidl  ');
    expect(addButton).toBeEnabled();

    await user.click(addButton);

    expect(mockSubcategoryService.upsertSubcategoryAsync).toHaveBeenCalledWith('cat-1', 'Lidl');
    expect(mockSubcategoryService.updateSubcategoryAsync).not.toHaveBeenCalled();
    expect(mockDialogRef.close).toHaveBeenCalledWith({
      subcategory: { id: '', categoryId: 'cat-1', name: 'Lidl' },
    } satisfies SubcategoryEditDialogResult);
  });

  it('should render edit mode title, pre-fill name, and update trimmed name on save', async () => {
    const user = userEvent.setup();
    await setup({ categoryId: 'cat-1', subcategory: MOCK_SUBCATEGORY });

    expect(screen.getByRole('heading', { name: /edytuj podkategorię/i })).toBeVisible();

    const nameInput = screen.getByRole('textbox', { name: /nazwa podkategorii/i });
    expect(nameInput).toHaveValue('Biedronka');

    await user.clear(nameInput);
    await user.type(nameInput, '  Kaufland  ');

    const saveButton = screen.getByRole('button', { name: /^zapisz$/i });
    await user.click(saveButton);

    const expectedUpdated: Subcategory = {
      ...MOCK_SUBCATEGORY,
      name: 'Kaufland',
    };
    expect(mockSubcategoryService.updateSubcategoryAsync).toHaveBeenCalledWith(expectedUpdated);
    expect(mockSubcategoryService.upsertSubcategoryAsync).not.toHaveBeenCalled();
    expect(mockDialogRef.close).toHaveBeenCalledWith({
      subcategory: expectedUpdated,
    } satisfies SubcategoryEditDialogResult);
  });

  it('should close dialog without saving on Cancel', async () => {
    const user = userEvent.setup();
    await setup({ categoryId: 'cat-1', subcategory: MOCK_SUBCATEGORY });

    await user.click(screen.getByRole('button', { name: /anuluj/i }));

    expect(mockSubcategoryService.updateSubcategoryAsync).not.toHaveBeenCalled();
    expect(mockSubcategoryService.upsertSubcategoryAsync).not.toHaveBeenCalled();
    expect(mockDialogRef.close).toHaveBeenCalledWith();
  });
});
