// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AiChatPendingConfirmationComponent } from './ai-chat-pending-confirmation.component';
import type { AiChatMessageView } from './ai-chat-ui.types';

@Component({
  selector: 'transaction-ai-chat-messages-content',
  imports: [MatIconModule, AiChatPendingConfirmationComponent],
  template: `
    @for (msg of messages(); track msg.id) {
      <article
        class="ai-chat-message"
        [class.ai-chat-message--user]="msg.role === 'user'"
        [class.ai-chat-message--assistant]="msg.role === 'assistant'"
        [class.ai-chat-message--error]="msg.isError === true"
      >
        @if (msg.toolCalls?.length) {
          <div class="ai-chat-message__tool-badges">
            @for (tool of msg.toolCalls; track $index) {
              <span
                class="ai-chat-message__tool-badge"
                [class.ai-chat-message__tool-badge--failed]="!tool.ok"
              >
                <mat-icon class="ai-chat-message__tool-badge-icon" aria-hidden="true">
                  {{ tool.ok ? 'check_circle' : 'error' }}
                </mat-icon>
                <span>{{ tool.toolName }}</span>
              </span>
            }
          </div>
        }

        @if (msg.content) {
          <p class="ai-chat-message__text">{{ msg.content }}</p>
        }

        @if (msg.confirmation; as confirmation) {
          <transaction-ai-chat-pending-confirmation
            [confirmation]="confirmation"
            (confirmRequested)="confirmPending.emit()"
            (cancelRequested)="cancelPending.emit()"
          />
        }
      </article>
    }
  `,
  styleUrl: './ai-chat-messages-content.component.scss',
})
export class AiChatMessagesContentComponent {
  public readonly messages = input<ReadonlyArray<AiChatMessageView>>([]);
  public readonly confirmPending = output<void>();
  public readonly cancelPending = output<void>();
}
