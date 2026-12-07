// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { Component, ElementRef, input, output, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'transaction-ai-chat-downloadable-state',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <div class="ai-chat-setup" data-testid="ai-chat-downloadable-state">
      <mat-icon class="ai-chat-setup__icon" aria-hidden="true">memory</mat-icon>
      <h3 class="ai-chat-setup__title" i18n="@@aiChat.downloadableTitle">
        Aktywuj lokalnego asystenta AI
      </h3>
      <p class="ai-chat-setup__text" i18n="@@aiChat.downloadableDescription">
        Model Gemini Nano wymaga jednorazowego pobrania na urządzenie. Wszystkie Twoje dane
        budżetowe pozostają prywatne i lokalne.
      </p>
      @if (errorMessage()) {
        <p class="ai-chat-setup__error-banner" role="alert" data-testid="ai-chat-error-banner">
          {{ errorMessage() }}
        </p>
      }
      <button
        #downloadBtn
        type="button"
        mat-flat-button
        class="ai-chat-setup__download-btn"
        data-testid="ai-chat-download-btn"
        (click)="downloadRequested.emit()"
        i18n="@@aiChat.downloadBtn"
      >
        Pobierz model AI
      </button>
    </div>
  `,
  styleUrl: './ai-chat-downloadable-state.component.scss',
})
export class AiChatDownloadableStateComponent {
  public readonly errorMessage = input<string | null>(null);
  public readonly downloadRequested = output<void>();

  private readonly downloadBtn = viewChild('downloadBtn', { read: ElementRef });

  public focusDownloadButton(): void {
    (this.downloadBtn()?.nativeElement as HTMLElement | undefined)?.focus();
  }
}
