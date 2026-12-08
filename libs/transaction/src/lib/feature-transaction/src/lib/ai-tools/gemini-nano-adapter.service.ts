// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { inject, Injector, Service, signal } from '@angular/core';
import { getTodayInWarsaw } from '@data-access-transaction';
import { domainErr, domainOk, toPersistenceError, type DomainResult } from 'local-db';
import type { AiToolDefinition } from './ai-tool.types';
import { BudgetFortToolsService } from './budget-fort-tools.service';
import type {
  GeminiNanoAvailability,
  GeminiNanoRunResult,
  GeminiNanoToolCallRecord,
  LanguageModelApi,
  LanguageModelAvailabilityOptions,
  LanguageModelSession,
  LocalAiChatEngine,
  LocalAiChatRunOptions,
  RawLanguageModelAvailability,
} from './gemini-nano.types';

// Chrome 158 Prompt API requires specifying a supported language code ([de, en, es, fr, ja])
// in both availability() and create() to avoid warnings and attest output safety.
const DEFAULT_LANGUAGE_MODEL_IO_OPTIONS: LanguageModelAvailabilityOptions = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
};

type ModelActionEnvelope =
  | {
      action: 'call_tool';
      toolName?: string;
      arguments?: Record<string, unknown>;
    }
  | {
      action: 'final_answer';
      answer?: string;
    };

const MODEL_ACTION_RESPONSE_SCHEMA: Record<string, unknown> = {
  type: 'object',
  properties: {
    action: {
      type: 'string',
      enum: ['call_tool', 'final_answer'],
    },
    toolName: {
      type: 'string',
    },
    arguments: {
      type: 'object',
    },
    answer: {
      type: 'string',
    },
  },
  required: ['action'],
};

@Service()
export class GeminiNanoAdapterService implements LocalAiChatEngine {
  private readonly injector = inject(Injector);
  private activeSession: LanguageModelSession | null = null;

  private readonly _supported = signal<boolean>(this.getLanguageModelApi() !== null);
  private readonly _availability = signal<GeminiNanoAvailability>('unsupported');
  private readonly _downloadProgress = signal<number | null>(null);
  private readonly _isDownloading = signal<boolean>(false);
  private readonly _isBusy = signal<boolean>(false);
  private readonly _lastError = signal<string | null>(null);

  public readonly supported = this._supported.asReadonly();
  public readonly availability = this._availability.asReadonly();
  public readonly downloadProgress = this._downloadProgress.asReadonly();
  public readonly isDownloading = this._isDownloading.asReadonly();
  public readonly isBusy = this._isBusy.asReadonly();
  public readonly lastError = this._lastError.asReadonly();

  /**
   * Checks Prompt API (`LanguageModel`) availability with safe feature detection
   * and normalizes legacy/W3C availability values.
   */
  public async checkAvailability(): Promise<GeminiNanoAvailability> {
    const api = this.getLanguageModelApi();
    this._supported.set(api !== null);
    if (!api) {
      this._availability.set('unsupported');
      return 'unsupported';
    }

    try {
      const raw = await api.availability(DEFAULT_LANGUAGE_MODEL_IO_OPTIONS);
      const normalized = this.normalizeAvailability(raw);
      this._availability.set(normalized);
      this._lastError.set(null);
      return normalized;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to check Gemini Nano availability.';
      this._lastError.set(message);
      this._availability.set('unavailable');
      return 'unavailable';
    }
  }

  /**
   * Creates (or reuses) an on-device Gemini Nano session with download progress monitoring.
   */
  public async ensureSession(signal?: AbortSignal): Promise<DomainResult<LanguageModelSession>> {
    if (signal?.aborted) {
      return domainErr('VALIDATION_ERROR', 'Session creation was aborted.');
    }

    if (this.activeSession) {
      return domainOk(this.activeSession);
    }

    const api = this.getLanguageModelApi();
    this._supported.set(api !== null);
    if (!api) {
      return domainErr('NOT_FOUND', 'Prompt API (LanguageModel) is not supported in this browser.');
    }

    const availability = await this.checkAvailability();
    if (availability === 'unsupported' || availability === 'unavailable') {
      return domainErr('NOT_FOUND', 'Gemini Nano model is unavailable on this device.');
    }

    const toolsService = this.injector.get(BudgetFortToolsService);
    const systemPrompt = this.buildSystemPrompt(toolsService.getToolDefinitions());

    try {
      const session = await api.create({
        ...DEFAULT_LANGUAGE_MODEL_IO_OPTIONS,
        initialPrompts: [{ role: 'system', content: systemPrompt }],
        signal,
        monitor: (monitor) => {
          monitor.addEventListener('downloadprogress', (event) => {
            const total = typeof event.total === 'number' && event.total > 0 ? event.total : 1;
            const ratio = event.loaded <= 1 && total === 1 ? event.loaded : event.loaded / total;
            const pct = Math.max(0, Math.min(100, Math.round(ratio * 100)));
            this._downloadProgress.set(pct);
            if (availability !== 'available' && pct < 100) {
              this._isDownloading.set(true);
            }
          });
        },
      });

      this._isDownloading.set(false);
      this._downloadProgress.set(100);
      this._availability.set('available');
      this._lastError.set(null);
      this.activeSession = session;
      return domainOk(session);
    } catch (error) {
      this._isDownloading.set(false);
      const message =
        error instanceof Error ? error.message : 'Failed to create Gemini Nano session.';
      this._lastError.set(message);
      return toPersistenceError(error, message);
    }
  }

  /**
   * Executes a user prompt against local Gemini Nano, routing any model tool calls through
   * the exact same `BudgetFortToolsService` handlers used by WebMCP.
   */
  public async runPrompt(
    userPrompt: string,
    options?: LocalAiChatRunOptions,
  ): Promise<GeminiNanoRunResult> {
    const trimmedPrompt = typeof userPrompt === 'string' ? userPrompt.trim() : '';
    if (!trimmedPrompt) {
      return domainErr('VALIDATION_ERROR', 'Prompt must not be empty.', { field: 'prompt' });
    }

    if (options?.signal?.aborted) {
      return domainErr('VALIDATION_ERROR', 'Prompt execution was aborted.');
    }

    this._isBusy.set(true);
    this._lastError.set(null);

    try {
      const sessionResult = await this.ensureSession(options?.signal);
      if (!sessionResult.ok) {
        return sessionResult;
      }

      const session = sessionResult.data;
      const toolsService = this.injector.get(BudgetFortToolsService);
      const maxToolTurns = options?.maxToolTurns ?? 3;
      const toolCalls: GeminiNanoToolCallRecord[] = [];
      let nextMessage = trimmedPrompt;

      for (let turn = 0; turn <= maxToolTurns; turn++) {
        if (options?.signal?.aborted) {
          return domainErr('VALIDATION_ERROR', 'Prompt execution was aborted.');
        }

        const rawResponse = await session.prompt(nextMessage, {
          signal: options?.signal,
          responseConstraint: MODEL_ACTION_RESPONSE_SCHEMA,
        });

        const parsed = this.parseModelAction(rawResponse);
        if (!parsed) {
          return domainOk({
            answer: rawResponse.trim(),
            toolCalls,
          });
        }

        if (parsed.action === 'final_answer') {
          return domainOk({
            answer: typeof parsed.answer === 'string' ? parsed.answer : '',
            toolCalls,
          });
        }

        if (turn === maxToolTurns) {
          return domainErr('VALIDATION_ERROR', 'Maximum tool call turns exceeded.');
        }

        const toolName = typeof parsed.toolName === 'string' ? parsed.toolName : '';
        const args =
          parsed.arguments &&
          typeof parsed.arguments === 'object' &&
          !Array.isArray(parsed.arguments)
            ? parsed.arguments
            : {};

        const toolDef = toolsService.getTool(toolName);
        const isReadOnly = toolDef?.annotations?.readOnlyHint === true;

        if (toolDef && !isReadOnly && options?.confirmToolCall) {
          const decision = await options.confirmToolCall(toolName, args);
          if (options.signal?.aborted || (!decision.approved && decision.reason === 'aborted')) {
            return domainErr('VALIDATION_ERROR', 'Prompt execution was aborted.');
          }
          if (!decision.approved) {
            nextMessage = `Tool "${toolName}" was cancelled by the user and was NOT executed. Acknowledge the cancellation concisely in the user's language and return final_answer without retrying this tool.`;
            continue;
          }
        }

        const toolResult = await toolsService.executeTool(toolName, args, options?.signal);
        toolCalls.push({
          toolName,
          arguments: args,
          result: toolResult,
        });

        nextMessage = `Tool "${toolName}" returned JSON:\n${JSON.stringify(toolResult)}\nProceed with the next tool call or provide final_answer.`;
      }

      return domainErr('VALIDATION_ERROR', 'Maximum tool call turns exceeded.');
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Failed to execute Gemini Nano prompt.';
      this._lastError.set(message);
      return toPersistenceError(error, message);
    } finally {
      this._isBusy.set(false);
    }
  }

  public destroySession(): void {
    this.activeSession?.destroy?.();
    this.activeSession = null;
  }

  private getLanguageModelApi(): LanguageModelApi | null {
    const api = (globalThis as { LanguageModel?: Partial<LanguageModelApi> }).LanguageModel;
    if (api && typeof api.availability === 'function' && typeof api.create === 'function') {
      return api as LanguageModelApi;
    }
    return null;
  }

  private normalizeAvailability(raw: RawLanguageModelAvailability): GeminiNanoAvailability {
    switch (raw) {
      case 'available':
      case 'readily':
        return 'available';
      case 'downloadable':
      case 'after-download':
        return 'downloadable';
      case 'downloading':
        return 'downloading';
      case 'unavailable':
      case 'no':
      default:
        return 'unavailable';
    }
  }

  private buildSystemPrompt(tools: ReadonlyArray<AiToolDefinition>): string {
    const serializedTools = tools.map((tool) => ({
      name: tool.name,
      description: tool.description,
      parameters: tool.inputSchema,
    }));

    return [
      'You are the local Budget Fort assistant running on-device.',
      `Today's date (Europe/Warsaw): ${getTodayInWarsaw()}.`,
      "Always reply concisely in the same language as the user's message (Polish or English).",
      'Respond with JSON matching { "action": "call_tool" | "final_answer", "toolName"?: string, "arguments"?: object, "answer"?: string }.',
      'Always call list_categories before add_transaction if you do not already know the exact categoryId.',
      'Never retry a tool call if the user explicitly cancelled it.',
      `Available tools:\n${JSON.stringify(serializedTools)}`,
    ].join('\n\n');
  }

  private parseModelAction(rawResponse: string): ModelActionEnvelope | null {
    try {
      const parsed: unknown = JSON.parse(rawResponse);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return null;
      }

      const candidate = parsed as Partial<ModelActionEnvelope>;
      if (candidate.action === 'call_tool' || candidate.action === 'final_answer') {
        return candidate as ModelActionEnvelope;
      }

      return null;
    } catch {
      return null;
    }
  }
}
