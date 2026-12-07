// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import type { LocalAiEngineAvailability } from '../ai-tools/gemini-nano.types';
import { AiChatSidebarComponent } from './ai-chat-sidebar.component';
import { AiChatStateService } from './ai-chat-state.service';
import type { AiChatMessage, PendingToolConfirmation } from './ai-chat.types';

describe('AiChatSidebarComponent', () => {
  let availabilitySig: WritableSignal<LocalAiEngineAvailability>;
  let isDownloadingSig: WritableSignal<boolean>;
  let downloadProgressSig: WritableSignal<number | null>;
  let isBusySig: WritableSignal<boolean>;
  let messagesSig: WritableSignal<ReadonlyArray<AiChatMessage>>;
  let pendingConfirmationSig: WritableSignal<PendingToolConfirmation | null>;
  let errorMessageSig: WritableSignal<string | null>;

  let stateMock: {
    availability: WritableSignal<LocalAiEngineAvailability>;
    isDownloading: WritableSignal<boolean>;
    downloadProgress: WritableSignal<number | null>;
    isBusy: WritableSignal<boolean>;
    messages: WritableSignal<ReadonlyArray<AiChatMessage>>;
    pendingConfirmation: WritableSignal<PendingToolConfirmation | null>;
    errorMessage: WritableSignal<string | null>;
    starterPrompts: ReadonlyArray<{ id: string; label: string; prompt: string }>;
    downloadModel: ReturnType<typeof vi.fn>;
    sendMessage: ReturnType<typeof vi.fn>;
    confirmPending: ReturnType<typeof vi.fn>;
    cancelPending: ReturnType<typeof vi.fn>;
    abortCurrent: ReturnType<typeof vi.fn>;
    resetConversation: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    availabilitySig = signal<LocalAiEngineAvailability>('available');
    isDownloadingSig = signal(false);
    downloadProgressSig = signal<number | null>(null);
    isBusySig = signal(false);
    messagesSig = signal<ReadonlyArray<AiChatMessage>>([]);
    pendingConfirmationSig = signal<PendingToolConfirmation | null>(null);
    errorMessageSig = signal<string | null>(null);

    stateMock = {
      availability: availabilitySig,
      isDownloading: isDownloadingSig,
      downloadProgress: downloadProgressSig,
      isBusy: isBusySig,
      messages: messagesSig,
      pendingConfirmation: pendingConfirmationSig,
      errorMessage: errorMessageSig,
      starterPrompts: [
        { id: 'summary', label: 'Podsumuj ten miesiąc', prompt: 'Podsumuj wydatki' },
        { id: 'categories', label: 'Jakie mam kategorie?', prompt: 'Pokaż kategorie' },
      ],
      downloadModel: vi.fn(async () => undefined),
      sendMessage: vi.fn(async () => undefined),
      confirmPending: vi.fn(),
      cancelPending: vi.fn(),
      abortCurrent: vi.fn(),
      resetConversation: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [AiChatSidebarComponent],
      providers: [provideNoopAnimations(), { provide: AiChatStateService, useValue: stateMock }],
    }).compileComponents();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-5
  it('AC-5: should render downloadable CTA and downloading progress bar states', () => {
    availabilitySig.set('downloadable');
    const fixture = TestBed.createComponent(AiChatSidebarComponent);
    fixture.detectChanges();

    const downloadBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-download-btn"]',
    ) as HTMLButtonElement | null;
    expect(downloadBtn).not.toBeNull();
    downloadBtn?.click();
    expect(stateMock.downloadModel).toHaveBeenCalledOnce();

    isDownloadingSig.set(true);
    downloadProgressSig.set(64);
    fixture.detectChanges();

    const progressEl = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-download-progress"]',
    ) as HTMLElement | null;
    expect(progressEl?.textContent?.trim()).toBe('64%');
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-6
  it('AC-6: should send starter prompt and submit on Enter while keeping Shift+Enter as newline', () => {
    const fixture = TestBed.createComponent(AiChatSidebarComponent);
    fixture.detectChanges();

    const starterBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-starter-summary"]',
    ) as HTMLButtonElement;
    starterBtn.click();
    expect(stateMock.sendMessage).toHaveBeenCalledWith('Podsumuj wydatki');

    const input = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-input"]',
    ) as HTMLTextAreaElement;
    input.value = 'Pokaż budżet';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    // Shift+Enter should NOT submit
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: true, cancelable: true }),
    );
    expect(stateMock.sendMessage).toHaveBeenCalledTimes(1);

    // Enter without Shift submits
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', shiftKey: false, cancelable: true }),
    );
    fixture.detectChanges();
    expect(stateMock.sendMessage).toHaveBeenCalledWith('Pokaż budżet');
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-7
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-8
  it('AC-7 & AC-8: should render confirmation card and delegate Confirm/Cancel actions', () => {
    const confirmation: PendingToolConfirmation = {
      id: 'pending-1',
      toolName: 'add_transaction',
      title: 'Potwierdź dodanie transakcji',
      fields: [
        { label: 'Typ', value: 'Wydatek' },
        { label: 'Kwota', value: '45,00 zł' },
        { label: 'Kategoria', value: 'Kawa' },
      ],
      rawArgs: { amount: 45, categoryId: 'cat-1' },
      status: 'pending',
    };
    pendingConfirmationSig.set(confirmation);
    messagesSig.set([
      {
        id: 'confirm-1',
        role: 'assistant',
        content: '',
        createdAt: 1,
        confirmation,
      },
    ]);

    const fixture = TestBed.createComponent(AiChatSidebarComponent);
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-confirmation-card"]',
    ) as HTMLElement;
    expect(card.textContent).toContain('Potwierdź dodanie transakcji');
    expect(card.textContent).toContain('45,00 zł');
    expect(card.textContent).toContain('Kawa');

    const confirmBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-confirm-btn"]',
    ) as HTMLButtonElement;
    confirmBtn.click();
    expect(stateMock.confirmPending).toHaveBeenCalledOnce();

    const cancelBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-cancel-btn"]',
    ) as HTMLButtonElement;
    cancelBtn.click();
    expect(stateMock.cancelPending).toHaveBeenCalledOnce();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-9
  it('AC-9: should trigger abort while busy and reset conversation on button click', () => {
    isBusySig.set(true);
    messagesSig.set([{ id: 'u-1', role: 'user', content: 'Hej', createdAt: 1 }]);

    const fixture = TestBed.createComponent(AiChatSidebarComponent);
    fixture.detectChanges();

    const abortBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-abort-btn"]',
    ) as HTMLButtonElement;
    abortBtn.click();
    expect(stateMock.abortCurrent).toHaveBeenCalledOnce();

    const resetBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-reset-btn"]',
    ) as HTMLButtonElement;
    resetBtn.click();
    expect(stateMock.resetConversation).toHaveBeenCalledOnce();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-3
  it('AC-3: should render bottom-sheet expand handle/button and form field id/name', () => {
    const fixture = TestBed.createComponent(AiChatSidebarComponent);
    fixture.componentRef.setInput('isBottomSheet', true);
    fixture.detectChanges();

    let expandedEvents = 0;
    fixture.componentInstance.expandToggled.subscribe(() => {
      expandedEvents += 1;
    });

    const handle = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-sheet-handle"]',
    ) as HTMLButtonElement | null;
    const expandBtn = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-expand-btn"]',
    ) as HTMLButtonElement | null;
    expect(handle).not.toBeNull();
    expect(expandBtn).not.toBeNull();

    handle?.click();
    expandBtn?.click();
    expect(expandedEvents).toBe(2);

    const textarea = fixture.nativeElement.querySelector(
      '[data-testid="ai-chat-input"]',
    ) as HTMLTextAreaElement;
    expect(textarea.getAttribute('id')).toBe('ai-chat-composer-input');
    expect(textarea.getAttribute('name')).toBe('aiChatMessage');
  });
});
