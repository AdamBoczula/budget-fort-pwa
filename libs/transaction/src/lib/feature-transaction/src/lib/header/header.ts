// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { Component, input, output } from '@angular/core';
import { TransactionHeaderToolbarComponent } from '@ui-transaction';

@Component({
  selector: 'transaction-header',
  imports: [TransactionHeaderToolbarComponent],
  template: `
    <transaction-header-toolbar
      [monthName]="monthName()"
      [showAiChat]="showAiChat()"
      [isAiChatOpen]="isAiChatOpen()"
      [isAiChatDownloading]="isAiChatDownloading()"
      (menuClick)="requestMenuOpen()"
      (aiChatClick)="requestAiChatToggle()"
    />
  `,
  styleUrl: './header.scss',
})
export class TransactionTopBarComponent {
  public readonly monthName = input('');
  public readonly showAiChat = input(false);
  public readonly isAiChatOpen = input(false);
  public readonly isAiChatDownloading = input(false);
  public readonly menuClick = output<void>();
  public readonly aiChatClick = output<void>();

  protected requestMenuOpen(): void {
    this.menuClick.emit();
  }

  protected requestAiChatToggle(): void {
    this.aiChatClick.emit();
  }
}
