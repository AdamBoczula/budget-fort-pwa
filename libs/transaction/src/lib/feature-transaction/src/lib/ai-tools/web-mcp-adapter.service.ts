import { computed, DOCUMENT, inject, Injector, Service, signal } from '@angular/core';
import { BudgetFortToolsService } from './budget-fort-tools.service';
import type { BrowserModelContext, WebMcpExecutionContext } from './web-mcp.types';

@Service()
export class WebMcpAdapterService {
  private readonly doc = inject(DOCUMENT, { optional: true });
  private readonly injector = inject(Injector);

  private registrationAbortController: AbortController | null = null;

  private readonly _supported = signal<boolean>(this.getModelContext() !== null);
  private readonly _registeredTools = signal<ReadonlyArray<string>>([]);
  private readonly _lastError = signal<string | null>(null);

  public readonly supported = this._supported.asReadonly();
  public readonly registeredTools = this._registeredTools.asReadonly();
  public readonly isRegistered = computed<boolean>(() => this._registeredTools().length > 0);
  public readonly lastError = this._lastError.asReadonly();

  /**
   * Registers all Budget Fort AI tools with the browser's WebMCP modelContext API
   * (`document.modelContext` in Chrome 153+ or `navigator.modelContext` in earlier builds).
   * Safe progressive enhancement: returns `false` without side effects when unsupported.
   */
  public async registerAll(): Promise<boolean> {
    if (this._registeredTools().length > 0) {
      return true;
    }

    const modelContext = this.getModelContext();
    this._supported.set(modelContext !== null);
    if (!modelContext) {
      return false;
    }

    const controller = new AbortController();
    this.registrationAbortController = controller;
    const registered: string[] = [];

    try {
      const toolsService = this.injector.get(BudgetFortToolsService);
      for (const tool of toolsService.getToolDefinitions()) {
        await modelContext.registerTool(
          {
            name: tool.name,
            description: tool.description,
            inputSchema: tool.inputSchema,
            annotations: tool.annotations,
            execute: (rawArgs, execContext) => {
              const safeArgs =
                rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs) ? rawArgs : {};
              const execSignal = this.extractAbortSignal(execContext);
              return tool.execute(safeArgs, execSignal);
            },
          },
          { signal: controller.signal },
        );
        registered.push(tool.name);
      }

      this._registeredTools.set(registered);
      this._lastError.set(null);
      return true;
    } catch (error) {
      controller.abort();
      this.registrationAbortController = null;
      this._registeredTools.set([]);
      const message = error instanceof Error ? error.message : 'Failed to register WebMCP tools.';
      this._lastError.set(message);
      console.warn('[WebMCP] Tool registration failed:', error);
      return false;
    }
  }

  /**
   * Unregisters all previously registered WebMCP tools using AbortSignal and optional `unregisterTool`.
   */
  public async unregisterAll(): Promise<void> {
    const names = this._registeredTools();
    this.registrationAbortController?.abort();
    this.registrationAbortController = null;

    const modelContext = this.getModelContext();
    if (modelContext?.unregisterTool) {
      for (const name of names) {
        try {
          await modelContext.unregisterTool(name);
        } catch {
          // Ignore cleanup failures if browser already tore down tool context.
        }
      }
    }

    this._registeredTools.set([]);
  }

  private getModelContext(): BrowserModelContext | null {
    const docCtx = (this.doc as (Document & { modelContext?: BrowserModelContext }) | null)
      ?.modelContext;
    if (docCtx && typeof docCtx.registerTool === 'function') {
      return docCtx;
    }

    const navCtx =
      typeof globalThis !== 'undefined'
        ? (globalThis.navigator as (Navigator & { modelContext?: BrowserModelContext }) | undefined)
            ?.modelContext
        : undefined;

    if (navCtx && typeof navCtx.registerTool === 'function') {
      return navCtx;
    }

    return null;
  }

  private extractAbortSignal(
    execContext?: WebMcpExecutionContext | AbortSignal,
  ): AbortSignal | undefined {
    if (!execContext || typeof execContext !== 'object') {
      return undefined;
    }

    if (execContext instanceof AbortSignal) {
      return execContext;
    }

    if ('signal' in execContext && execContext.signal instanceof AbortSignal) {
      return execContext.signal;
    }

    return undefined;
  }
}
