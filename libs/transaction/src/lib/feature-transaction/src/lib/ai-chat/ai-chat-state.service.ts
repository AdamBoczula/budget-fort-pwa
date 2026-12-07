// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { computed, inject, Service, signal } from '@angular/core';
import { CurrencyService } from '@currency';
import { CategoryService, getTodayInWarsaw } from '@data-access-transaction';
import { BudgetFortToolsService } from '../ai-tools/budget-fort-tools.service';
import type {
  LocalAiEngineAvailability,
  ToolConfirmationDecision,
} from '../ai-tools/gemini-nano.types';
import { WebMcpAdapterService } from '../ai-tools/web-mcp-adapter.service';
import {
  type AiChatConfirmationField,
  type AiChatMessage,
  type AiChatStarterPrompt,
  type AiChatToolCallBadge,
  LOCAL_AI_CHAT_ENGINE,
  type PendingToolConfirmation,
} from './ai-chat.types';

const ACTIVE_ENGINE_AVAILABILITIES: ReadonlySet<LocalAiEngineAvailability> = new Set([
  'available',
  'downloadable',
  'downloading',
]);

@Service()
export class AiChatStateService {
  private readonly webMcp = inject(WebMcpAdapterService);
  private readonly engine = inject(LOCAL_AI_CHAT_ENGINE);
  private readonly toolsService = inject(BudgetFortToolsService);
  private readonly categoryService = inject(CategoryService, { optional: true });
  private readonly currencyService = inject(CurrencyService, { optional: true });

  private activeAbortController: AbortController | null = null;
  private pendingResolver: ((decision: ToolConfirmationDecision) => void) | null = null;
  private messageCounter = 0;

  private readonly _messages = signal<ReadonlyArray<AiChatMessage>>([]);
  private readonly _pendingConfirmation = signal<PendingToolConfirmation | null>(null);
  private readonly _errorMessage = signal<string | null>(null);

  public readonly availability = computed<LocalAiEngineAvailability>(() =>
    this.engine.availability(),
  );
  public readonly isDownloading = computed<boolean>(() => this.engine.isDownloading());
  public readonly downloadProgress = computed<number | null>(() => this.engine.downloadProgress());
  public readonly isBusy = computed<boolean>(() => this.engine.isBusy());

  /**
   * Feature gate: chat is exposed only when WebMCP tools are registered AND a local AI engine
   * is available or ready to be downloaded on this device.
   */
  public readonly isFeatureAvailable = computed<boolean>(
    () =>
      this.webMcp.isRegistered() && ACTIVE_ENGINE_AVAILABILITIES.has(this.engine.availability()),
  );

  public readonly messages = this._messages.asReadonly();
  public readonly pendingConfirmation = this._pendingConfirmation.asReadonly();
  public readonly errorMessage = this._errorMessage.asReadonly();

  public readonly starterPrompts: ReadonlyArray<AiChatStarterPrompt> = [
    {
      id: 'summary',
      label: $localize`:@@aiChat.starter.summaryLabel:Podsumuj ten miesiąc`,
      prompt: $localize`:@@aiChat.starter.summaryPrompt:Podsumuj moje wydatki i budżet w tym miesiącu.`,
    },
    {
      id: 'categories',
      label: $localize`:@@aiChat.starter.categoriesLabel:Jakie mam kategorie?`,
      prompt: $localize`:@@aiChat.starter.categoriesPrompt:Pokaż moje dostępne kategorie wydatków i przychodów.`,
    },
    {
      id: 'add-expense',
      label: $localize`:@@aiChat.starter.addExpenseLabel:Dodaj wydatek`,
      prompt: $localize`:@@aiChat.starter.addExpensePrompt:Dodaj wydatek 45 zł na kawę.`,
    },
  ];

  public async initializeGate(): Promise<void> {
    await Promise.all([this.webMcp.registerAll(), this.engine.checkAvailability()]);
  }

  public async downloadModel(): Promise<void> {
    if (this.isDownloading()) {
      return;
    }

    this._errorMessage.set(null);
    const result = await this.engine.ensureSession();
    if (!result.ok) {
      const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
      const fallback = isOffline
        ? $localize`:@@aiChat.error.downloadOffline:Brak połączenia z internetem. Podłącz sieć, aby jednorazowo pobrać lokalny model AI.`
        : result.error.message ||
          $localize`:@@aiChat.error.downloadFailed:Nie udało się pobrać lokalnego modelu AI.`;
      this._errorMessage.set(fallback);
    }
  }

  public async sendMessage(rawText: string): Promise<void> {
    const trimmed = rawText.trim();
    if (
      !trimmed ||
      this.isBusy() ||
      this._pendingConfirmation() !== null ||
      this.availability() !== 'available'
    ) {
      return;
    }

    this._errorMessage.set(null);
    this.appendMessage({
      id: this.nextId('user'),
      role: 'user',
      content: trimmed,
      createdAt: Date.now(),
    });

    const controller = new AbortController();
    this.activeAbortController = controller;

    try {
      const result = await this.engine.runPrompt(trimmed, {
        signal: controller.signal,
        confirmToolCall: (toolName, args) => this.requestToolConfirmation(toolName, args),
      });

      if (controller.signal.aborted) {
        return;
      }

      if (!result.ok) {
        const message = this.formatEngineError(result.error.message);
        this._errorMessage.set(message);
        this.appendMessage({
          id: this.nextId('err'),
          role: 'assistant',
          content: message,
          createdAt: Date.now(),
          isError: true,
        });
        return;
      }

      const badges: ReadonlyArray<AiChatToolCallBadge> = result.data.toolCalls.map((tc) => ({
        toolName: tc.toolName,
        ok: tc.result.ok,
        readOnly: this.toolsService.getTool(tc.toolName)?.annotations?.readOnlyHint === true,
      }));

      this.appendMessage({
        id: this.nextId('assistant'),
        role: 'assistant',
        content:
          result.data.answer.trim() ||
          $localize`:@@aiChat.emptyAnswer:Operacja została zakończona.`,
        createdAt: Date.now(),
        toolCalls: badges.length > 0 ? badges : undefined,
      });
    } finally {
      if (this.activeAbortController === controller) {
        this.activeAbortController = null;
      }
    }
  }

  public confirmPending(): void {
    const pending = this._pendingConfirmation();
    const resolver = this.pendingResolver;
    if (!pending || !resolver) {
      return;
    }

    this.pendingResolver = null;
    this._pendingConfirmation.set(null);
    this.updateConfirmationStatus(pending.id, 'confirmed');
    resolver({ approved: true });
  }

  public cancelPending(): void {
    const pending = this._pendingConfirmation();
    const resolver = this.pendingResolver;
    if (!pending || !resolver) {
      return;
    }

    this.pendingResolver = null;
    this._pendingConfirmation.set(null);
    this.updateConfirmationStatus(pending.id, 'cancelled');
    resolver({ approved: false, reason: 'user_cancelled' });
  }

  public abortCurrent(): void {
    this.activeAbortController?.abort();
    this.activeAbortController = null;

    const pending = this._pendingConfirmation();
    const resolver = this.pendingResolver;
    if (pending && resolver) {
      this.pendingResolver = null;
      this._pendingConfirmation.set(null);
      this.updateConfirmationStatus(pending.id, 'cancelled');
      resolver({ approved: false, reason: 'aborted' });
    }
  }

  public resetConversation(): void {
    this.abortCurrent();
    this.engine.destroySession();
    this._messages.set([]);
    this._errorMessage.set(null);
  }

  private requestToolConfirmation(
    toolName: string,
    args: Record<string, unknown>,
  ): Promise<ToolConfirmationDecision> {
    const confirmation = this.buildPendingConfirmation(toolName, args);
    this._pendingConfirmation.set(confirmation);
    this.appendMessage({
      id: this.nextId('confirm'),
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      confirmation,
    });

    return new Promise<ToolConfirmationDecision>((resolve) => {
      this.pendingResolver = resolve;
    });
  }

  private buildPendingConfirmation(
    toolName: string,
    args: Record<string, unknown>,
  ): PendingToolConfirmation {
    const id = this.nextId('pending');

    if (toolName === 'add_transaction') {
      const categoryId = typeof args['categoryId'] === 'string' ? args['categoryId'] : '';
      const category = categoryId ? this.categoryService?.categoryMap()[categoryId] : undefined;
      const rawType = args['type'] ?? category?.transactionType ?? 'expense';
      const typeLabel =
        rawType === 'income'
          ? $localize`:@@aiChat.confirm.typeIncome:Przychód`
          : $localize`:@@aiChat.confirm.typeExpense:Wydatek`;

      const rawAmount = typeof args['amount'] === 'number' ? Math.abs(args['amount']) : 0;
      const formattedAmount = this.currencyService
        ? this.currencyService.format(rawAmount)
        : `${rawAmount.toFixed(2)} PLN`;

      const dateValue =
        typeof args['date'] === 'string' && args['date'].trim()
          ? args['date'].trim()
          : getTodayInWarsaw();

      const fields: AiChatConfirmationField[] = [
        { label: $localize`:@@aiChat.confirm.fieldType:Typ`, value: typeLabel },
        { label: $localize`:@@aiChat.confirm.fieldAmount:Kwota`, value: formattedAmount },
        {
          label: $localize`:@@aiChat.confirm.fieldCategory:Kategoria`,
          value: category?.name ?? (categoryId || '—'),
        },
        { label: $localize`:@@aiChat.confirm.fieldDate:Data`, value: dateValue },
      ];

      if (typeof args['subcategory'] === 'string' && args['subcategory'].trim()) {
        fields.push({
          label: $localize`:@@aiChat.confirm.fieldSubcategory:Podkategoria`,
          value: args['subcategory'].trim(),
        });
      }

      if (typeof args['comment'] === 'string' && args['comment'].trim()) {
        fields.push({
          label: $localize`:@@aiChat.confirm.fieldComment:Komentarz`,
          value: args['comment'].trim(),
        });
      }

      return {
        id,
        toolName,
        title: $localize`:@@aiChat.confirm.addTransactionTitle:Potwierdź dodanie transakcji`,
        fields,
        rawArgs: args,
        status: 'pending',
      };
    }

    if (toolName === 'create_category') {
      const name = typeof args['name'] === 'string' ? args['name'].trim() : '—';
      const typeLabel =
        args['transactionType'] === 'income'
          ? $localize`:@@aiChat.confirm.typeIncome:Przychód`
          : $localize`:@@aiChat.confirm.typeExpense:Wydatek`;

      const fields: AiChatConfirmationField[] = [
        { label: $localize`:@@aiChat.confirm.fieldName:Nazwa`, value: name },
        { label: $localize`:@@aiChat.confirm.fieldType:Typ`, value: typeLabel },
      ];

      if (typeof args['colorHex'] === 'string' && args['colorHex'].trim()) {
        fields.push({
          label: $localize`:@@aiChat.confirm.fieldColor:Kolor`,
          value: args['colorHex'].trim(),
        });
      }

      if (typeof args['icon'] === 'string' && args['icon'].trim()) {
        fields.push({
          label: $localize`:@@aiChat.confirm.fieldIcon:Ikona`,
          value: args['icon'].trim(),
        });
      }

      return {
        id,
        toolName,
        title: $localize`:@@aiChat.confirm.createCategoryTitle:Potwierdź utworzenie kategorii`,
        fields,
        rawArgs: args,
        status: 'pending',
      };
    }

    const fallbackFields: AiChatConfirmationField[] = Object.entries(args).map(([key, value]) => ({
      label: key,
      value: typeof value === 'string' ? value : JSON.stringify(value),
    }));

    return {
      id,
      toolName,
      title: $localize`:@@aiChat.confirm.genericTitle:Potwierdź operację (${toolName}:toolName:)`,
      fields: fallbackFields,
      rawArgs: args,
      status: 'pending',
    };
  }

  private formatEngineError(rawMessage: string): string {
    if (/quota/i.test(rawMessage)) {
      return $localize`:@@aiChat.error.quotaExceeded:Przekroczono limit kontekstu lokalnego modelu. Kliknij „Nowa rozmowa”, aby kontynuować.`;
    }
    return (
      rawMessage || $localize`:@@aiChat.error.generic:Wystąpił błąd podczas rozmowy z modelem AI.`
    );
  }

  private appendMessage(message: AiChatMessage): void {
    this._messages.update((prev) => [...prev, message]);
  }

  private updateConfirmationStatus(
    confirmationId: string,
    status: PendingToolConfirmation['status'],
  ): void {
    this._messages.update((prev) =>
      prev.map((msg) =>
        msg.confirmation?.id === confirmationId
          ? {
              ...msg,
              confirmation: {
                ...msg.confirmation,
                status,
              },
            }
          : msg,
      ),
    );
  }

  private nextId(prefix: string): string {
    this.messageCounter += 1;
    return `${prefix}-${this.messageCounter}`;
  }
}
