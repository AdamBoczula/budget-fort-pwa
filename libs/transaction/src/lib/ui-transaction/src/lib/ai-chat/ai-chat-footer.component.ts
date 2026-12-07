// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { Component, computed, ElementRef, input, output, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'transaction-ai-chat-footer',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <footer class="ai-chat-footer">
      <textarea
        #composerInput
        id="ai-chat-composer-input"
        name="aiChatMessage"
        class="ai-chat-footer__input"
        rows="2"
        data-testid="ai-chat-input"
        i18n-placeholder="@@aiChat.inputPlaceholder"
        placeholder="Napisz wiadomość..."
        i18n-aria-label="@@aiChat.inputAria"
        aria-label="Wiadomość do asystenta AI"
        [disabled]="disabled()"
        [value]="draftText()"
        (input)="onDraftInput($event)"
        (keydown)="onKeydown($event)"
      ></textarea>
      <button
        type="button"
        matIconButton
        class="ai-chat-footer__send-btn"
        data-testid="ai-chat-send-btn"
        [disabled]="!canSend()"
        i18n-aria-label="@@aiChat.sendAria"
        aria-label="Wyślij wiadomość"
        (click)="onSubmit()"
      >
        <mat-icon class="ai-chat-footer__send-icon">send</mat-icon>
      </button>
    </footer>
  `,
  styleUrl: './ai-chat-footer.component.scss',
})
export class AiChatFooterComponent {
  public readonly disabled = input(false);
  public readonly draftText = input('');
  public readonly draftTextChange = output<string>();
  public readonly submitRequested = output<void>();

  private readonly composerInput = viewChild<ElementRef<HTMLTextAreaElement>>('composerInput');

  protected readonly canSend = computed(
    () => !this.disabled() && this.draftText().trim().length > 0,
  );

  public focusInput(): void {
    this.composerInput()?.nativeElement.focus();
  }

  protected onDraftInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement;
    this.draftTextChange.emit(target.value);
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.onSubmit();
    }
  }

  protected onSubmit(): void {
    if (!this.canSend()) {
      return;
    }
    this.submitRequested.emit();
  }
}
