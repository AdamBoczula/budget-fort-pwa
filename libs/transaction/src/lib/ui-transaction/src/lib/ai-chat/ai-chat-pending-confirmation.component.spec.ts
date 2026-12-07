// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AiChatPendingConfirmationComponent } from './ai-chat-pending-confirmation.component';
import type { AiChatConfirmationView } from './ai-chat-ui.types';

describe('AiChatPendingConfirmationComponent', () => {
  const baseCard: AiChatConfirmationView = {
    title: 'Potwierdź dodanie transakcji',
    fields: [
      { label: 'Typ', value: 'Wydatek' },
      { label: 'Kwota', value: '45,00 zł' },
    ],
    status: 'pending',
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiChatPendingConfirmationComponent],
      providers: [provideNoopAnimations()],
    }).compileComponents();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-7
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-8
  it('AC-7 & AC-8: should emit confirm/cancel in pending state and render status pills when resolved', () => {
    const fixture = TestBed.createComponent(AiChatPendingConfirmationComponent);
    fixture.componentRef.setInput('confirmation', baseCard);
    fixture.detectChanges();

    let confirmCount = 0;
    let cancelCount = 0;
    fixture.componentInstance.confirmRequested.subscribe(() => {
      confirmCount += 1;
    });
    fixture.componentInstance.cancelRequested.subscribe(() => {
      cancelCount += 1;
    });

    const card = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-confirmation-card"]',
    ) as HTMLElement;
    expect(card.textContent).toContain('Potwierdź dodanie transakcji');
    expect(card.textContent).toContain('45,00 zł');

    const confirmBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-confirm-btn"]',
    ) as HTMLButtonElement;
    const cancelBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-cancel-btn"]',
    ) as HTMLButtonElement;
    confirmBtn.click();
    cancelBtn.click();
    expect(confirmCount).toBe(1);
    expect(cancelCount).toBe(1);

    fixture.componentRef.setInput('confirmation', { ...baseCard, status: 'confirmed' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[data-testid="ai-chat-confirm-btn"]')).toBeNull();
    expect(card.classList.contains('ai-chat-confirmation--confirmed')).toBe(true);
    expect(
      fixture.nativeElement
        .querySelector('[data-testid="ai-chat-confirmation-status"]')
        ?.textContent?.trim(),
    ).toBe('Zatwierdzono');

    fixture.componentRef.setInput('confirmation', { ...baseCard, status: 'cancelled' });
    fixture.detectChanges();
    expect(card.classList.contains('ai-chat-confirmation--cancelled')).toBe(true);
    expect(
      fixture.nativeElement
        .querySelector('[data-testid="ai-chat-confirmation-status"]')
        ?.textContent?.trim(),
    ).toBe('Anulowano');
  });
});
