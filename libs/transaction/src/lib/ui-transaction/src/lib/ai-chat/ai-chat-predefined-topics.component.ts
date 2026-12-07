// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { Component, input, output } from '@angular/core';
import type { AiChatStarterPrompt } from './ai-chat-ui.types';

@Component({
  selector: 'transaction-ai-chat-predefined-topics',
  template: `
    <div class="ai-chat-topics" data-testid="ai-chat-empty">
      <p class="ai-chat-topics__intro" i18n="@@aiChat.emptyIntro">
        Zapytaj o podsumowanie budżetu, kategorie albo poproś o dodanie wydatku.
      </p>
      <div class="ai-chat-topics__list">
        @for (topic of topics(); track topic.id) {
          <button
            type="button"
            class="ai-chat-topics__chip"
            [attr.data-testid]="'ai-chat-starter-' + topic.id"
            [disabled]="disabled()"
            (click)="topicSelected.emit(topic.prompt)"
          >
            {{ topic.label }}
          </button>
        }
      </div>
    </div>
  `,
  styleUrl: './ai-chat-predefined-topics.component.scss',
})
export class AiChatPredefinedTopicsComponent {
  public readonly topics = input<ReadonlyArray<AiChatStarterPrompt>>([]);
  public readonly disabled = input(false);
  public readonly topicSelected = output<string>();
}
