// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AiChatMessagesContentComponent } from './ai-chat-messages-content.component';
import type { AiChatMessageView } from './ai-chat-ui.types';

describe('AiChatMessagesContentComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiChatMessagesContentComponent],
      providers: [provideNoopAnimations()],
    }).compileComponents();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-6
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-7
  it('AC-6 & AC-7: should render user/assistant/error bubbles, tool badges, and forward confirmation events', () => {
    const messages: ReadonlyArray<AiChatMessageView> = [
      { id: 'm-1', role: 'user', content: 'Podsumuj', createdAt: 1 },
      {
        id: 'm-2',
        role: 'assistant',
        content: 'Błąd narzędzia',
        createdAt: 2,
        isError: true,
        toolCalls: [
          { toolName: 'list_categories', ok: true, readOnly: true },
          { toolName: 'get_budget_summary', ok: false, readOnly: true },
        ],
        confirmation: {
          title: 'Potwierdź',
          fields: [{ label: 'Kwota', value: '20,00 zł' }],
          status: 'pending',
        },
      },
    ];

    const fixture = TestBed.createComponent(AiChatMessagesContentComponent);
    fixture.componentRef.setInput('messages', messages);
    fixture.detectChanges();

    let confirmCount = 0;
    let cancelCount = 0;
    fixture.componentInstance.confirmPending.subscribe(() => {
      confirmCount += 1;
    });
    fixture.componentInstance.cancelPending.subscribe(() => {
      cancelCount += 1;
    });

    const articles = Array.from(
      fixture.nativeElement.querySelectorAll('article.ai-chat-message'),
    ) as HTMLElement[];
    expect(articles).toHaveLength(2);
    expect(articles[0].classList.contains('ai-chat-message--user')).toBe(true);
    expect(articles[1].classList.contains('ai-chat-message--assistant')).toBe(true);
    expect(articles[1].classList.contains('ai-chat-message--error')).toBe(true);

    const badges = Array.from(
      fixture.nativeElement.querySelectorAll('.ai-chat-message__tool-badge'),
    ) as HTMLElement[];
    expect(badges).toHaveLength(2);
    expect(badges[0].classList.contains('ai-chat-message__tool-badge--failed')).toBe(false);
    expect(badges[1].classList.contains('ai-chat-message__tool-badge--failed')).toBe(true);

    (
      fixture.nativeElement.querySelector(
        '[data-testid="ai-chat-confirm-btn"]',
      ) as HTMLButtonElement
    ).click();
    (
      fixture.nativeElement.querySelector('[data-testid="ai-chat-cancel-btn"]') as HTMLButtonElement
    ).click();
    expect(confirmCount).toBe(1);
    expect(cancelCount).toBe(1);
  });
});
