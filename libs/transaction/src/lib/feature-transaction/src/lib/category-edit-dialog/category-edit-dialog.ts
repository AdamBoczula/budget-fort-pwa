// spec: docs/qa/2026-10-21-ui-ux-audit.md

import { Component, inject } from '@angular/core';
import { FormField } from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { CategoryEditDialogStateService } from './category-edit-dialog-state.service';

export type {
  CategoryEditDialogData,
  CategoryEditDialogResult,
} from './category-edit-dialog.types';

@Component({
  selector: 'transaction-category-edit-dialog',
  providers: [CategoryEditDialogStateService],
  imports: [
    FormField,
    MatButtonModule,
    MatButtonToggleModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSlideToggleModule,
  ],
  template: `
    @if (state.isEditMode) {
      <h2 mat-dialog-title i18n="@@categoryEditDialog.editTitle">Edytuj kategorię</h2>
    } @else {
      <h2 mat-dialog-title i18n="@@categoryEditDialog.addTitle">Dodaj kategorię</h2>
    }

    <mat-dialog-content>
      <div class="category-edit-dialog__form">
        <mat-form-field appearance="outline" class="category-edit-dialog__full-width">
          <mat-label i18n="@@categoryEditDialog.name">Nazwa kategorii</mat-label>
          <input
            matInput
            [formField]="state.categoryForm.name"
            (keydown.enter)="onEnterSave($event)"
          />
        </mat-form-field>

        <span class="category-edit-dialog__picker-label" i18n="@@categoryEditDialog.color"
          >Kolor</span
        >
        <div class="category-edit-dialog__color-grid" role="radiogroup" aria-label="Wybierz kolor">
          @for (color of state.colors; track color) {
            <div
              class="category-edit-dialog__color-swatch"
              [class.category-edit-dialog__color-swatch--selected]="
                color === state.formModel().colorHex
              "
              [style.background]="color"
              (click)="state.selectColor(color)"
              (keydown.enter)="state.selectColor(color)"
              (keydown.space)="onPickerSpace($event, 'color', color)"
              tabindex="0"
              role="radio"
              [attr.aria-checked]="color === state.formModel().colorHex"
              [attr.aria-label]="'Kolor ' + color"
            ></div>
          }
        </div>

        <span class="category-edit-dialog__picker-label" i18n="@@categoryEditDialog.icon"
          >Ikona</span
        >
        <div class="category-edit-dialog__icon-grid" role="radiogroup" aria-label="Wybierz ikonę">
          @for (icon of state.icons; track icon) {
            <div
              class="category-edit-dialog__icon-item"
              [class.category-edit-dialog__icon-item--selected]="icon === state.formModel().icon"
              (click)="state.selectIcon(icon)"
              (keydown.enter)="state.selectIcon(icon)"
              (keydown.space)="onPickerSpace($event, 'icon', icon)"
              tabindex="0"
              role="radio"
              [attr.aria-checked]="icon === state.formModel().icon"
              [attr.aria-label]="'Ikona ' + icon"
            >
              <mat-icon>{{ icon }}</mat-icon>
            </div>
          }
        </div>

        <mat-form-field appearance="outline" class="category-edit-dialog__full-width">
          <mat-label i18n="@@categoryEditDialog.sortOrder">Kolejność sortowania</mat-label>
          <input
            matInput
            type="number"
            [formField]="state.categoryForm.sortOrder"
            (keydown.enter)="onEnterSave($event)"
          />
        </mat-form-field>

        <span class="category-edit-dialog__picker-label" i18n="@@categoryEditDialog.transactionType"
          >Typ transakcji</span
        >
        <mat-button-toggle-group
          [formField]="state.categoryForm.transactionType"
          aria-label="Typ transakcji"
          class="category-edit-dialog__full-width"
        >
          <mat-button-toggle value="expense" i18n="@@categoryEditDialog.typeExpense"
            >Wydatek</mat-button-toggle
          >
          <mat-button-toggle value="income" i18n="@@categoryEditDialog.typeIncome"
            >Przychód</mat-button-toggle
          >
        </mat-button-toggle-group>

        <mat-slide-toggle
          [formField]="state.categoryForm.isHidden"
          i18n="@@categoryEditDialog.hidden"
        >
          Ukryta kategoria
        </mat-slide-toggle>
      </div>
    </mat-dialog-content>

    <mat-dialog-actions align="end" class="category-edit-dialog__actions">
      @if (state.allowDelete) {
        <button
          mat-button
          type="button"
          color="warn"
          class="category-edit-dialog__delete-btn"
          (click)="onDelete()"
          i18n="@@categoryEditDialog.delete"
        >
          Usuń kategorię
        </button>
      }
      <button mat-button type="button" (click)="onCancel()" i18n="@@categoryEditDialog.cancel">
        Anuluj
      </button>
      <button
        mat-flat-button
        type="button"
        color="primary"
        [disabled]="!state.canSave()"
        (click)="onSave()"
      >
        @if (state.isEditMode) {
          <span i18n="@@categoryEditDialog.save">Zapisz</span>
        } @else {
          <span i18n="@@categoryEditDialog.add">Dodaj</span>
        }
      </button>
    </mat-dialog-actions>
  `,
  styleUrl: './category-edit-dialog.scss',
})
export class CategoryEditDialogComponent {
  protected readonly state = inject(CategoryEditDialogStateService);
  private readonly dialogRef = inject(MatDialogRef<CategoryEditDialogComponent>);

  protected async onSave(): Promise<void> {
    const result = await this.state.save();
    if (result) {
      this.dialogRef.close(result);
    }
  }

  protected onCancel(): void {
    this.dialogRef.close();
  }

  protected onEnterSave(event: Event): void {
    if (!this.state.canSave()) {
      return;
    }
    event.preventDefault();
    void this.onSave();
  }

  protected onPickerSpace(event: Event, kind: 'color' | 'icon', value: string): void {
    event.preventDefault();
    if (kind === 'color') {
      this.state.selectColor(value);
      return;
    }
    this.state.selectIcon(value);
  }

  protected async onDelete(): Promise<void> {
    if (!this.state.allowDelete) {
      return;
    }

    const confirmed = window.confirm(
      `Czy na pewno chcesz usunąć kategorię "${this.state.editingCategoryName}"?`,
    );
    if (!confirmed) {
      return;
    }

    const result = await this.state.deleteCategory();
    if (result) {
      this.dialogRef.close(result);
    }
  }
}
