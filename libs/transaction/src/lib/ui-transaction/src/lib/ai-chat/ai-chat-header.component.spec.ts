// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AiChatHeaderComponent } from './ai-chat-header.component';

describe('AiChatHeaderComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiChatHeaderComponent],
      providers: [provideNoopAnimations()],
    }).compileComponents();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-3
  it('AC-3: should show handle and expand button only in bottom sheet mode and toggle state', () => {
    const fixture = TestBed.createComponent(AiChatHeaderComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="ai-chat-sheet-handle"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="ai-chat-expand-btn"]')).toBeNull();

    let expandCount = 0;
    fixture.componentInstance.expandToggled.subscribe(() => {
      expandCount += 1;
    });

    fixture.componentRef.setInput('isBottomSheet', true);
    fixture.detectChanges();

    const handle = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-sheet-handle"]',
    ) as HTMLButtonElement;
    const expandBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-expand-btn"]',
    ) as HTMLButtonElement;
    expect(handle.getAttribute('aria-expanded')).toBe('false');
    expect(expandBtn.textContent?.trim()).toBe('expand_less');

    fixture.componentRef.setInput('isExpanded', true);
    fixture.detectChanges();
    expect(handle.getAttribute('aria-expanded')).toBe('true');
    expect(expandBtn.textContent?.trim()).toBe('expand_more');

    handle.click();
    expandBtn.click();
    expect(expandCount).toBe(2);
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-9
  it('AC-9: should disable reset when canReset is false and emit reset/close events', () => {
    const fixture = TestBed.createComponent(AiChatHeaderComponent);
    fixture.detectChanges();

    let resetCount = 0;
    let closeCount = 0;
    fixture.componentInstance.resetRequested.subscribe(() => {
      resetCount += 1;
    });
    fixture.componentInstance.closeRequested.subscribe(() => {
      closeCount += 1;
    });

    const resetBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-reset-btn"]',
    ) as HTMLButtonElement;
    const closeBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-close-btn"]',
    ) as HTMLButtonElement;

    expect(resetBtn.disabled).toBe(true);
    resetBtn.click();
    expect(resetCount).toBe(0);

    fixture.componentRef.setInput('canReset', true);
    fixture.detectChanges();
    expect(resetBtn.disabled).toBe(false);
    resetBtn.click();
    closeBtn.click();

    expect(resetCount).toBe(1);
    expect(closeCount).toBe(1);
  });
});
