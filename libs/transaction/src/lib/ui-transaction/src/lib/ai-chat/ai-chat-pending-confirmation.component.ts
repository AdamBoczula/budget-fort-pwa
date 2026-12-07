// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import type { AiChatConfirmationView } from './ai-chat-ui.types';

@Component({
  selector: 'transaction-ai-chat-pending-confirmation',
  imports: [MatButtonModule],
  template: `
    @let card = confirmation();
    <div
      class="ai-chat-confirmation"
      [class.ai-chat-confirmation--confirmed]="card.status === 'confirmed'"
      [class.ai-chat-confirmation--cancelled]="card.status === 'cancelled'"
      data-testid="ai-chat-confirmation-card"
    >
      <h3 class="ai-chat-confirmation__title">{{ card.title }}</h3>
      <dl class="ai-chat-confirmation__fields">
        @for (field of card.fields; track field.label) {
          <div class="ai-chat-confirmation__row">
            <dt class="ai-chat-confirmation__label">{{ field.label }}</dt>
            <dd class="ai-chat-confirmation__value">{{ field.value }}</dd>
          </div>
        }
      </dl>

      @if (card.status === 'pending') {
        <div class="ai-chat-confirmation__actions">
          <button
            type="button"
            mat-flat-button
            class="ai-chat-confirmation__confirm-btn"
            data-testid="ai-chat-confirm-btn"
            (click)="confirmRequested.emit()"
            i18n="@@aiChat.confirmBtn"
          >
            Potwierdź
          </button>
          <button
            type="button"
            mat-stroked-button
            class="ai-chat-confirmation__cancel-btn"
            data-testid="ai-chat-cancel-btn"
            (click)="cancelRequested.emit()"
            i18n="@@aiChat.cancelBtn"
          >
            Anuluj
          </button>
        </div>
      } @else if (card.status === 'confirmed') {
        <span
          class="ai-chat-confirmation__status ai-chat-confirmation__status--confirmed"
          data-testid="ai-chat-confirmation-status"
          i18n="@@aiChat.statusConfirmed"
        >
          Zatwierdzono
        </span>
      } @else {
        <span
          class="ai-chat-confirmation__status ai-chat-confirmation__status--cancelled"
          data-testid="ai-chat-confirmation-status"
          i18n="@@aiChat.statusCancelled"
        >
          Anulowano
        </span>
      }
    </div>
  `,
  styleUrl: './ai-chat-pending-confirmation.component.scss',
})
export class AiChatPendingConfirmationComponent {
  public readonly confirmation = input.required<AiChatConfirmationView>();
  public readonly confirmRequested = output<void>();
  public readonly cancelRequested = output<void>();
}
