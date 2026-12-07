// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { Component, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';

@Component({
  selector: 'transaction-ai-chat-downloading-state',
  imports: [MatIconModule, MatProgressBarModule],
  template: `
    <div class="ai-chat-setup" data-testid="ai-chat-downloading-state">
      <mat-icon class="ai-chat-setup__icon" aria-hidden="true">downloading</mat-icon>
      <h3 class="ai-chat-setup__title" i18n="@@aiChat.downloadingTitle">
        Pobieranie lokalnego modelu AI...
      </h3>
      <p class="ai-chat-setup__text" i18n="@@aiChat.downloadingDescription">
        Gemini Nano jest pobierany jednorazowo do pamięci przeglądarki. Po zakończeniu czat będzie
        działać również w trybie offline.
      </p>
      <mat-progress-bar
        class="ai-chat-setup__progress"
        [mode]="downloadProgress() !== null ? 'determinate' : 'indeterminate'"
        [value]="downloadProgress() ?? 0"
      />
      @if (downloadProgress() !== null) {
        <span class="ai-chat-setup__progress-label" data-testid="ai-chat-download-progress">
          {{ downloadProgress() }}%
        </span>
      }
    </div>
  `,
  styleUrl: './ai-chat-downloading-state.component.scss',
})
export class AiChatDownloadingStateComponent {
  public readonly downloadProgress = input<number | null>(null);
}
