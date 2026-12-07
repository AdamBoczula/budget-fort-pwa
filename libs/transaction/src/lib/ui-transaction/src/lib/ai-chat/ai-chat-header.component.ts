// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'transaction-ai-chat-header',
  imports: [MatButtonModule, MatIconModule],
  template: `
    @if (isBottomSheet()) {
      <button
        type="button"
        class="ai-chat-header__sheet-handle"
        data-testid="ai-chat-sheet-handle"
        [attr.aria-expanded]="isExpanded()"
        [attr.aria-label]="isExpanded() ? collapseSheetAria : expandSheetAria"
        (click)="expandToggled.emit()"
      >
        <span class="ai-chat-header__sheet-pill" aria-hidden="true"></span>
      </button>
    }

    <header class="ai-chat-header">
      <div class="ai-chat-header__title-group">
        <mat-icon class="ai-chat-header__title-icon" aria-hidden="true">auto_awesome</mat-icon>
        <div class="ai-chat-header__titles">
          <h2 id="ai-chat-title" class="ai-chat-header__title" i18n="@@aiChat.title">
            Asystent AI
          </h2>
          <span class="ai-chat-header__privacy-badge" i18n="@@aiChat.localBadge">
            Lokalnie na urządzeniu
          </span>
        </div>
      </div>

      <div class="ai-chat-header__actions">
        @if (isBottomSheet()) {
          <button
            type="button"
            matIconButton
            class="ai-chat-header__btn"
            data-testid="ai-chat-expand-btn"
            [attr.aria-expanded]="isExpanded()"
            [attr.aria-label]="isExpanded() ? collapseSheetAria : expandSheetAria"
            (click)="expandToggled.emit()"
          >
            <mat-icon>{{ isExpanded() ? 'expand_more' : 'expand_less' }}</mat-icon>
          </button>
        }

        <button
          type="button"
          matIconButton
          class="ai-chat-header__btn"
          data-testid="ai-chat-reset-btn"
          [disabled]="!canReset()"
          i18n-aria-label="@@aiChat.resetAria"
          aria-label="Nowa rozmowa"
          (click)="resetRequested.emit()"
        >
          <mat-icon>refresh</mat-icon>
        </button>

        <button
          type="button"
          matIconButton
          class="ai-chat-header__btn"
          data-testid="ai-chat-close-btn"
          i18n-aria-label="@@aiChat.closeAria"
          aria-label="Zamknij panel AI"
          (click)="closeRequested.emit()"
        >
          <mat-icon>close</mat-icon>
        </button>
      </div>
    </header>
  `,
  styleUrl: './ai-chat-header.component.scss',
})
export class AiChatHeaderComponent {
  public readonly isBottomSheet = input(false);
  public readonly isExpanded = input(false);
  public readonly canReset = input(false);
  public readonly expandToggled = output<void>();
  public readonly resetRequested = output<void>();
  public readonly closeRequested = output<void>();

  protected readonly expandSheetAria = $localize`:@@aiChat.expandAria:Rozwiń panel AI`;
  protected readonly collapseSheetAria = $localize`:@@aiChat.collapseAria:Zwiń panel AI`;
}
