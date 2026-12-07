// spec: docs/specs/ai/local-ai-chat-sidebar.md

import {
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import {
  AiChatDownloadableStateComponent,
  AiChatDownloadingStateComponent,
  AiChatFooterComponent,
  AiChatHeaderComponent,
  AiChatMessagesContentComponent,
  AiChatPredefinedTopicsComponent,
} from '@ui-transaction';
import { AiChatStateService } from './ai-chat-state.service';

@Component({
  selector: 'transaction-ai-chat-sidebar',
  imports: [
    MatButtonModule,
    AiChatHeaderComponent,
    AiChatDownloadingStateComponent,
    AiChatDownloadableStateComponent,
    AiChatPredefinedTopicsComponent,
    AiChatMessagesContentComponent,
    AiChatFooterComponent,
  ],
  template: `
    <section
      class="ai-chat"
      [class.ai-chat--bottom-sheet]="isBottomSheet()"
      aria-labelledby="ai-chat-title"
      data-testid="ai-chat-sidebar"
    >
      <transaction-ai-chat-header
        [isBottomSheet]="isBottomSheet()"
        [isExpanded]="isExpanded()"
        [canReset]="canReset()"
        (expandToggled)="expandToggled.emit()"
        (resetRequested)="onReset()"
        (closeRequested)="closeRequested.emit()"
      />

      @if (showDownloadingState()) {
        <transaction-ai-chat-downloading-state [downloadProgress]="downloadProgress()" />
      } @else if (showDownloadableState()) {
        <transaction-ai-chat-downloadable-state
          [errorMessage]="errorMessage()"
          (downloadRequested)="onDownloadModel()"
        />
      } @else {
        <div
          #messagesContainer
          class="ai-chat__messages"
          role="log"
          aria-live="polite"
          data-testid="ai-chat-messages"
        >
          @if (messages().length === 0) {
            <transaction-ai-chat-predefined-topics
              [topics]="starterPrompts"
              [disabled]="isComposerDisabled()"
              (topicSelected)="onSelectStarter($event)"
            />
          } @else {
            <transaction-ai-chat-messages-content
              [messages]="messages()"
              (confirmPending)="onConfirmPending()"
              (cancelPending)="onCancelPending()"
            />
          }

          @if (isBusy() && !pendingConfirmation()) {
            <div class="ai-chat__generating" data-testid="ai-chat-generating">
              <span class="ai-chat__generating-text" i18n="@@aiChat.generating">
                Asystent analizuje...
              </span>
              <button
                type="button"
                mat-stroked-button
                class="ai-chat__abort-btn"
                data-testid="ai-chat-abort-btn"
                (click)="onAbort()"
                i18n="@@aiChat.abortBtn"
              >
                Przerwij
              </button>
            </div>
          }
        </div>

        <transaction-ai-chat-footer
          [disabled]="isComposerDisabled()"
          [draftText]="draftText()"
          (draftTextChange)="draftText.set($event)"
          (submitRequested)="onSubmit()"
        />
      }
    </section>
  `,
  styleUrl: './ai-chat-sidebar.component.scss',
})
export class AiChatSidebarComponent {
  private readonly chatState = inject(AiChatStateService);

  public readonly isOpen = input(false);
  public readonly isBottomSheet = input(false);
  public readonly isExpanded = input(false);
  public readonly expandToggled = output<void>();
  public readonly closeRequested = output<void>();

  private readonly messagesContainer = viewChild<ElementRef<HTMLElement>>('messagesContainer');
  private readonly downloadableState = viewChild(AiChatDownloadableStateComponent);
  private readonly chatFooter = viewChild(AiChatFooterComponent);

  protected readonly draftText = signal('');

  protected readonly availability = this.chatState.availability;
  protected readonly isDownloading = this.chatState.isDownloading;
  protected readonly downloadProgress = this.chatState.downloadProgress;
  protected readonly isBusy = this.chatState.isBusy;
  protected readonly messages = this.chatState.messages;
  protected readonly pendingConfirmation = this.chatState.pendingConfirmation;
  protected readonly errorMessage = this.chatState.errorMessage;
  protected readonly starterPrompts = this.chatState.starterPrompts;

  protected readonly showDownloadingState = computed(
    () => this.isDownloading() || this.availability() === 'downloading',
  );
  protected readonly showDownloadableState = computed(
    () => !this.showDownloadingState() && this.availability() === 'downloadable',
  );
  protected readonly isComposerDisabled = computed(
    () => this.isBusy() || this.pendingConfirmation() !== null,
  );
  protected readonly canReset = computed(
    () => this.messages().length > 0 || this.isBusy() || this.errorMessage() !== null,
  );

  constructor() {
    effect(() => {
      const open = this.isOpen();
      const downloadable = this.showDownloadableState();
      if (!open) {
        return;
      }

      queueMicrotask(() => {
        if (downloadable) {
          this.downloadableState()?.focusDownloadButton();
        } else {
          this.chatFooter()?.focusInput();
        }
      });
    });

    effect(() => {
      const count = this.messages().length;
      if (count === 0) {
        return;
      }

      queueMicrotask(() => {
        const el = this.messagesContainer()?.nativeElement;
        if (el) {
          el.scrollTop = el.scrollHeight;
        }
      });
    });
  }

  protected onSubmit(): void {
    const text = this.draftText();
    if (this.isComposerDisabled() || text.trim().length === 0) {
      return;
    }

    this.draftText.set('');
    void this.chatState.sendMessage(text);
  }

  protected onSelectStarter(prompt: string): void {
    if (this.isComposerDisabled()) {
      return;
    }
    void this.chatState.sendMessage(prompt);
  }

  protected onDownloadModel(): void {
    void this.chatState.downloadModel();
  }

  protected onConfirmPending(): void {
    this.chatState.confirmPending();
  }

  protected onCancelPending(): void {
    this.chatState.cancelPending();
  }

  protected onAbort(): void {
    this.chatState.abortCurrent();
  }

  protected onReset(): void {
    this.draftText.set('');
    this.chatState.resetConversation();
  }
}
