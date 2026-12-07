// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AiChatDownloadableStateComponent } from './ai-chat-downloadable-state.component';

describe('AiChatDownloadableStateComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AiChatDownloadableStateComponent],
      providers: [provideNoopAnimations()],
    }).compileComponents();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-5
  it('AC-5: should render CTA button, optional error banner, emit downloadRequested and focus button', () => {
    const fixture = TestBed.createComponent(AiChatDownloadableStateComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="ai-chat-error-banner"]')).toBeNull();

    let requested = 0;
    fixture.componentInstance.downloadRequested.subscribe(() => {
      requested += 1;
    });

    const downloadBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-download-btn"]',
    ) as HTMLButtonElement;
    downloadBtn.click();
    expect(requested).toBe(1);

    fixture.componentRef.setInput('errorMessage', 'Brak połączenia z siecią');
    fixture.detectChanges();

    const banner = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-error-banner"]',
    ) as HTMLElement | null;
    expect(banner?.textContent?.trim()).toBe('Brak połączenia z siecią');
    expect(banner?.getAttribute('role')).toBe('alert');

    const focusSpy = vi.spyOn(downloadBtn, 'focus');
    fixture.componentInstance.focusDownloadButton();
    expect(focusSpy).toHaveBeenCalledOnce();
  });
});
