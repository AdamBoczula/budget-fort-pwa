// spec: docs/specs/budget/future-month-budget-planning.md

import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

@Component({
  selector: 'budget-sticky-save-bar',
  imports: [MatButtonModule, MatProgressSpinnerModule],
  template: `
    <div class="sticky-save-bar" data-testid="budget-sticky-summary">
      <div class="sticky-save-bar__summary">
        <span class="sticky-save-bar__label">{{ label() }}</span>
        <span class="sticky-save-bar__total" data-testid="sticky-overall-budget">
          {{ formattedTotal() }}
        </span>
      </div>
      <div class="sticky-save-bar__actions">
        <button
          mat-raised-button
          color="primary"
          type="button"
          [disabled]="saving()"
          (click)="save.emit()"
        >
          @if (saving()) {
            <mat-progress-spinner mode="indeterminate" diameter="20" />
          }
          {{ saveLabel() }}
        </button>
      </div>
    </div>
  `,
  styleUrl: './budget-sticky-save-bar.component.scss',
})
export class BudgetStickySaveBarComponent {
  readonly formattedTotal = input.required<string>();
  readonly label = input<string>('Zaplanowano');
  readonly saving = input<boolean>(false);
  readonly saveLabel = input<string>('Zapisz');

  readonly save = output<void>();
}
