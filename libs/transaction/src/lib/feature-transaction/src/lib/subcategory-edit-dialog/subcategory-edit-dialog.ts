import { Component, computed, inject, signal } from '@angular/core';
import { form, FormField, required, submit, validate } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Subcategory, SubcategoryService } from '@data-access-transaction';

export type SubcategoryEditDialogData = {
  categoryId: string;
  subcategory?: Subcategory;
};

export type SubcategoryEditDialogResult = {
  subcategory: Subcategory;
};

type SubcategoryEditFormModel = {
  name: string;
};

@Component({
  selector: 'transaction-subcategory-edit-dialog',
  imports: [FormField, MatButtonModule, MatDialogModule, MatFormFieldModule, MatInputModule],
  template: `
    <h2 mat-dialog-title i18n="@@subcategoryEditDialog.title">
      {{ isEditMode ? 'Edytuj podkategorię' : 'Dodaj podkategorię' }}
    </h2>

    <mat-dialog-content>
      <mat-form-field appearance="outline" class="full-width" floatLabel="always">
        <mat-label i18n="@@subcategoryEditDialog.name">Nazwa podkategorii</mat-label>
        <input matInput [formField]="subcategoryForm.name" (keydown.enter)="onEnterSave($event)" />
      </mat-form-field>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button type="button" (click)="cancel()" i18n="@@subcategoryEditDialog.cancel">
        Anuluj
      </button>
      <button
        mat-flat-button
        type="button"
        color="primary"
        [disabled]="!canSave()"
        (click)="save()"
        i18n="@@subcategoryEditDialog.save"
      >
        {{ isEditMode ? 'Zapisz' : 'Dodaj' }}
      </button>
    </mat-dialog-actions>
  `,
  styleUrl: './subcategory-edit-dialog.scss',
})
export class SubcategoryEditDialogComponent {
  private readonly dialogRef = inject(MatDialogRef<SubcategoryEditDialogComponent>);
  private readonly dialogData = inject<SubcategoryEditDialogData>(MAT_DIALOG_DATA);
  private readonly subcategoryService = inject(SubcategoryService);

  protected readonly isEditMode = Boolean(this.dialogData.subcategory);
  protected readonly categoryId = this.dialogData.categoryId;

  protected readonly formModel = signal<SubcategoryEditFormModel>({
    name: this.dialogData.subcategory?.name ?? '',
  });

  protected readonly subcategoryForm = form(this.formModel, (s) => {
    required(s.name);
    validate(s.name, ({ value }) => (value().trim().length > 0 ? undefined : { kind: 'blank' }));
  });

  protected readonly canSave = computed(
    () => this.subcategoryForm().valid() && Boolean(this.categoryId),
  );

  protected onEnterSave(event: Event): void {
    if (!this.canSave()) {
      return;
    }
    event.preventDefault();
    void this.save();
  }

  protected async save(): Promise<void> {
    if (!this.canSave()) {
      return;
    }

    await submit(this.subcategoryForm, async () => {
      const trimmedName = this.formModel().name.trim();

      if (this.isEditMode && this.dialogData.subcategory) {
        const updated: Subcategory = {
          ...this.dialogData.subcategory,
          name: trimmedName,
        };
        await this.subcategoryService.updateSubcategoryAsync(updated);
        this.dialogRef.close({ subcategory: updated });
      } else {
        await this.subcategoryService.upsertSubcategoryAsync(this.categoryId, trimmedName);
        this.dialogRef.close({
          subcategory: { id: '', categoryId: this.categoryId, name: trimmedName },
        });
      }
    });
  }

  protected cancel(): void {
    this.dialogRef.close();
  }
}
