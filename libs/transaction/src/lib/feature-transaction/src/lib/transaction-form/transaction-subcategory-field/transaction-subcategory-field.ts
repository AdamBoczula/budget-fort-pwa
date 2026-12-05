// spec: docs/qa/2026-10-21-ui-ux-audit.md
// spec: docs/specs/budget/poprawa-ux-ui-mvp.md

import { Component, input, output } from '@angular/core';
import { FieldTree, FormField } from '@angular/forms/signals';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { Subcategory } from '@data-access-transaction';

@Component({
  selector: 'transaction-subcategory-field',
  imports: [FormField, MatAutocompleteModule, MatFormFieldModule, MatInputModule],
  template: `
    @if (quickSubcategories(); as quickSubs) {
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
              [class.subcategory-chip--active]="selectedSubcategory() === sub.name"
              (click)="chipSelect.emit(sub.name)"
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
        [formField]="field()"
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
  `,
  styleUrl: './transaction-subcategory-field.scss',
})
export class TransactionSubcategoryFieldComponent {
  readonly field = input.required<FieldTree<string>>();
  readonly quickSubcategories = input<Subcategory[]>([]);
  readonly filteredSubcategories = input<Subcategory[]>([]);
  readonly selectedSubcategory = input<string>('');

  readonly chipSelect = output<string>();
}
