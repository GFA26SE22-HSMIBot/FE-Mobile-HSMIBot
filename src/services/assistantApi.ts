import { authApi } from './authApi';
import { RuntimeApiError } from './runtimeClient';
import type {
  VoiceCommandActiveMission,
  VoiceCommandExecutionState,
  VoiceCommandIntent,
  VoiceCommandOption,
  VoiceCommandResolvedTarget,
  VoiceCommandResult,
  VoiceCommandStage,
  VoiceCommandStatus,
} from '../components/assistant/assistantCommandHelpers';
export {
  HISTORY_PAGE_INCREMENT,
  INITIAL_HISTORY_LIMIT,
  sliceConversationHistory,
  type ConversationSummary,
  type HistoryPaginationState,
} from './assistantPagination';
export type {
  VoiceCommandActiveMission,
  VoiceCommandExecutionState,
  VoiceCommandIntent,
  VoiceCommandOption,
  VoiceCommandResolvedTarget,
  VoiceCommandResult,
  VoiceCommandStage,
  VoiceCommandStatus,
};
import type { ConversationSummary } from './assistantPagination';

export interface ConversationMessage {
  id: number;
  sender: 'USER' | 'ASSISTANT' | 'BOT' | string;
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

export type LocalizationRequestStatus = 'SENT' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED';

export interface LocalizationRequestView {
  requestId: string;
  operation: 'SET_INITIAL_POSE' | 'CONFIRM_LOCALIZATION' | 'AUTO_LOCALIZE' | string;
  status: LocalizationRequestStatus;
  code: string | null;
  sentAt: string;
  observedAt: string | null;
}

export interface AnalyzeVoiceCommandRequest {
  transcript: string;
  confirmed?: boolean;
  selectedOptionId?: string | null;
  selectedOptionIds?: string[] | null;
  robotId?: number | null;
  workflowId?: number | null;
  speechText?: string | null;
  prepareOnly?: boolean;
  correlationId?: string | null;
  cancelMissionId?: number | null;
  cancelConfirmed?: boolean;
  cancelDeclined?: boolean;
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
    payload: {
      sender: 'USER' | 'ASSISTANT';
      text: string;
      inputType?: string;
      metadata?: Record<string, unknown> | null;
    },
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
    payload: AnalyzeVoiceCommandRequest,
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
        prepareOnly: payload.prepareOnly ?? false,
        correlationId: payload.correlationId ?? null,
        cancelMissionId: payload.cancelMissionId ?? null,
        cancelConfirmed: payload.cancelConfirmed ?? false,
        cancelDeclined: payload.cancelDeclined ?? false,
      }),
    });
    const raw = await parseOrThrow<any>(res, 'Không thể gửi lệnh tới Robot.');
    if (!raw || typeof raw.status !== 'string') {
      throw new RuntimeApiError('Phản hồi từ máy chủ chưa đúng định dạng.', res.status);
    }
    const target = raw.resolvedTarget
      ? {
          id: String(raw.resolvedTarget.id ?? ''),
          name: String(raw.resolvedTarget.name ?? raw.resolvedTarget.label ?? ''),
          label: String(raw.resolvedTarget.label ?? raw.resolvedTarget.name ?? ''),
          type: String(raw.resolvedTarget.type ?? ''),
        }
      : null;
    const derivedStage =
      raw.stage ??
      (raw.status === 'NEEDS_CLARIFICATION'
        ? 'NEEDS_CLARIFICATION'
        : raw.status === 'READY_FOR_LOCALIZATION'
        ? 'LOCALIZING'
        : raw.status === 'REJECTED'
        ? 'FAILED'
        : 'ANALYZING');
    return {
      ...raw,
      stage: derivedStage,
      correlationId: raw.correlationId ?? payload.correlationId ?? null,
      activeMission: raw.activeMission ?? null,
      robotId: raw.robotId ?? null,
      resolvedTarget: target,
      options: Array.isArray(raw.options) ? raw.options : [],
    } as VoiceCommandResult;
  },

  async autoLocalize(houseId: number, robotId: number): Promise<LocalizationRequestView> {
    const res = await authApi.authFetch(
      `/api/houses/${houseId}/robots/${robotId}/localization/auto`,
      { method: 'POST' },
    );
    return parseOrThrow<LocalizationRequestView>(res, 'Không thể gửi yêu cầu tự xác định vị trí.');
  },

  async confirmLocalization(houseId: number, robotId: number): Promise<LocalizationRequestView> {
    const res = await authApi.authFetch(
      `/api/houses/${houseId}/robots/${robotId}/localization/confirm`,
      { method: 'POST' },
    );
    return parseOrThrow<LocalizationRequestView>(res, 'Không thể gửi yêu cầu xác nhận vị trí.');
  },

  async getLocalizationRequest(
    houseId: number,
    robotId: number,
    requestId: string,
    signal?: AbortSignal,
  ): Promise<LocalizationRequestView> {
    const res = await authApi.authFetch(
      `/api/houses/${houseId}/robots/${robotId}/localization/requests/${encodeURIComponent(requestId)}`,
      { method: 'GET', signal },
    );
    return parseOrThrow<LocalizationRequestView>(res, 'Không thể kiểm tra trạng thái xác định vị trí.');
  },
};
