// spec: docs/specs/budget/future-month-budget-planning.md

import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatIconModule } from '@angular/material/icon';

export type BudgetPeriodMode = 'month' | 'year';

@Component({
  selector: 'budget-period-selector',
  imports: [MatButtonModule, MatButtonToggleModule, MatIconModule],
  template: `
    <div class="period-selector">
      <div class="period-selector__navigation">
        <button
          mat-icon-button
          type="button"
          (click)="previous.emit()"
          [disabled]="!canGoPrevious()"
          aria-label="Poprzedni okres"
        >
          <mat-icon>chevron_left</mat-icon>
        </button>

        <span class="period-selector__label">{{ periodLabel() }}</span>

        <button
          mat-icon-button
          type="button"
          (click)="next.emit()"
          [disabled]="!canGoNext()"
          aria-label="Następny okres"
        >
          <mat-icon>chevron_right</mat-icon>
        </button>
      </div>

      <div class="period-selector__controls">
        <mat-button-toggle-group
          [value]="periodMode()"
          (change)="modeChange.emit($event.value)"
          aria-label="Tryb okresu"
        >
          <mat-button-toggle value="month">Miesiąc</mat-button-toggle>
          <mat-button-toggle value="year">Rok</mat-button-toggle>
        </mat-button-toggle-group>
      </div>
    </div>
  `,
  styleUrl: './budget-period-selector.component.scss',
})
export class BudgetPeriodSelectorComponent {
  readonly periodLabel = input.required<string>();
  readonly periodMode = input.required<BudgetPeriodMode>();
  readonly canGoPrevious = input.required<boolean>();
  readonly canGoNext = input.required<boolean>();

  readonly previous = output<void>();
  readonly next = output<void>();
  readonly modeChange = output<BudgetPeriodMode>();
}
