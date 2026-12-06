import type { AiToolAnnotations, AiToolResult, JsonSchema } from './ai-tool.types';

export type WebMcpToolDescriptor = {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  annotations?: AiToolAnnotations;
  execute: (args: Record<string, unknown>, signal?: AbortSignal) => Promise<AiToolResult>;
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
