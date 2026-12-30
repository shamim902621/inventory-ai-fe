export type MessageRole = "user" | "assistant";

export type ChatMessage = {
  id: string;
  role: MessageRole;
  content: string;
  createdAt: string;
};

export type ConversationMessageResponse = {
  role: MessageRole;
  content: string;
  created_at: string;
};

export type ChatResponse = {
  session_id: string;
  reply: string;
  demo_data: true;
  voice_enabled: boolean;
};
