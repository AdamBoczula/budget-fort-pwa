// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { BottomSheetComponent } from './bottom-sheet.component';

@Component({
  imports: [BottomSheetComponent],
  template: `
    <bf-bottom-sheet
      [opened]="opened()"
      [expanded]="expanded()"
      [ariaLabel]="ariaLabel()"
      [sheetTestId]="sheetTestId()"
      [backdropTestId]="backdropTestId()"
      (closeRequested)="closeCount = closeCount + 1"
    >
      <p data-testid="projected-content">Sheet content</p>
    </bf-bottom-sheet>
  `,
})
class TestHostComponent {
  public readonly opened = signal(false);
  public readonly expanded = signal(false);
  public readonly ariaLabel = signal('Test sheet');
  public readonly sheetTestId = signal('custom-sheet');
  public readonly backdropTestId = signal('custom-backdrop');
  public closeCount = 0;
}

describe('BottomSheetComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TestHostComponent],
      providers: [provideNoopAnimations()],
    }).compileComponents();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-3
  it('AC-3: should render dialog with projected content only when opened and toggle expanded class', () => {
    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-testid="custom-sheet"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('[data-testid="custom-backdrop"]')).toBeNull();

    fixture.componentInstance.opened.set(true);
    fixture.detectChanges();

    const sheet = fixture.nativeElement.querySelector(
      '[data-testid="custom-sheet"]',
    ) as HTMLElement | null;
    const backdrop = fixture.nativeElement.querySelector(
      '[data-testid="custom-backdrop"]',
    ) as HTMLElement | null;
    expect(sheet).not.toBeNull();
    expect(backdrop).not.toBeNull();
    expect(sheet?.getAttribute('role')).toBe('dialog');
    expect(sheet?.getAttribute('aria-modal')).toBe('true');
    expect(sheet?.getAttribute('aria-label')).toBe('Test sheet');
    expect(sheet?.classList.contains('bf-bottom-sheet--expanded')).toBe(false);
    expect(
      fixture.nativeElement.querySelector('[data-testid="projected-content"]')?.textContent,
    ).toBe('Sheet content');

    fixture.componentInstance.expanded.set(true);
    fixture.detectChanges();
    expect(sheet?.classList.contains('bf-bottom-sheet--expanded')).toBe(true);
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-3
  it('AC-3: should emit closeRequested on backdrop click and Escape only while opened', () => {
    const fixture = TestBed.createComponent(TestHostComponent);
    fixture.detectChanges();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(fixture.componentInstance.closeCount).toBe(0);

    fixture.componentInstance.opened.set(true);
    fixture.detectChanges();

    const backdrop = fixture.nativeElement.querySelector(
      '[data-testid="custom-backdrop"]',
    ) as HTMLElement;
    backdrop.click();
    expect(fixture.componentInstance.closeCount).toBe(1);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(fixture.componentInstance.closeCount).toBe(2);
  });
});
