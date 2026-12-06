import { TestBed } from '@angular/core/testing';
import { domainOk } from '@data-access-transaction';
import type { AiToolDefinition } from './ai-tool.types';
import { BudgetFortToolsService } from './budget-fort-tools.service';
import { GeminiNanoAdapterService } from './gemini-nano-adapter.service';
import type {
  LanguageModelApi,
  LanguageModelCreateMonitor,
  LanguageModelCreateOptions,
  LanguageModelDownloadProgressEvent,
} from './gemini-nano.types';

describe('GeminiNanoAdapterService', () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'LanguageModel');

  let mockTools: AiToolDefinition[];
  let toolsServiceMock: {
    getToolDefinitions: ReturnType<typeof vi.fn>;
    executeTool: ReturnType<typeof vi.fn>;
  };

  beforeEach(() => {
    mockTools = [
      {
        name: 'list_categories',
        description: 'List categories',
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
    ];

    toolsServiceMock = {
      getToolDefinitions: vi.fn(() => mockTools),
      executeTool: vi.fn(async (name: string) => {
        if (name === 'list_categories') {
          return domainOk({
            categories: [{ id: 'food', name: 'Jedzenie' }],
            count: 1,
          });
        }
        return domainOk({ id: 'tx-1', amount: -45, categoryId: 'food' });
      }),
    };
  });

  afterEach(() => {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'LanguageModel', originalDescriptor);
    } else {
      Reflect.deleteProperty(globalThis, 'LanguageModel');
    }
  });

  function setLanguageModel(api: LanguageModelApi | undefined): void {
    Object.defineProperty(globalThis, 'LanguageModel', {
      configurable: true,
      writable: true,
      value: api,
    });
  }

  it('should handle unsupported environments without LanguageModel gracefully', async () => {
    setLanguageModel(undefined);
    TestBed.configureTestingModule({
      providers: [
        GeminiNanoAdapterService,
        { provide: BudgetFortToolsService, useValue: toolsServiceMock },
      ],
    });

    const adapter = TestBed.inject(GeminiNanoAdapterService);
    expect(adapter.supported()).toBe(false);
    expect(await adapter.checkAvailability()).toBe('unsupported');

    const res = await adapter.runPrompt('Dodaj 50 zł na jedzenie');
    expect(res).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'NOT_FOUND' }),
    });
  });

  it('should normalize both Chrome W3C and legacy availability values', async () => {
    const availabilityMock = vi
      .fn()
      .mockResolvedValueOnce('readily')
      .mockResolvedValueOnce('available')
      .mockResolvedValueOnce('after-download')
      .mockResolvedValueOnce('downloadable')
      .mockResolvedValueOnce('downloading')
      .mockResolvedValueOnce('no')
      .mockResolvedValueOnce('unavailable');

    setLanguageModel({
      availability: availabilityMock,
      create: vi.fn(),
    });

    TestBed.configureTestingModule({
      providers: [
        GeminiNanoAdapterService,
        { provide: BudgetFortToolsService, useValue: toolsServiceMock },
      ],
    });
    const adapter = TestBed.inject(GeminiNanoAdapterService);

    expect(await adapter.checkAvailability()).toBe('available');
    expect(await adapter.checkAvailability()).toBe('available');
    expect(await adapter.checkAvailability()).toBe('downloadable');
    expect(await adapter.checkAvailability()).toBe('downloadable');
    expect(await adapter.checkAvailability()).toBe('downloading');
    expect(await adapter.checkAvailability()).toBe('unavailable');
    expect(await adapter.checkAvailability()).toBe('unavailable');
  });

  it('should emit downloadprogress percentage for both ratio (0..1) and byte (loaded/total) events', async () => {
    const progressObserved: Array<number | null> = [];
    const sessionDestroy = vi.fn();

    setLanguageModel({
      availability: vi.fn().mockResolvedValue('downloadable'),
      create: vi.fn(async (options?: LanguageModelCreateOptions) => {
        const listeners: Array<(e: LanguageModelDownloadProgressEvent) => void> = [];
        const monitor: LanguageModelCreateMonitor = {
          addEventListener: (_type, listener) => listeners.push(listener),
        };
        options?.monitor?.(monitor);

        const ratioEvent = Object.assign(new Event('downloadprogress'), { loaded: 0.5 });
        listeners.forEach((fn) => fn(ratioEvent));
        progressObserved.push(adapter.downloadProgress());

        const byteEvent = Object.assign(new Event('downloadprogress'), {
          loaded: 750,
          total: 1000,
        });
        listeners.forEach((fn) => fn(byteEvent));
        progressObserved.push(adapter.downloadProgress());

        return {
          prompt: vi
            .fn()
            .mockResolvedValue(JSON.stringify({ action: 'final_answer', answer: 'OK' })),
          destroy: sessionDestroy,
        };
      }),
    });

    TestBed.configureTestingModule({
      providers: [
        GeminiNanoAdapterService,
        { provide: BudgetFortToolsService, useValue: toolsServiceMock },
      ],
    });
    const adapter = TestBed.inject(GeminiNanoAdapterService);

    const sessionRes = await adapter.ensureSession();
    expect(sessionRes.ok).toBe(true);
    expect(progressObserved).toEqual([50, 75]);
    expect(adapter.downloadProgress()).toBe(100);
    expect(adapter.isDownloading()).toBe(false);

    adapter.destroySession();
    expect(sessionDestroy).toHaveBeenCalledOnce();
  });

  it('should run multi-turn tool calling through shared BudgetFortToolsService handlers', async () => {
    const promptMock = vi
      .fn()
      .mockResolvedValueOnce(
        JSON.stringify({ action: 'call_tool', toolName: 'list_categories', arguments: {} }),
      )
      .mockResolvedValueOnce(
        JSON.stringify({
          action: 'call_tool',
          toolName: 'add_transaction',
          arguments: { amount: 45, categoryId: 'food', comment: 'Zakupy' },
        }),
      )
      .mockResolvedValueOnce(
        JSON.stringify({
          action: 'final_answer',
          answer: 'Dodano wydatek 45 zł w kategorii Jedzenie.',
        }),
      );

    setLanguageModel({
      availability: vi.fn().mockResolvedValue('available'),
      create: vi.fn().mockResolvedValue({ prompt: promptMock }),
    });

    TestBed.configureTestingModule({
      providers: [
        GeminiNanoAdapterService,
        { provide: BudgetFortToolsService, useValue: toolsServiceMock },
      ],
    });
    const adapter = TestBed.inject(GeminiNanoAdapterService);

    const result = await adapter.runPrompt('Dodaj 45 zł za zakupy w jedzeniu');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.answer).toBe('Dodano wydatek 45 zł w kategorii Jedzenie.');
      expect(result.data.toolCalls).toHaveLength(2);
      expect(result.data.toolCalls[0].toolName).toBe('list_categories');
      expect(result.data.toolCalls[1].toolName).toBe('add_transaction');
    }
    expect(toolsServiceMock.executeTool).toHaveBeenCalledTimes(2);
    expect(toolsServiceMock.executeTool).toHaveBeenNthCalledWith(
      2,
      'add_transaction',
      { amount: 45, categoryId: 'food', comment: 'Zakupy' },
      undefined,
    );
    expect(adapter.isBusy()).toBe(false);
  });

  it('should reject empty prompts and handle session creation errors cleanly', async () => {
    setLanguageModel({
      availability: vi.fn().mockResolvedValue('available'),
      create: vi.fn().mockRejectedValue(new Error('NotAllowedError: user gesture required')),
    });

    TestBed.configureTestingModule({
      providers: [
        GeminiNanoAdapterService,
        { provide: BudgetFortToolsService, useValue: toolsServiceMock },
      ],
    });
    const adapter = TestBed.inject(GeminiNanoAdapterService);

    const empty = await adapter.runPrompt('   ');
    expect(empty).toEqual({
      ok: false,
      error: expect.objectContaining({ code: 'VALIDATION_ERROR', field: 'prompt' }),
    });

    const failed = await adapter.runPrompt('Pokaż budżet');
    expect(failed).toEqual({
      ok: false,
      error: {
        code: 'PERSISTENCE_ERROR',
        message: 'NotAllowedError: user gesture required',
      },
    });
    expect(adapter.lastError()).toBe('NotAllowedError: user gesture required');
    expect(adapter.isBusy()).toBe(false);
  });
});
