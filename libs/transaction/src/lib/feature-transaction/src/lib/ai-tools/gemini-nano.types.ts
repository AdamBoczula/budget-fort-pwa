// spec: docs/specs/ai/local-ai-chat-sidebar.md

import type { DomainResult } from '@data-access-transaction';
import type { AiToolResult } from './ai-tool.types';

export type RawLanguageModelAvailability =
  | 'available'
  | 'downloadable'
  | 'downloading'
  | 'unavailable'
  | 'readily'
  | 'after-download'
  | 'no';

export type GeminiNanoAvailability =
  'unsupported' | 'available' | 'downloadable' | 'downloading' | 'unavailable';

export type LanguageModelDownloadProgressEvent = Event & {
  loaded: number;
  total?: number;
};

export type LanguageModelCreateMonitor = {
  addEventListener: (
    type: 'downloadprogress',
    listener: (event: LanguageModelDownloadProgressEvent) => void,
  ) => void;
};

export type LanguageModelExpectedSpec = {
  type: 'text' | 'image' | 'audio';
  languages?: ReadonlyArray<string>;
};

export type LanguageModelAvailabilityOptions = {
  expectedInputs?: ReadonlyArray<LanguageModelExpectedSpec>;
  expectedOutputs?: ReadonlyArray<LanguageModelExpectedSpec>;
};

export type LanguageModelCreateOptions = {
  expectedInputs?: ReadonlyArray<LanguageModelExpectedSpec>;
  expectedOutputs?: ReadonlyArray<LanguageModelExpectedSpec>;
  initialPrompts?: ReadonlyArray<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  temperature?: number;
  topK?: number;
  signal?: AbortSignal;
  monitor?: (monitor: LanguageModelCreateMonitor) => void;
};

export type LanguageModelPromptOptions = {
  signal?: AbortSignal;
  responseConstraint?: Record<string, unknown>;
};

export type LanguageModelSession = {
  prompt: (input: string, options?: LanguageModelPromptOptions) => Promise<string>;
  destroy?: () => void;
};

export type LanguageModelApi = {
  availability: (
    options?: LanguageModelAvailabilityOptions,
  ) => Promise<RawLanguageModelAvailability>;
  create: (options?: LanguageModelCreateOptions) => Promise<LanguageModelSession>;
};

export type GeminiNanoToolCallRecord = {
  toolName: string;
  arguments: Record<string, unknown>;
  result: AiToolResult;
};

export type GeminiNanoRunResult = DomainResult<{
  answer: string;
  toolCalls: ReadonlyArray<GeminiNanoToolCallRecord>;
}>;

export type LocalAiEngineAvailability = GeminiNanoAvailability;

export type ToolConfirmationDecision =
  { approved: true } | { approved: false; reason: 'user_cancelled' | 'aborted' };

export type LocalAiChatRunOptions = {
  maxToolTurns?: number;
  signal?: AbortSignal;
  confirmToolCall?: (
    toolName: string,
    args: Record<string, unknown>,
  ) => Promise<ToolConfirmationDecision>;
};

export type LocalAiChatEngine = {
  readonly availability: () => LocalAiEngineAvailability;
  readonly isDownloading: () => boolean;
  readonly downloadProgress: () => number | null;
  readonly isBusy: () => boolean;
  checkAvailability: () => Promise<LocalAiEngineAvailability>;
  ensureSession: (signal?: AbortSignal) => Promise<DomainResult<unknown>>;
  runPrompt: (prompt: string, options?: LocalAiChatRunOptions) => Promise<GeminiNanoRunResult>;
  destroySession: () => void;
};
