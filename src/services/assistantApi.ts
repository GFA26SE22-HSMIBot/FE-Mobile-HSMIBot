import { authApi } from './authApi';
import { RuntimeApiError } from './runtimeClient';
export {
  HISTORY_PAGE_INCREMENT,
  INITIAL_HISTORY_LIMIT,
  sliceConversationHistory,
  type ConversationSummary,
  type HistoryPaginationState,
} from './assistantPagination';
import type { ConversationSummary } from './assistantPagination';

export interface ConversationMessage {
  id: number;
  sender: 'USER' | 'BOT' | string;
  text: string;
  inputType?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
}

export interface ConversationDetail {
  id: number;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ConversationMessage[];
}

export interface ConversationBootstrap {
  conversations: ConversationSummary[];
  activeConversation: ConversationDetail | null;
}

export interface VoiceCommandOption {
  id: string;
  label: string;
  type: string;
  parentZoneId?: string | null;
  parentZoneLabel?: string | null;
}

export interface VoiceCommandResult {
  status: 'ACCEPTED' | 'NEEDS_CLARIFICATION' | 'NEEDS_CONFIRMATION' | 'REJECTED' | string;
  intent?: string | null;
  resolvedTarget?: { id: string; name: string; type: string } | null;
  message: string;
  options: VoiceCommandOption[];
  executionState?: string | null;
  missionId?: number | null;
  missionStatus?: string | null;
  speechText?: string | null;
}

function unwrap<T>(json: any): T {
  return (json && typeof json === 'object' && 'data' in json ? json.data : json) as T;
}

async function parseOrThrow<T>(res: Response, fallback: string): Promise<T> {
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const code = json?.code as string | undefined;
    let message = json?.message as string | undefined;
    if (res.status === 403 && code === 'HOUSE_OWNER_REQUIRED') {
      message = 'Tính năng ra lệnh nhanh hiện chỉ mở cho Gia chủ.';
    } else if (code === 'ACTIVE_MAP_NOT_SET') {
      message = 'Ngôi nhà chưa có sơ đồ hoạt động.';
    }
    throw new RuntimeApiError(message || fallback, res.status, code);
  }
  return unwrap<T>(json);
}

export const assistantApi = {
  async bootstrap(houseId: number, signal?: AbortSignal): Promise<ConversationBootstrap> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/ai-conversations/bootstrap`, { method: 'GET', signal });
    return parseOrThrow<ConversationBootstrap>(res, 'Không thể tải hội thoại.');
  },

  async listConversations(houseId: number, signal?: AbortSignal): Promise<ConversationSummary[]> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/ai-conversations`, { method: 'GET', signal });
    const data = await parseOrThrow<ConversationSummary[]>(res, 'Không thể tải danh sách hội thoại.');
    return Array.isArray(data) ? data : [];
  },

  async createConversation(houseId: number, title?: string): Promise<ConversationDetail> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/ai-conversations`, {
      method: 'POST',
      body: JSON.stringify({ title: title || null }),
    });
    return parseOrThrow<ConversationDetail>(res, 'Không thể tạo cuộc trò chuyện mới.');
  },

  async getConversation(houseId: number, conversationId: number, signal?: AbortSignal): Promise<ConversationDetail> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/ai-conversations/${conversationId}`, {
      method: 'GET',
      signal,
    });
    return parseOrThrow<ConversationDetail>(res, 'Không thể mở cuộc trò chuyện.');
  },

  async appendMessage(
    houseId: number,
    conversationId: number,
    payload: { sender: 'USER' | 'BOT'; text: string; inputType?: string; metadata?: Record<string, unknown> | null },
  ): Promise<ConversationDetail> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/ai-conversations/${conversationId}/messages`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return parseOrThrow<ConversationDetail>(res, 'Không thể lưu tin nhắn.');
  },

  async deleteConversation(houseId: number, conversationId: number): Promise<void> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/ai-conversations/${conversationId}`, {
      method: 'DELETE',
    });
    await parseOrThrow<void>(res, 'Không thể xóa cuộc trò chuyện.');
  },

  async sendCommand(
    houseId: number,
    payload: {
      transcript: string;
      confirmed?: boolean;
      selectedOptionId?: string;
      selectedOptionIds?: string[];
      robotId?: number;
      workflowId?: number;
      speechText?: string;
    },
  ): Promise<VoiceCommandResult> {
    const res = await authApi.authFetch(`/api/houses/${houseId}/voice-commands`, {
      method: 'POST',
      body: JSON.stringify({
        transcript: payload.transcript,
        confirmed: Boolean(payload.confirmed),
        selectedOptionId: payload.selectedOptionId ?? null,
        selectedOptionIds: payload.selectedOptionIds ?? null,
        robotId: payload.robotId ?? null,
        workflowId: payload.workflowId ?? null,
        speechText: payload.speechText ?? null,
      }),
    });
    return parseOrThrow<VoiceCommandResult>(res, 'Không thể gửi lệnh tới Robot.');
  },
};
