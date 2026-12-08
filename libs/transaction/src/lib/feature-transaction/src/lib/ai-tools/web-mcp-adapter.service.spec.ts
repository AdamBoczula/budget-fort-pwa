import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { domainOk } from '@data-access-transaction';
import type { AiToolDefinition } from './ai-tool.types';
import { BudgetFortToolsService } from './budget-fort-tools.service';
import { WebMcpAdapterService } from './web-mcp-adapter.service';
import type { BrowserModelContext, WebMcpToolDescriptor } from './web-mcp.types';

describe('WebMcpAdapterService', () => {
  const originalNavigatorModelContext = Object.getOwnPropertyDescriptor(
    globalThis.navigator,
    'modelContext',
  );
  const originalDocumentModelContext = Object.getOwnPropertyDescriptor(document, 'modelContext');

  let mockTools: AiToolDefinition[];
  let toolsServiceMock: { getToolDefinitions: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    mockTools = [
      {
        name: 'list_categories',
        description: 'List categories',
        inputSchema: { type: 'object', properties: {} },
        annotations: { readOnlyHint: true },
        execute: vi.fn().mockResolvedValue(domainOk({ categories: [], count: 0 })),
      },
      {
        name: 'add_transaction',
        description: 'Add transaction',
        inputSchema: { type: 'object', properties: {} },
        annotations: { readOnlyHint: false },
        execute: vi.fn().mockResolvedValue(domainOk({ id: 'tx-1' })),
      },
    ];
    toolsServiceMock = {
      getToolDefinitions: vi.fn(() => mockTools),
    };
  });

  afterEach(() => {
    if (originalNavigatorModelContext) {
      Object.defineProperty(globalThis.navigator, 'modelContext', originalNavigatorModelContext);
    } else {
      Reflect.deleteProperty(globalThis.navigator, 'modelContext');
    }

    if (originalDocumentModelContext) {
      Object.defineProperty(document, 'modelContext', originalDocumentModelContext);
    } else {
      Reflect.deleteProperty(document, 'modelContext');
    }
  });

  function setNavigatorModelContext(ctx: BrowserModelContext | undefined): void {
    Object.defineProperty(globalThis.navigator, 'modelContext', {
      configurable: true,
      writable: true,
      value: ctx,
    });
  }

  function setDocumentModelContext(doc: Document, ctx: BrowserModelContext | undefined): void {
    Object.defineProperty(doc, 'modelContext', {
      configurable: true,
      writable: true,
      value: ctx,
    });
  }

  it('should safely return false without resolving BudgetFortToolsService when WebMCP is unsupported', async () => {
    setNavigatorModelContext(undefined);
    TestBed.configureTestingModule({
      providers: [
        WebMcpAdapterService,
        { provide: BudgetFortToolsService, useValue: toolsServiceMock },
      ],
    });

    const adapter = TestBed.inject(WebMcpAdapterService);
    expect(adapter.supported()).toBe(false);
    expect(await adapter.registerAll()).toBe(false);
    expect(adapter.isRegistered()).toBe(false);
    expect(toolsServiceMock.getToolDefinitions).not.toHaveBeenCalled();
  });

  it('should register tools on navigator.modelContext, route execution, and be idempotent', async () => {
    const registered: Array<{ tool: WebMcpToolDescriptor; signal?: AbortSignal }> = [];
    const ctx: BrowserModelContext = {
      registerTool: vi.fn((tool, options) => {
        registered.push({ tool, signal: options?.signal });
      }),
      unregisterTool: vi.fn(),
    };
    setNavigatorModelContext(ctx);

    TestBed.configureTestingModule({
      providers: [
        WebMcpAdapterService,
        { provide: BudgetFortToolsService, useValue: toolsServiceMock },
      ],
    });

    const adapter = TestBed.inject(WebMcpAdapterService);
    expect(await adapter.registerAll()).toBe(true);
    expect(await adapter.registerAll()).toBe(true); // idempotent second call
    expect(ctx.registerTool).toHaveBeenCalledTimes(2);
    expect(adapter.registeredTools()).toEqual(['list_categories', 'add_transaction']);
    expect(adapter.isRegistered()).toBe(true);

    const execResult = await registered[0].tool.execute({ includeHidden: true });
    expect(execResult).toEqual({ ok: true, data: { categories: [], count: 0 } });
    expect(mockTools[0].execute).toHaveBeenCalledWith({ includeHidden: true }, undefined);

    await adapter.unregisterAll();
    expect(registered[0].signal?.aborted).toBe(true);
    expect(ctx.unregisterTool).toHaveBeenCalledWith('list_categories');
    expect(ctx.unregisterTool).toHaveBeenCalledWith('add_transaction');
    expect(adapter.isRegistered()).toBe(false);
  });

  it('should prefer document.modelContext when both document and navigator expose modelContext', async () => {
    const docCtx: BrowserModelContext = { registerTool: vi.fn() };
    const navCtx: BrowserModelContext = { registerTool: vi.fn() };

    TestBed.configureTestingModule({
      providers: [
        WebMcpAdapterService,
        { provide: BudgetFortToolsService, useValue: toolsServiceMock },
      ],
    });

    const doc = TestBed.inject(DOCUMENT);
    setDocumentModelContext(doc, docCtx);
    setNavigatorModelContext(navCtx);

    const adapter = TestBed.inject(WebMcpAdapterService);
    expect(await adapter.registerAll()).toBe(true);
    expect(docCtx.registerTool).toHaveBeenCalledTimes(2);
    expect(navCtx.registerTool).not.toHaveBeenCalled();
  });

  it('should record lastError and clean up when registerTool throws', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const ctx: BrowserModelContext = {
      registerTool: vi.fn().mockRejectedValue(new Error('Permission denied')),
    };
    setNavigatorModelContext(ctx);

    TestBed.configureTestingModule({
      providers: [
        WebMcpAdapterService,
        { provide: BudgetFortToolsService, useValue: toolsServiceMock },
      ],
    });

    const adapter = TestBed.inject(WebMcpAdapterService);
    expect(await adapter.registerAll()).toBe(false);
    expect(adapter.lastError()).toBe('Permission denied');
    expect(adapter.isRegistered()).toBe(false);
    warnSpy.mockRestore();
  });

  it('should extract AbortSignal from Chrome 153+ execution context, direct AbortSignal, or empty context', async () => {
    const registered: Array<{ tool: WebMcpToolDescriptor }> = [];
    const ctx: BrowserModelContext = {
      registerTool: vi.fn((tool) => {
        registered.push({ tool });
      }),
    };
    setDocumentModelContext(document, ctx);

    TestBed.configureTestingModule({
      providers: [
        WebMcpAdapterService,
        { provide: BudgetFortToolsService, useValue: toolsServiceMock },
      ],
    });

    const adapter = TestBed.inject(WebMcpAdapterService);
    expect(await adapter.registerAll()).toBe(true);

    const contextController = new AbortController();
    await registered[0].tool.execute(
      { includeHidden: false },
      { signal: contextController.signal },
    );
    expect(mockTools[0].execute).toHaveBeenLastCalledWith(
      { includeHidden: false },
      contextController.signal,
    );

    const directController = new AbortController();
    await registered[0].tool.execute({ includeHidden: true }, directController.signal);
    expect(mockTools[0].execute).toHaveBeenLastCalledWith(
      { includeHidden: true },
      directController.signal,
    );

    await registered[0].tool.execute({}, {});
    expect(mockTools[0].execute).toHaveBeenLastCalledWith({}, undefined);
  });
});
