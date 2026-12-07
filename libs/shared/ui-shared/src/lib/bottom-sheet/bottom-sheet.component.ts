// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { Component, input, output } from '@angular/core';

@Component({
  selector: 'bf-bottom-sheet',
  host: {
    '(document:keydown.escape)': 'onEscape()',
  },
  template: `
    @if (opened()) {
      <div
        class="bf-bottom-sheet__backdrop"
        animate.enter="bf-bottom-sheet__backdrop--enter"
        animate.leave="bf-bottom-sheet__backdrop--leave"
        [attr.data-testid]="backdropTestId()"
        aria-hidden="true"
        (click)="closeRequested.emit()"
      ></div>
      <aside
        class="bf-bottom-sheet"
        [class.bf-bottom-sheet--expanded]="expanded()"
        animate.enter="bf-bottom-sheet--enter"
        animate.leave="bf-bottom-sheet--leave"
        role="dialog"
        aria-modal="true"
        [attr.aria-label]="ariaLabel()"
        [attr.data-testid]="sheetTestId()"
      >
        <ng-content />
      </aside>
    }
  `,
  styleUrl: './bottom-sheet.component.scss',
})
export class BottomSheetComponent {
  public readonly opened = input(false);
  public readonly expanded = input(false);
  public readonly ariaLabel = input('');
  public readonly sheetTestId = input('bf-bottom-sheet');
  public readonly backdropTestId = input('bf-bottom-sheet-backdrop');
  public readonly closeRequested = output<void>();

  protected onEscape(): void {
    if (this.opened()) {
      this.closeRequested.emit();
    }
  }
}
