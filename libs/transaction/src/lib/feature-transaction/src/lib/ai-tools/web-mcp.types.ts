import type { AiToolAnnotations, AiToolResult, JsonSchema } from './ai-tool.types';

export type WebMcpExecutionContext = {
  signal?: AbortSignal;
  requestUserInteraction?: (callback: () => Promise<unknown>) => Promise<unknown>;
};

export type WebMcpToolDescriptor = {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  annotations?: AiToolAnnotations;
  execute: (
    args: Record<string, unknown>,
    context?: WebMcpExecutionContext | AbortSignal,
  ) => Promise<AiToolResult>;
};

export type WebMcpRegistrationOptions = {
  signal?: AbortSignal;
};

export type BrowserModelContext = {
  registerTool: (
    tool: WebMcpToolDescriptor,
    options?: WebMcpRegistrationOptions,
  ) => Promise<void> | void;
  unregisterTool?: (name: string) => Promise<void> | void;
};
