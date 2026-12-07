// spec: docs/specs/ai/local-ai-chat-sidebar.md

import { inject, InjectionToken } from '@angular/core';
import type {
  AiChatConfirmationField,
  AiChatConfirmationStatus,
  AiChatConfirmationView,
  AiChatMessageView,
  AiChatPanelMode,
  AiChatRole,
  AiChatStarterPrompt,
  AiChatToolCallBadge,
} from '@ui-transaction';
import { GeminiNanoAdapterService } from '../ai-tools/gemini-nano-adapter.service';
import type { LocalAiChatEngine } from '../ai-tools/gemini-nano.types';

export type {
  AiChatConfirmationField,
  AiChatConfirmationStatus,
  AiChatConfirmationView,
  AiChatPanelMode,
  AiChatRole,
  AiChatStarterPrompt,
  AiChatToolCallBadge,
};

export type PendingToolConfirmation = AiChatConfirmationView & {
  id: string;
  toolName: string;
  rawArgs: Record<string, unknown>;
};

export type AiChatMessage = Omit<AiChatMessageView, 'confirmation'> & {
  confirmation?: PendingToolConfirmation;
};

export const LOCAL_AI_CHAT_ENGINE = new InjectionToken<LocalAiChatEngine>('LOCAL_AI_CHAT_ENGINE', {
  providedIn: 'root',
  factory: () => inject(GeminiNanoAdapterService),
});
