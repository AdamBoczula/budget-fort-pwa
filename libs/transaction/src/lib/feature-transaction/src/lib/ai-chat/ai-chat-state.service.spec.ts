// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { signal, type WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { CurrencyService } from '@currency';
import { CategoryService, domainErr, domainOk, type Category } from '@data-access-transaction';
import type { AiToolDefinition } from '../ai-tools/ai-tool.types';
import { BudgetFortToolsService } from '../ai-tools/budget-fort-tools.service';
import type {
  GeminiNanoRunResult,
  LocalAiChatEngine,
  LocalAiChatRunOptions,
  LocalAiEngineAvailability,
} from '../ai-tools/gemini-nano.types';
import { WebMcpAdapterService } from '../ai-tools/web-mcp-adapter.service';
import { AiChatStateService } from './ai-chat-state.service';
import { LOCAL_AI_CHAT_ENGINE } from './ai-chat.types';

describe('AiChatStateService', () => {
  let webMcpRegistered: WritableSignal<boolean>;
  let engineAvailability: WritableSignal<LocalAiEngineAvailability>;
  let engineDownloading: WritableSignal<boolean>;
  let engineProgress: WritableSignal<number | null>;
  let engineBusy: WritableSignal<boolean>;

  let engineMock: LocalAiChatEngine & {
    checkAvailability: ReturnType<typeof vi.fn>;
    ensureSession: ReturnType<typeof vi.fn>;
    runPrompt: ReturnType<typeof vi.fn>;
    destroySession: ReturnType<typeof vi.fn>;
  };

  let webMcpMock: {
    isRegistered: () => boolean;
    registerAll: ReturnType<typeof vi.fn>;
  };

  let toolsServiceMock: {
    getTool: ReturnType<typeof vi.fn>;
  };

  const mockTools: ReadonlyArray<AiToolDefinition> = [
    {
      name: 'list_categories',
      description: 'List categories',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true },
      execute: vi.fn(),
    },
    {
      name: 'get_budget_summary',
      description: 'Budget summary',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: true },
      execute: vi.fn(),
    },
    {
      name: 'add_transaction',
      description: 'Add transaction',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: false },
      execute: vi.fn(),
    },
    {
      name: 'create_category',
      description: 'Create category',
      inputSchema: { type: 'object', properties: {} },
      annotations: { readOnlyHint: false },
      execute: vi.fn(),
    },
  ];

  const categoriesSignal = signal<Category[]>([
    {
      id: 'cat-coffee',
      name: 'Kawa i przekąski',
      icon: 'local_cafe',
      colorHex: '#6d4c41',
      transactionType: 'expense',
      isHidden: false,
      sortOrder: 1,
      createdAt: '2026-12-06T00:00:00.000Z',
      updatedAt: '2026-12-06T00:00:00.000Z',
      isDeleted: false,
    },
  ]);

  beforeEach(() => {
    webMcpRegistered = signal(true);
    engineAvailability = signal<LocalAiEngineAvailability>('available');
    engineDownloading = signal(false);
    engineProgress = signal<number | null>(null);
    engineBusy = signal(false);

    engineMock = {
      availability: () => engineAvailability(),
      isDownloading: () => engineDownloading(),
      downloadProgress: () => engineProgress(),
      isBusy: () => engineBusy(),
      checkAvailability: vi.fn(async () => engineAvailability()),
      ensureSession: vi.fn(async () => domainOk({})),
      runPrompt: vi.fn(async () => domainOk({ answer: 'OK', toolCalls: [] })),
      destroySession: vi.fn<() => void>(),
    };

    webMcpMock = {
      isRegistered: () => webMcpRegistered(),
      registerAll: vi.fn(async () => webMcpRegistered()),
    };

    toolsServiceMock = {
      getTool: vi.fn((name: string) => mockTools.find((t) => t.name === name)),
    };

    TestBed.configureTestingModule({
      providers: [
        AiChatStateService,
        { provide: WebMcpAdapterService, useValue: webMcpMock },
        { provide: LOCAL_AI_CHAT_ENGINE, useValue: engineMock },
        { provide: BudgetFortToolsService, useValue: toolsServiceMock },
        {
          provide: CategoryService,
          useValue: {
            categoryMap: () => ({ 'cat-coffee': categoriesSignal()[0] }),
          },
        },
        {
          provide: CurrencyService,
          useValue: {
            format: (amount: number) => `${amount.toFixed(2).replace('.', ',')} zł`,
          },
        },
      ],
    });
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-1
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-2
  it('AC-1 & AC-2: should enforce combined WebMCP + local AI availability feature gate', async () => {
    const service = TestBed.inject(AiChatStateService);
    await service.initializeGate();

    expect(webMcpMock.registerAll).toHaveBeenCalledOnce();
    expect(engineMock.checkAvailability).toHaveBeenCalledOnce();
    expect(service.isFeatureAvailable()).toBe(true);

    engineAvailability.set('downloadable');
    expect(service.isFeatureAvailable()).toBe(true);

    engineAvailability.set('downloading');
    expect(service.isFeatureAvailable()).toBe(true);

    engineAvailability.set('unavailable');
    expect(service.isFeatureAvailable()).toBe(false);

    engineAvailability.set('unsupported');
    expect(service.isFeatureAvailable()).toBe(false);

    engineAvailability.set('available');
    webMcpRegistered.set(false);
    expect(service.isFeatureAvailable()).toBe(false);
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-5
  it('AC-5: should trigger model download and surface offline error when download fails offline', async () => {
    const service = TestBed.inject(AiChatStateService);
    engineAvailability.set('downloadable');

    await service.downloadModel();
    expect(engineMock.ensureSession).toHaveBeenCalledOnce();
    expect(service.errorMessage()).toBeNull();

    const onLineSpy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    engineMock.ensureSession.mockResolvedValueOnce(domainErr('PERSISTENCE_ERROR', 'Network error'));

    await service.downloadModel();
    expect(service.errorMessage()).toContain('Brak połączenia z internetem');
    onLineSpy.mockRestore();
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-6
  it('AC-6: should send prompt, record read-only tool badges, and render assistant answer', async () => {
    const service = TestBed.inject(AiChatStateService);
    engineMock.runPrompt.mockResolvedValueOnce(
      domainOk({
        answer: 'W tym miesiącu wydano 320,00 zł.',
        toolCalls: [
          {
            toolName: 'get_budget_summary',
            arguments: {},
            result: domainOk({ totalExpenses: 320 }),
          },
        ],
      }),
    );

    await service.sendMessage('Podsumuj ten miesiąc');

    const msgs = service.messages();
    expect(msgs).toHaveLength(2);
    expect(msgs[0]).toMatchObject({ role: 'user', content: 'Podsumuj ten miesiąc' });
    expect(msgs[1]).toMatchObject({
      role: 'assistant',
      content: 'W tym miesiącu wydano 320,00 zł.',
      toolCalls: [{ toolName: 'get_budget_summary', ok: true, readOnly: true }],
    });
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-7
  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-8
  it('AC-7 & AC-8: should pause on mutating tool confirmation and resolve on confirm or cancel', async () => {
    const service = TestBed.inject(AiChatStateService);

    let capturedDecision: unknown;
    engineMock.runPrompt.mockImplementationOnce(
      async (_prompt: string, options?: LocalAiChatRunOptions): Promise<GeminiNanoRunResult> => {
        capturedDecision = await options?.confirmToolCall?.('add_transaction', {
          amount: 18.5,
          categoryId: 'cat-coffee',
          comment: 'Espresso',
          date: '2026-12-06',
        });
        return domainOk({
          answer: 'Dodano wydatek 18,50 zł.',
          toolCalls: [
            {
              toolName: 'add_transaction',
              arguments: { amount: 18.5, categoryId: 'cat-coffee' },
              result: domainOk({ id: 'tx-1' }),
            },
          ],
        });
      },
    );

    const runPromise = service.sendMessage('Dodaj 18,50 zł na kawę');
    await Promise.resolve();

    const pending = service.pendingConfirmation();
    expect(pending).not.toBeNull();
    expect(pending?.status).toBe('pending');
    expect(pending?.fields).toEqual(
      expect.arrayContaining([
        { label: 'Typ', value: 'Wydatek' },
        { label: 'Kwota', value: '18,50 zł' },
        { label: 'Kategoria', value: 'Kawa i przekąski' },
        { label: 'Data', value: '2026-12-06' },
        { label: 'Komentarz', value: 'Espresso' },
      ]),
    );

    service.confirmPending();
    await runPromise;

    expect(capturedDecision).toEqual({ approved: true });
    expect(service.pendingConfirmation()).toBeNull();
    const confirmMsg = service.messages().find((m) => m.confirmation);
    expect(confirmMsg?.confirmation?.status).toBe('confirmed');

    // Now test cancellation path
    let cancelDecision: unknown;
    engineMock.runPrompt.mockImplementationOnce(
      async (_prompt: string, options?: LocalAiChatRunOptions): Promise<GeminiNanoRunResult> => {
        cancelDecision = await options?.confirmToolCall?.('create_category', {
          name: 'Subskrypcje',
          transactionType: 'expense',
        });
        return domainOk({ answer: 'Anulowano tworzenie kategorii.', toolCalls: [] });
      },
    );

    const cancelRun = service.sendMessage('Utwórz kategorię Subskrypcje');
    await Promise.resolve();

    expect(service.pendingConfirmation()?.toolName).toBe('create_category');
    service.cancelPending();
    await cancelRun;

    expect(cancelDecision).toEqual({ approved: false, reason: 'user_cancelled' });
    const cancelledCard = service
      .messages()
      .filter((m) => m.confirmation)
      .pop()?.confirmation;
    expect(cancelledCard?.status).toBe('cancelled');
  });

  // covers: docs/specs/ai/local-ai-chat-sidebar.md#AC-9
  it('AC-9: should abort pending run, reset session without storage persistence, and handle quota errors', async () => {
    const localSetSpy = vi.spyOn(Storage.prototype, 'setItem');
    const service = TestBed.inject(AiChatStateService);

    let abortDecision: unknown;
    let capturedSignal: AbortSignal | undefined;
    engineMock.runPrompt.mockImplementationOnce(
      async (_prompt: string, options?: LocalAiChatRunOptions): Promise<GeminiNanoRunResult> => {
        capturedSignal = options?.signal;
        abortDecision = await options?.confirmToolCall?.('add_transaction', {
          amount: 10,
          categoryId: 'cat-coffee',
        });
        return domainErr('VALIDATION_ERROR', 'Prompt execution was aborted.');
      },
    );

    const runPromise = service.sendMessage('Dodaj 10 zł');
    await Promise.resolve();

    service.abortCurrent();
    await runPromise;

    expect(capturedSignal?.aborted).toBe(true);
    expect(abortDecision).toEqual({ approved: false, reason: 'aborted' });
    expect(service.pendingConfirmation()).toBeNull();

    // Quota error surfaces helpful suggestion
    engineMock.runPrompt.mockResolvedValueOnce(
      domainErr('PERSISTENCE_ERROR', 'QuotaExceededError: context full'),
    );
    await service.sendMessage('Test quota');
    expect(service.errorMessage()).toContain('Nowa rozmowa');

    // Reset destroys session and clears in-memory messages without touching storage
    service.resetConversation();
    expect(engineMock.destroySession).toHaveBeenCalledOnce();
    expect(service.messages()).toEqual([]);
    expect(service.errorMessage()).toBeNull();
    expect(localSetSpy).not.toHaveBeenCalled();

    localSetSpy.mockRestore();
  });
});
