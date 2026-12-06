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

export type LanguageModelCreateOptions = {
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
  availability: (options?: Record<string, unknown>) => Promise<RawLanguageModelAvailability>;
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
