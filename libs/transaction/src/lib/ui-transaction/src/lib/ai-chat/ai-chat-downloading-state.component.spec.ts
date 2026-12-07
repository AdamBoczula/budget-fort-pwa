// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AiChatDownloadingStateComponent } from './ai-chat-downloading-state.component';

describe('AiChatDownloadingStateComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiChatDownloadingStateComponent],
      providers: [provideNoopAnimations()],
    }).compileComponents();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-5
  it('AC-5: should render indeterminate bar when progress is null and percentage when numeric', () => {
    const fixture = TestBed.createComponent(AiChatDownloadingStateComponent);
    fixture.detectChanges();

    const progressBar = fixture.nativeElement.querySelector('mat-progress-bar') as HTMLElement;
    expect(progressBar.getAttribute('mode')).toBe('indeterminate');
    expect(
      fixture.nativeElement.querySelector('[data-testid="ai-chat-download-progress"]'),
    ).toBeNull();

    fixture.componentRef.setInput('downloadProgress', 64);
    fixture.detectChanges();

    expect(progressBar.getAttribute('mode')).toBe('determinate');
    const label = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-download-progress"]',
    ) as HTMLElement | null;
    expect(label?.textContent?.trim()).toBe('64%');
  });
});
