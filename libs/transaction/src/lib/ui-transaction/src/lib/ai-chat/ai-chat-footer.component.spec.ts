// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AiChatFooterComponent } from './ai-chat-footer.component';

describe('AiChatFooterComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiChatFooterComponent],
      providers: [provideNoopAnimations()],
    }).compileComponents();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-3
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-6
  it('AC-3 & AC-6: should emit draftTextChange, submit on Enter, ignore Shift+Enter and blank input, and support focusInput()', () => {
    const fixture = TestBed.createComponent(AiChatFooterComponent);
    fixture.detectChanges();

    const drafts: string[] = [];
    let submitCount = 0;
    fixture.componentInstance.draftTextChange.subscribe((text) => drafts.push(text));
    fixture.componentInstance.submitRequested.subscribe(() => {
      submitCount += 1;
    });

    const input = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-input"]',
    ) as HTMLTextAreaElement;
    const sendBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-send-btn"]',
    ) as HTMLButtonElement;

    expect(input.getAttribute('id')).toBe('ai-chat-composer-input');
    expect(input.getAttribute('name')).toBe('aiChatMessage');
    expect(sendBtn.disabled).toBe(true);

    // Whitespace draft should not submit
    fixture.componentRef.setInput('draftText', '   ');
    fixture.detectChanges();
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: false, cancelable: true }),
    );
    expect(submitCount).toBe(0);

    // Typing updates draft
    input.value = 'Pokaż budżet';
    input.dispatchEvent(new Event('input'));
    expect(drafts).toEqual(['Pokaż budżet']);

    fixture.componentRef.setInput('draftText', 'Pokaż budżet');
    fixture.detectChanges();
    expect(sendBtn.disabled).toBe(false);

    // Shift+Enter does not submit
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, cancelable: true }),
    );
    expect(submitCount).toBe(0);

    // Enter without Shift submits
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: false, cancelable: true }),
    );
    expect(submitCount).toBe(1);

    // Disabled blocks submit
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    expect(sendBtn.disabled).toBe(true);
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: false, cancelable: true }),
    );
    expect(submitCount).toBe(1);

    const focusSpy = vi.spyOn(input, 'focus');
    fixture.componentInstance.focusInput();
    expect(focusSpy).toHaveBeenCalledOnce();
  });
});
