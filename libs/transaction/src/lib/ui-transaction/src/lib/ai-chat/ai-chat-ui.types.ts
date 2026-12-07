// spec: docs/specs/ai/local-ai-chat-sidebar.md

export type AiChatRole = 'user' | 'assistant' | 'system';

export type AiChatToolCallBadge = {
  toolName: string;
  ok: boolean;
  readOnly: boolean;
};

export type AiChatConfirmationField = {
  label: string;
  value: string;
};

export type AiChatConfirmationStatus = 'pending' | 'confirmed' | 'cancelled';

export type AiChatConfirmationView = {
  title: string;
  fields: ReadonlyArray<AiChatConfirmationField>;
  status: AiChatConfirmationStatus;
};

export type AiChatMessageView = {
  id: string;
  role: AiChatRole;
  content: string;
  createdAt: number;
  toolCalls?: ReadonlyArray<AiChatToolCallBadge>;
  confirmation?: AiChatConfirmationView;
  isError?: boolean;
};

export type AiChatPanelMode = 'side' | 'bottom-sheet';

export type AiChatStarterPrompt = {
  id: string;
  label: string;
  prompt: string;
};
