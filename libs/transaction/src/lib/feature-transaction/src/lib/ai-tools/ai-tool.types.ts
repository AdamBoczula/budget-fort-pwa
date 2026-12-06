import type { DomainResult } from '@data-access-transaction';

export type JsonSchemaProperty = {
  type: 'string' | 'number' | 'boolean' | 'object' | 'array';
  description?: string;
  enum?: ReadonlyArray<string>;
  pattern?: string;
};

export type JsonSchema = {
  type: 'object';
  properties: Record<string, JsonSchemaProperty>;
  required?: ReadonlyArray<string>;
  additionalProperties?: boolean;
};

export type AiToolAnnotations = {
  readOnlyHint: boolean;
  consequentialHint?: boolean;
};

export type AiToolResult<T = unknown> = DomainResult<T>;

export type BudgetFortToolName =
  'list_categories' | 'create_category' | 'add_transaction' | 'get_budget_summary';

export type AiToolDefinition = {
  name: BudgetFortToolName;
  description: string;
  inputSchema: JsonSchema;
  annotations: AiToolAnnotations;
  execute: (args: Record<string, unknown>, signal?: AbortSignal) => Promise<AiToolResult>;
};
