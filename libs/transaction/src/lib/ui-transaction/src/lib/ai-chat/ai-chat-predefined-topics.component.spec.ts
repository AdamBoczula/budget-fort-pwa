// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { TestBed } from '@angular/core/testing';
import { AiChatPredefinedTopicsComponent } from './ai-chat-predefined-topics.component';

describe('AiChatPredefinedTopicsComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiChatPredefinedTopicsComponent],
    }).compileComponents();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-6
  it('AC-6: should render topic chips, emit prompt on click, and respect disabled state', () => {
    const fixture = TestBed.createComponent(AiChatPredefinedTopicsComponent);
    fixture.componentRef.setInput('topics', [
      { id: 'summary', label: 'Podsumuj ten miesiąc', prompt: 'Podsumuj wydatki' },
      { id: 'categories', label: 'Jakie mam kategorie?', prompt: 'Pokaż kategorie' },
    ]);
    fixture.detectChanges();

    const selected: string[] = [];
    fixture.componentInstance.topicSelected.subscribe((prompt) => {
      selected.push(prompt);
    });

    const summaryBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-starter-summary"]',
    ) as HTMLButtonElement;
    expect(summaryBtn.textContent?.trim()).toBe('Podsumuj ten miesiąc');
    summaryBtn.click();
    expect(selected).toEqual(['Podsumuj wydatki']);

    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    expect(summaryBtn.disabled).toBe(true);
    summaryBtn.click();
    expect(selected).toEqual(['Podsumuj wydatki']);
  });
});
