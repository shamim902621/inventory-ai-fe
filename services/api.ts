import type {
  ChatResponse,
  ConversationMessageResponse,
} from "@/types/chat";
import type {
  AgentDefinition,
  AgentRun,
  ConversationSummary,
} from "@/types/enterprise";

const API_BASE =
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8000/api/v1";

export class ApiRequestError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { detail?: string };
    if (body.detail) return body.detail;
  } catch {
    // The server may return a non-JSON error body.
  }
  return `Request failed (${response.status}).`;
}

async function throwResponseError(response: Response): Promise<never> {
  throw new ApiRequestError(await errorMessage(response), response.status);
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, init);
  if (!response.ok) await throwResponseError(response);
  return (await response.json()) as T;
}

export async function sendChat(
  sessionId: string,
  message: string,
  voiceEnabled: boolean,
): Promise<ChatResponse> {
  const response = await fetch(`${API_BASE}/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      session_id: sessionId,
      message,
      voice_enabled: voiceEnabled,
    }),
  });
  if (!response.ok) await throwResponseError(response);
  return (await response.json()) as ChatResponse;
}

export async function createConversation(): Promise<{ session_id: string }> {
  const response = await fetch(`${API_BASE}/conversations`, { method: "POST" });
  if (!response.ok) await throwResponseError(response);
  return (await response.json()) as { session_id: string };
}

export async function transcribeAudio(audio: Blob): Promise<string> {
  const form = new FormData();
  const extension = audio.type.includes("mp4")
    ? "mp4"
    : audio.type.includes("ogg")
      ? "ogg"
      : "webm";
  form.append("audio", audio, `recording.${extension}`);
  const response = await fetch(`${API_BASE}/voice/transcribe`, {
    method: "POST",
    body: form,
  });
  if (!response.ok) await throwResponseError(response);
  const body = (await response.json()) as { text: string };
  return body.text;
}

export async function getConversation(
  sessionId: string,
): Promise<ConversationMessageResponse[] | null> {
  const response = await fetch(
    `${API_BASE}/conversations/${encodeURIComponent(sessionId)}`,
  );
  if (response.status === 404) return null;
  if (!response.ok) await throwResponseError(response);
  const body = (await response.json()) as {
    session_id: string;
    messages: ConversationMessageResponse[];
  };
  return body.messages;
}

export async function clearConversation(sessionId: string): Promise<void> {
  const response = await fetch(
    `${API_BASE}/conversations/${encodeURIComponent(sessionId)}`,
    { method: "DELETE" },
  );
  if (!response.ok) throw new Error(await errorMessage(response));
}

export async function listConversations(): Promise<ConversationSummary[]> {
  return requestJson<ConversationSummary[]>("/conversations");
}

export async function listAgentDefinitions(): Promise<AgentDefinition[]> {
  return requestJson<AgentDefinition[]>("/agents/definitions");
}

export async function listAgentRuns(limit = 30): Promise<AgentRun[]> {
  return requestJson<AgentRun[]>(`/agents/runs?limit=${limit}`);
}

export async function listRecords<T>(path: string): Promise<T[]> {
  return requestJson<T[]>(path);
}

export async function saveRecord<T>(
  path: string,
  recordId: string | null,
  body: Record<string, string | number>,
): Promise<T> {
  return requestJson<T>(
    recordId ? `${path}/${encodeURIComponent(recordId)}` : path,
    {
      method: recordId ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    },
  );
}

export async function deleteRecord(path: string, recordId: string): Promise<void> {
  const response = await fetch(`${API_BASE}${path}/${encodeURIComponent(recordId)}`, {
    method: "DELETE",
  });
  if (!response.ok) await throwResponseError(response);
}
