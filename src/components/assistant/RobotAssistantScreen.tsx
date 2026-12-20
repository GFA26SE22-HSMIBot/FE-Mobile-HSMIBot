import { useAppTheme } from '../../theme/ThemeProvider';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AlertTriangle,
  ArrowLeft,
  Bot,
  Check,
  CheckCircle2,
  MessageSquarePlus,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Square,
  PanelLeft,
  Search,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react-native';
import { HouseDetail } from '../../services/houseApi';
import {
  featureAccessMessage,
  isHousePolicyDenied,
  type AccessState,
} from '../../services/houseAccess';
import { HouseAccessNotice } from '../common/HouseAccessNotice';
import {
  assistantApi,
  ConversationDetail,
  ConversationMessage,
  ConversationSummary,
  HISTORY_PAGE_INCREMENT,
  INITIAL_HISTORY_LIMIT,
  filterConversationHistory,
  LocalizationRequestView,
  sliceConversationHistory,
  VoiceCommandOption,
  VoiceCommandResult,
  VoiceCommandStage,
} from '../../services/assistantApi';
import { runtimeApi } from '../../services/runtimeApi';
import { colors, cardShadow, radius } from '../../theme/tokens';
import { formatDateTime } from '../../utils/dateTime';
import { toast } from '../common/ToastHost';
import { describeMissionError } from '../missions/missionDisplay';
import {
  isSpeechRecognitionAvailable,
  requestSpeechPermission,
  startSpeechRecognition,
  stopSpeechRecognition,
  useSpeechRecognitionEvent,
} from '../../services/speechRecognition';
import {
  CommandContinuation,
  ControlStatus,
  formatCommandStageLabel,
  formatControlStatusLabel,
  formatDayDividerLabel,
  formatExecutionStateLabel,
  formatMissionStatusForUser,
  formatResolvedTargetTypeLabel,
  formatRobotPosition,
  formatSmartMessageTime,
  formatSpeechErrorMessage,
  formatVoiceIntentLabel,
  formatVoiceStatusLabel,
  getLocalDayKey,
  localAssistantReply,
  mergeVoiceTranscriptIntoDraft,
  normalizeVoiceTranscript,
  PendingCommandContext,
  resolveTextFollowUp,
  toggleLocationSelection,
  voiceControlStatus,
} from './assistantCommandHelpers';
import { useReplyVoice } from './useReplyVoice';
import { VoiceSheet } from './VoiceSheet';

function formatAssistantReply(raw: string, vi: boolean): string {
  const cleaned = raw
    .replace(/\(\s*(?:x\s*=\s*)?-?\d+(?:\.\d+)?\s*,\s*(?:y\s*=\s*)?-?\d+(?:\.\d+)?(?:\s*m)?\s*\)/gi, '')
    .replace(/[ \t]{2,}/g, ' ')
    .trim();
  if (!cleaned) return '';
  if (cleaned.length <= 180) {
    const mapped = describeMissionError(cleaned, vi);
    if (mapped) return mapped;
  }
  return cleaned;
}

interface ChatMessageView {
  playbackId?: string;
  id: string;
  sender: 'USER' | 'ASSISTANT';
  text: string;
  inputType: 'VOICE' | 'TEXT';
  createdAt: string;
  voiceCommand?: VoiceCommandResult;
  selectedOptionIds?: string[];
  commandTranscript?: string;
  commandError?: string;
  commandStage?: VoiceCommandStage;
  controlStatus?: ControlStatus;
  correlationId?: string;
  localizationRequestIds?: string[];
}

function mapConversationMessage(msg: ConversationMessage): ChatMessageView {
  const meta = (msg.metadata ?? {}) as Record<string, unknown>;
  const rawVc = meta.voiceCommand as VoiceCommandResult | undefined;
  const normalizedVc: VoiceCommandResult | undefined = rawVc
    ? {
        ...rawVc,
        resolvedTarget: rawVc.resolvedTarget
          ? {
              ...rawVc.resolvedTarget,
              label: rawVc.resolvedTarget.label ?? rawVc.resolvedTarget.name ?? '',
            }
          : null,
        options: Array.isArray(rawVc.options) ? rawVc.options : [],
      }
    : undefined;
  return {
    id: String(msg.id),
    sender: msg.sender === 'USER' ? 'USER' : 'ASSISTANT',
    text: msg.text,
    inputType: msg.inputType === 'VOICE' ? 'VOICE' : 'TEXT',
    createdAt: msg.createdAt,
    voiceCommand: normalizedVc,
    selectedOptionIds: Array.isArray(meta.selectedOptionIds)
      ? meta.selectedOptionIds.filter((v): v is string => typeof v === 'string')
      : undefined,
    commandTranscript:
      typeof meta.commandTranscript === 'string' ? meta.commandTranscript : undefined,
    commandError: typeof meta.commandError === 'string' ? meta.commandError : undefined,
    commandStage:
      typeof meta.commandStage === 'string'
        ? (meta.commandStage as VoiceCommandStage)
        : undefined,
    controlStatus:
      typeof meta.controlStatus === 'string' ? (meta.controlStatus as ControlStatus) : undefined,
    correlationId: typeof meta.correlationId === 'string' ? meta.correlationId : undefined,
    localizationRequestIds: Array.isArray(meta.localizationRequestIds)
      ? meta.localizationRequestIds.filter((v): v is string => typeof v === 'string')
      : undefined,
  };
}

function makeCorrelationId(): string {
  return `cmd-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface RobotAssistantScreenProps {
  accountId?: number | null;
  house: HouseDetail | null;
  robotConnected: boolean;
  robotCommandAccess: AccessState;
  onRetryAccess: () => void;
  lang: 'vi' | 'en';
  onBack: () => void;
}

export const RobotAssistantScreen: React.FC<RobotAssistantScreenProps> = ({
  accountId,
  house,
  robotConnected,
  robotCommandAccess,
  onRetryAccess,
  lang,
  onBack,
}) => {
  const { themed, surface, ink, edge } = useAppTheme();
  const styles = themed(lightStyles);
  const vi = lang === 'vi';
  const houseId = house?.house.houseId ?? null;
  const canUseAssistant = robotCommandAccess === 'allowed';

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversation, setActiveConversation] = useState<ConversationDetail | null>(null);
  const [messages, setMessages] = useState<ChatMessageView[]>([]);
  const [pendingContext, setPendingContext] = useState<PendingCommandContext | null>(null);

  const [historyState, setHistoryState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [sending, setSending] = useState(false);
  const [processingLabel, setProcessingLabel] = useState('');
  const [loadingConvId, setLoadingConvId] = useState<number | null>(null);
  const [deletingConvId, setDeletingConvId] = useState<number | null>(null);
  const [pendingDeleteConv, setPendingDeleteConv] = useState<ConversationSummary | null>(null);
  const [inputText, setInputText] = useState('');
  const [speechDrafts, setSpeechDrafts] = useState<Record<string, string>>({});
  const [locationSelections, setLocationSelections] = useState<Record<string, string[]>>({});
  const [isListening, setIsListening] = useState(false);
  const [speechNotice, setSpeechNotice] = useState('');
  const [speechError, setSpeechError] = useState(false);
  const [micPermissionBlocked, setMicPermissionBlocked] = useState(false);

  // History drawer state (7 -> Show More button disappears +10 -> infinite scroll)
  const [historyOpen, setHistoryOpen] = useState(false);
  const [voiceOpen, setVoiceOpen] = useState(false);
  const replyVoice = useReplyVoice(vi, !!houseId && canUseAssistant && !historyOpen, accountId);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(INITIAL_HISTORY_LIMIT);
  const [hasClickedShowMore, setHasClickedShowMore] = useState(false);
  const [loadingMoreHistory, setLoadingMoreHistory] = useState(false);

  const mountedRef = useRef(true);
  const detailRequest = useRef<AbortController | null>(null);
  const sendingRef = useRef(false);
  const scrollRef = useRef<any>(null);
  const composerRef = useRef<any>(null);
  const loadMoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const voiceDraft = useRef(false);
  const receivingVoice = useRef(false);
  const voiceDraftBaseRef = useRef('');
  const speechErrorRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    });
    return () => {
      mountedRef.current = false;
      detailRequest.current?.abort();
      sub.remove();
      stopSpeechRecognition();
      if (loadMoreTimerRef.current) clearTimeout(loadMoreTimerRef.current);
    };
  }, []);

  useSpeechRecognitionEvent('start', () => {
    if (!mountedRef.current) return;
    speechErrorRef.current = false;
    setIsListening(true);
    setSpeechError(false);
    setMicPermissionBlocked(false);
    setSpeechNotice(
      vi ? 'Đang nghe... Hãy nói lệnh của bạn' : 'Listening... Speak your command',
    );
  });

  useSpeechRecognitionEvent('end', () => {
    if (!mountedRef.current) return;
    setIsListening(false);
    if (!speechErrorRef.current) {
      setSpeechNotice('');
    }
  });

  useSpeechRecognitionEvent('result', (event) => {
    if (!mountedRef.current) return;
    if (!receivingVoice.current) return;
    const rawTranscript = String(event?.results?.[0]?.transcript ?? '').trim();
    if (!rawTranscript) return;
    const normalized = normalizeVoiceTranscript(rawTranscript, vi);
    if (!normalized) return;
    voiceDraft.current = true;
    setInputText(mergeVoiceTranscriptIntoDraft(voiceDraftBaseRef.current, normalized));
  });

  useSpeechRecognitionEvent('error', (event) => {
    if (!mountedRef.current) return;
    const errCode = String(event?.error ?? '').toLowerCase();
    if (errCode === 'aborted') {
      setIsListening(false);
      return;
    }
    speechErrorRef.current = true;
    setIsListening(false);
    setSpeechError(true);
    if (errCode === 'not-allowed') setMicPermissionBlocked(true);
    setSpeechNotice(formatSpeechErrorMessage(errCode, vi));
  });

  const handleToggleMic = async () => {
    if (!houseId || sending) return;
    if (isListening) {
      speechErrorRef.current = false;
      stopSpeechRecognition();
      setIsListening(false);
      setSpeechError(false);
      setSpeechNotice('');
      return;
    }

    await replyVoice.stop();
    if (!mountedRef.current) return;
    if (!isSpeechRecognitionAvailable()) {
      const msg = formatSpeechErrorMessage('service-not-allowed', vi);
      speechErrorRef.current = true;
      setSpeechError(true);
      setSpeechNotice(msg);
      toast.warning(msg, vi ? 'Trợ lý Robot' : 'Assistant');
      return;
    }

    const permission = await requestSpeechPermission();
    if (!mountedRef.current) return;
    if (!permission.granted) {
      const msg = formatSpeechErrorMessage('not-allowed', vi);
      speechErrorRef.current = true;
      setSpeechError(true);
      setMicPermissionBlocked(permission.canAskAgain === false);
      setSpeechNotice(msg);
      toast.warning(msg, vi ? 'Quyền Micro' : 'Microphone Permission');
      return;
    }

    speechErrorRef.current = false;
    setSpeechError(false);
    setMicPermissionBlocked(false);
    receivingVoice.current = true;
    voiceDraftBaseRef.current = inputText.trim();
    Keyboard.dismiss();
    try {
      startSpeechRecognition(vi);
    } catch {
      const msg = formatSpeechErrorMessage('audio-capture', vi);
      speechErrorRef.current = true;
      setIsListening(false);
      setSpeechError(true);
      setSpeechNotice(msg);
    }
  };

  const syncSpeechDrafts = useCallback((items: ChatMessageView[]) => {
    const next: Record<string, string> = {};
    for (const item of items) {
      if (item.voiceCommand?.intent === 'SPEAK_TEXT') {
        next[item.id] = item.voiceCommand.speechText ?? '';
      }
    }
    setSpeechDrafts(next);
  }, []);

  const derivePendingContext = useCallback((items: ChatMessageView[]): PendingCommandContext | null => {
    const last = items[items.length - 1];
    if (
      last &&
      last.sender === 'ASSISTANT' &&
      last.voiceCommand &&
      ['NEEDS_CLARIFICATION', 'NEEDS_CONFIRMATION', 'NEEDS_CANCELLATION_CONFIRMATION'].includes(
        last.voiceCommand.status,
      )
    ) {
      return {
        transcript: last.commandTranscript ?? '',
        correlationId: last.correlationId ?? last.voiceCommand.correlationId ?? null,
        result: last.voiceCommand,
        robotId: last.voiceCommand.robotId ?? last.voiceCommand.activeMission?.robotId ?? null,
        speechText: last.voiceCommand.speechText ?? null,
        cancelMissionId: last.voiceCommand.activeMission?.id ?? null,
      };
    }
    return null;
  }, []);

  // Start with a local draft. Only an explicit history selection restores a conversation.
  useEffect(() => {
    if (!historyOpen || !houseId || !canUseAssistant) return;
    const controller = new AbortController();
    assistantApi
      .listConversations(houseId, controller.signal)
      .then((list) => {
        if (controller.signal.aborted) return;
        setConversations(list);
        setHistoryState('ready');
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setHistoryState('error');
        if (isHousePolicyDenied(err)) {
          setConversations([]);
          onRetryAccess();
        }
      });
    return () => controller.abort();
  }, [historyOpen, canUseAssistant, houseId, onRetryAccess, sending]);

  useEffect(() => {
    setVisibleCount(INITIAL_HISTORY_LIMIT);
    setHasClickedShowMore(false);
  }, [houseId, searchQuery]);

  const openHistoryDrawer = () => {
    setSearchQuery('');
    setHistoryState('loading');
    setVisibleCount(INITIAL_HISTORY_LIMIT);
    setHasClickedShowMore(false);
    setLoadingMoreHistory(false);
    setHistoryOpen(true);
  };

  const closeHistoryDrawer = () => {
    detailRequest.current?.abort();
    detailRequest.current = null;
    setLoadingConvId(null);
    setHistoryOpen(false);
  };

  const filteredConversations = useMemo(
    () => filterConversationHistory(conversations, searchQuery),
    [conversations, searchQuery],
  );

  const historyPagination = useMemo(
    () => sliceConversationHistory(filteredConversations, visibleCount, hasClickedShowMore),
    [filteredConversations, visibleCount, hasClickedShowMore],
  );

  const handleClickShowMore = () => {
    setHasClickedShowMore(true);
    setVisibleCount((prev) => prev + HISTORY_PAGE_INCREMENT);
  };

  const handleLoadMoreOnScroll = () => {
    if (!historyPagination.hasMoreOnScroll || loadingMoreHistory) return;
    setLoadingMoreHistory(true);
    if (loadMoreTimerRef.current) clearTimeout(loadMoreTimerRef.current);
    loadMoreTimerRef.current = setTimeout(() => {
      if (!mountedRef.current) return;
      setVisibleCount((prev) => prev + HISTORY_PAGE_INCREMENT);
      setLoadingMoreHistory(false);
    }, 220);
  };

  const displayConversation = (detail: ConversationDetail | null) => {
    void replyVoice.stop();
    receivingVoice.current = false;
    if (isListening) stopSpeechRecognition();
    setIsListening(false);
    setSpeechNotice('');
    setSpeechError(false);
    setMicPermissionBlocked(false);
    voiceDraft.current = false;
    voiceDraftBaseRef.current = '';
    setInputText('');
    const mapped = (detail?.messages ?? []).map(mapConversationMessage);
    setActiveConversation(detail);
    setMessages(mapped);
    syncSpeechDrafts(mapped);
    setPendingContext(derivePendingContext(mapped));
    setLocationSelections({});
  };

  const handleNewConversation = () => {
    if (!houseId || sendingRef.current) return;
    closeHistoryDrawer();
    displayConversation(null);
    setTimeout(() => composerRef.current?.focus(), 120);
  };

  const handleSelectConversation = async (item: ConversationSummary) => {
    if (!houseId || !canUseAssistant || loadingConvId === item.id || sendingRef.current) return;
    detailRequest.current?.abort();
    const controller = new AbortController();
    detailRequest.current = controller;
    setLoadingConvId(item.id);
    try {
      const detail = await assistantApi.getConversation(houseId, item.id, controller.signal);
      if (controller.signal.aborted) return;
      displayConversation(detail);
      closeHistoryDrawer();
    } catch (err: any) {
      if (controller.signal.aborted) return;
      const denied = isHousePolicyDenied(err);
      const msg = denied
        ? featureAccessMessage('robotCommand', 'denied', vi)
        : describeMissionError(err?.message, vi) ||
          (vi ? 'Không mở được hội thoại.' : 'Cannot open conversation.');
      if (denied) {
        toast.warning(msg, vi ? 'Trợ lý Robot' : 'Assistant');
        onRetryAccess();
      } else {
        toast.error(msg, vi ? 'Lỗi' : 'Error');
      }
    } finally {
      if (!controller.signal.aborted) {
        detailRequest.current = null;
        setLoadingConvId(null);
      }
    }
  };

  const handleConfirmDeleteConversation = async () => {
    if (!houseId || !pendingDeleteConv || deletingConvId !== null) return;
    const convId = pendingDeleteConv.id;
    setDeletingConvId(convId);
    try {
      await assistantApi.deleteConversation(houseId, convId);
      if (!mountedRef.current) return;
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConversation?.id === convId) displayConversation(null);
      setPendingDeleteConv(null);
      toast.info(vi ? 'Đã xóa cuộc trò chuyện.' : 'Conversation deleted.', vi ? 'Trợ lý' : 'Assistant');
    } catch (err: any) {
      if (!mountedRef.current) return;
      const denied = isHousePolicyDenied(err);
      const msg = denied
        ? featureAccessMessage('robotCommand', 'denied', vi)
        : describeMissionError(err?.message, vi) ||
          (vi ? 'Chưa xóa được hội thoại.' : 'Delete failed.');
      setPendingDeleteConv(null);
      if (denied) {
        toast.warning(msg, vi ? 'Trợ lý Robot' : 'Assistant');
        onRetryAccess();
      } else {
        toast.error(msg, vi ? 'Lỗi' : 'Error');
      }
    } finally {
      if (mountedRef.current) setDeletingConvId(null);
    }
  };

  const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

  const waitForLocalizationAck = async (
    targetHouseId: number,
    robotId: number,
    initial: LocalizationRequestView,
  ): Promise<LocalizationRequestView> => {
    let current = initial;
    const deadline = Date.now() + 16_000;
    while (current.status === 'SENT' && Date.now() < deadline) {
      await sleep(500);
      if (!mountedRef.current) throw new Error('ABORTED');
      current = await assistantApi.getLocalizationRequest(targetHouseId, robotId, initial.requestId);
    }
    if (current.status === 'EXPIRED') {
      throw new Error(
        vi
          ? 'Robot chưa xác nhận vị trí trước khi hết thời gian chờ. Vui lòng thử lại.'
          : 'The robot did not confirm its position in time. Please try again.',
      );
    }
    return current;
  };

  const waitForMissionCancellation = async (
    missionId: number,
    onStatus: (missionName: string, status: string) => void,
  ): Promise<void> => {
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
      if (!mountedRef.current) throw new Error('ABORTED');
      const mission = await runtimeApi.mission(missionId);
      onStatus(mission.name, mission.status);
      if (mission.status === 'CANCELLED' || mission.status === 'CANCELED') return;
      if (['COMPLETED', 'SUCCEEDED', 'FAILED'].includes(mission.status)) {
        throw new Error(
          vi
            ? `Nhiệm vụ trước đó ${formatMissionStatusForUser(mission.status, true)}, chưa thể thực hiện lệnh mới.`
            : `The previous task ${formatMissionStatusForUser(mission.status, false)}, so the new command was not run.`,
        );
      }
      await sleep(1000);
    }
    throw new Error(
      vi
        ? 'Chưa nhận được xác nhận nhiệm vụ cũ đã dừng sau 60 giây. Lệnh mới chưa được thực hiện.'
        : 'Did not receive stop confirmation within 60 seconds. The new command was not started.',
    );
  };

  const dispatchCommand = async (
    rawText: string,
    explicitContinuation?: CommandContinuation,
    inputType: 'VOICE' | 'TEXT' = 'TEXT',
  ) => {
    const trimmed = rawText.trim();
    if (!houseId || !canUseAssistant || !trimmed || sendingRef.current || historyOpen) return;
    if (isListening) stopSpeechRecognition();
    receivingVoice.current = false;
    void replyVoice.stop();

    let effectiveTranscript = trimmed;
    let userDisplayText = explicitContinuation?.displayText ?? trimmed;
    let continuation = explicitContinuation;
    let localReply: string | null = null;

    if (!continuation) {
      const followUp = resolveTextFollowUp(trimmed, pendingContext, vi);
      if (followUp.kind === 'error') {
        toast.warning(followUp.message, vi ? 'Trợ lý Robot' : 'Assistant');
        return;
      }
      if (followUp.kind === 'cancelled_locally') localReply = followUp.message;
      if (followUp.kind === 'new_command') localReply = localAssistantReply(trimmed, vi);
      if (followUp.kind === 'continue') {
        effectiveTranscript = followUp.transcript;
        continuation = followUp.continuation;
        userDisplayText = continuation.displayText ?? trimmed;
      }
    }

    const correlationId = continuation?.correlationId || makeCorrelationId();
    const userMsgId = `pending-user-${Date.now()}`;
    const userMsg: ChatMessageView = {
      id: userMsgId,
      sender: 'USER',
      text: userDisplayText,
      inputType,
      createdAt: new Date().toISOString(),
      commandTranscript: effectiveTranscript,
      correlationId,
    };

    sendingRef.current = true;
    setSending(true);
    setPendingContext(null);
    setProcessingLabel(localReply ? '' : vi ? 'Đang phân tích yêu cầu…' : 'Analyzing request…');
    if (!explicitContinuation) { voiceDraft.current = false; setInputText(''); }
    setMessages((prev) => [...prev, userMsg]);

    // Show conversational replies immediately. Only the chat history is saved.
    // Never send this text to the robot command or position endpoints.
    if (localReply) {
      const response: ChatMessageView = {
        id: `reply-${correlationId}`, sender: 'ASSISTANT', text: localReply,
        inputType: 'TEXT', createdAt: new Date().toISOString(),
      };
      setMessages(prev => [...prev, response]);
      void replyVoice.read(response.id, response.text);
    }

    let convId = activeConversation?.id ?? null;
    try {
      if (!convId) {
        const draftTitle = trimmed.slice(0, 48) || (vi ? 'Cuộc trò chuyện mới' : 'New chat');
        const created = await assistantApi.createConversation(houseId, draftTitle);
        convId = created.id;
        if (mountedRef.current) setActiveConversation(created);
      }

      const userPersistPromise = assistantApi
        .appendMessage(houseId, convId, {
          sender: 'USER',
          text: userDisplayText,
          inputType,
          metadata: {
            commandTranscript: effectiveTranscript,
            selectedOptionId: continuation?.selectedOptionId ?? null,
            selectedOptionIds: continuation?.selectedOptionIds ?? [],
            confirmed: Boolean(continuation?.confirmed),
            robotId: continuation?.robotId ?? null,
            speechText: continuation?.speechText ?? null,
            correlationId,
          },
        })
        .then((saved) => {
          if (mountedRef.current && saved.messages?.[0]) {
            const persisted = mapConversationMessage(saved.messages[0]);
            setMessages((prev) => prev.map((m) => (m.id === userMsgId ? persisted : m)));
            setActiveConversation((prev) => (prev ? { ...prev, title: saved.title, updatedAt: saved.updatedAt } : prev));
          }
          return true;
        })
        .catch(() => {
          if (mountedRef.current) toast.info(vi ? 'Chưa lưu được cuộc trò chuyện.' : 'Could not save the conversation.');
          return false;
        });

      if (localReply) {
        if (!(await userPersistPromise)) return;
        await assistantApi.appendMessage(houseId, convId, {
          sender: 'ASSISTANT', text: localReply, inputType: 'TEXT', metadata: { correlationId },
        });
        return;
      }

      // Finish saving a submitted message even on quick exit, but never start a robot command after leaving.
      if (!mountedRef.current) return;
      let progressMsgId: string | null = null;
      const localizationRequestIds: string[] = [];
      let currentStage: VoiceCommandStage = 'ANALYZING';

      const updateProgress = (msgText: string, stage: VoiceCommandStage) => {
        if (!mountedRef.current) return;
        setProcessingLabel(msgText);
        currentStage = stage;
        if (!progressMsgId) progressMsgId = `progress-${Date.now()}`;
        const progressView: ChatMessageView = {
          id: progressMsgId,
          sender: 'ASSISTANT',
          text: msgText,
          inputType: 'TEXT',
          createdAt: new Date().toISOString(),
          commandTranscript: effectiveTranscript,
          commandStage: stage,
          correlationId,
        };
        setMessages((prev) => {
          const exists = prev.some((m) => m.id === progressMsgId);
          return exists ? prev.map((m) => (m.id === progressMsgId ? progressView : m)) : [...prev, progressView];
        });
      };

      let resolvedRobotId = continuation?.robotId ?? null;
      if (!resolvedRobotId) {
        const robots = await runtimeApi.robots(houseId).catch(() => []);
        if (robots.length === 1) resolvedRobotId = robots[0].robotId;
      }

      if (!mountedRef.current) return;
      let result = await assistantApi.sendCommand(houseId, {
        transcript: effectiveTranscript,
        confirmed: Boolean(continuation?.confirmed),
        selectedOptionId: continuation?.selectedOptionId ?? null,
        selectedOptionIds: continuation?.selectedOptionIds ?? null,
        robotId: resolvedRobotId,
        speechText: continuation?.speechText ?? null,
        prepareOnly: continuation?.prepareOnly ?? !continuation?.confirmed,
        correlationId,
        cancelMissionId: continuation?.cancelMissionId ?? null,
        cancelConfirmed: Boolean(continuation?.cancelConfirmed),
        cancelDeclined: Boolean(continuation?.cancelDeclined),
      });

      if (result.status === 'CANCELLATION_PENDING') {
        const missionId = result.missionId;
        if (!missionId || !continuation?.cancelConfirmed) {
          throw new Error(
            vi
              ? 'Chưa có xác nhận hủy cho nhiệm vụ hiện tại.'
              : 'Cancellation confirmation is required for the current task.',
          );
        }
        updateProgress(
          vi
            ? `Đang chờ Robot dừng nhiệm vụ “${result.activeMission?.name ?? ''}”…`
            : `Waiting for robot to stop “${result.activeMission?.name ?? 'current task'}”…`,
          'CANCELLING',
        );
        await waitForMissionCancellation(missionId, (name, status) => {
          updateProgress(
            vi
              ? `Đang chờ Robot dừng nhiệm vụ “${name}”… (${formatMissionStatusForUser(status, true)})`
              : `Waiting for “${name}” to stop… (${formatMissionStatusForUser(status, false)})`,
            'CANCELLING',
          );
        });
        updateProgress(
          vi ? 'Nhiệm vụ cũ đã dừng. Đang chuẩn bị lệnh mới…' : 'Previous task stopped. Preparing your new command…',
          'CANCELLATION_CONFIRMED',
        );
        result = await assistantApi.sendCommand(houseId, {
          transcript: effectiveTranscript,
          confirmed: Boolean(continuation?.confirmed),
          selectedOptionId: continuation?.selectedOptionId ?? null,
          selectedOptionIds: continuation?.selectedOptionIds ?? null,
          robotId: resolvedRobotId,
          speechText: continuation?.speechText ?? null,
          prepareOnly: true,
          correlationId,
          cancelMissionId: missionId,
          cancelConfirmed: true,
        });
      }

      if (result.status === 'READY_FOR_LOCALIZATION') {
        let robotId = resolvedRobotId ?? result.robotId ?? null;
        if (!robotId) {
          const robots = await runtimeApi.robots(houseId).catch(() => []);
          if (robots.length === 1) robotId = robots[0].robotId;
        }
        if (!robotId) {
          throw new Error(vi ? 'Chưa xác định được Robot để kiểm tra vị trí.' : 'No robot found for localization.');
        }

        try {
          updateProgress(
            vi ? 'Đang tự xác định vị trí Robot trên bản đồ…' : 'Finding robot position on the map…',
            'LOCALIZING',
          );
          const autoReq = await assistantApi.autoLocalize(houseId, robotId);
          localizationRequestIds.push(autoReq.requestId);
          const autoAck = await waitForLocalizationAck(houseId, robotId, autoReq);
          if (autoAck.status !== 'ACCEPTED' || autoAck.code !== 'AUTO_LOCALIZE_PUBLISHED') {
            throw new Error(
              describeMissionError(autoAck.code, vi) ||
                (vi
                  ? 'Robot chưa tự xác định được vị trí. Vui lòng thử lại hoặc đặt lại vị trí trên trang Web.'
                  : 'The robot could not locate itself automatically. Please try again.'),
            );
          }

          updateProgress(
            vi ? 'Đang xác nhận kết quả định vị…' : 'Confirming robot location…',
            'LOCALIZING',
          );
          let localizationConfirmed = false;
          let confirmCode: string | null = null;
          const confirmDeadline = Date.now() + 20_000;
          while (!localizationConfirmed && Date.now() < confirmDeadline) {
            if (!mountedRef.current) throw new Error('ABORTED');
            const confirmReq = await assistantApi.confirmLocalization(houseId, robotId);
            localizationRequestIds.push(confirmReq.requestId);
            const confirmAck = await waitForLocalizationAck(houseId, robotId, confirmReq);
            confirmCode = confirmAck.code;
            if (confirmAck.status === 'ACCEPTED' && confirmCode === 'LOCALIZATION_CONFIRMED') {
              localizationConfirmed = true;
              break;
            }
            if (confirmAck.status !== 'REJECTED' || confirmCode !== 'LOCALIZATION_UNCERTAIN') {
              throw new Error(
                describeMissionError(confirmCode, vi) ||
                  (vi
                    ? 'Robot chưa xác nhận được vị trí chính xác trên bản đồ. Vui lòng thử lại.'
                    : 'The robot could not confirm its position on the map. Please try again.'),
              );
            }
            updateProgress(
              vi
                ? 'Robot đang ổn định lại vị trí trên bản đồ; vui lòng chờ thêm chút…'
                : 'Robot is stabilizing its position on the map; checking again…',
              'LOCALIZING',
            );
            await sleep(1000);
          }
          if (!localizationConfirmed) {
            throw new Error(
              describeMissionError(confirmCode, vi) ||
                (vi
                  ? 'Robot chưa kịp xác định vị trí trong thời gian cho phép. Vui lòng thử lại.'
                  : 'The robot could not confirm its position in time. Please try again.'),
            );
          }

          resolvedRobotId = robotId;
          updateProgress(
            vi ? 'Đã xác nhận vị trí. Đang gửi lệnh cho Robot…' : 'Location confirmed. Sending command to robot…',
            'LOCALIZATION_CONFIRMED',
          );
          result = await assistantApi.sendCommand(houseId, {
            transcript: effectiveTranscript,
            confirmed: true,
            selectedOptionId: continuation?.selectedOptionId ?? null,
            selectedOptionIds: continuation?.selectedOptionIds ?? null,
            robotId,
            speechText: continuation?.speechText ?? null,
            prepareOnly: false,
            correlationId,
          });
        } catch (locErr: any) {
          if (locErr?.status === 403 && locErr?.code === 'HOUSE_OWNER_REQUIRED') {
            resolvedRobotId = robotId;
            updateProgress(
              vi ? 'Đang gửi lệnh tới Robot…' : 'Sending command to robot…',
              'EXECUTING',
            );
            result = await assistantApi.sendCommand(houseId, {
              transcript: effectiveTranscript,
              confirmed: true,
              selectedOptionId: continuation?.selectedOptionId ?? null,
              selectedOptionIds: continuation?.selectedOptionIds ?? null,
              robotId,
              speechText: continuation?.speechText ?? null,
              prepareOnly: false,
              correlationId,
            });
          } else {
            throw locErr;
          }
        }
      }

      // Append live robot position telemetry for the target robot (plain customer copy, no raw coords)
      let posText = '';
      let locationRobotId = resolvedRobotId ?? result.robotId ?? result.activeMission?.robotId ?? null;
      if (!locationRobotId && result.missionId) {
        try {
          locationRobotId = (await runtimeApi.mission(result.missionId)).robotId;
        } catch {
          // supplementary position info
        }
      }
      if (locationRobotId && result.status === 'ACCEPTED' && result.intent !== 'SPEAK_TEXT') {
        try {
          const statuses = await runtimeApi.robotStatuses(houseId);
          const robotStatus = statuses.find((s) => s.robotId === locationRobotId);
          posText = formatRobotPosition(robotStatus, vi);
        } catch {
          posText = vi
            ? 'Chưa cập nhật được vị trí hiện tại của Robot.'
            : 'Could not refresh the robot’s current position.';
        }
      }

      const rawBaseReply =
        result.message ||
        (result.resolvedTarget
          ? vi
            ? `Đã hiểu yêu cầu tới ${result.resolvedTarget.label || result.resolvedTarget.name}.`
            : `Understood command for ${result.resolvedTarget.label || result.resolvedTarget.name}.`
          : vi
          ? 'Đã tiếp nhận yêu cầu.'
          : 'Command received.');
      const formattedBaseReply = formatAssistantReply(rawBaseReply, vi) || rawBaseReply;
      const finalReplyText = posText ? `${formattedBaseReply}\n\n${posText}` : formattedBaseReply;
      const finalCommandStage: VoiceCommandStage =
        result.stage ??
        (result.executionState === 'RUNNING' || result.executionState === 'QUEUED'
          ? 'EXECUTING'
          : currentStage);
      const finalControlStatus = voiceControlStatus({
        status: result.status,
        stage: finalCommandStage,
        executionState: result.executionState,
      });

      const assistantMsgId = progressMsgId ?? `pending-assistant-${Date.now()}`;
      const assistantMsg: ChatMessageView = {
        id: assistantMsgId,
        sender: 'ASSISTANT',
        text: finalReplyText,
        inputType: 'TEXT',
        createdAt: new Date().toISOString(),
        voiceCommand: result,
        selectedOptionIds: continuation?.selectedOptionIds,
        commandTranscript: effectiveTranscript,
        commandStage: finalCommandStage,
        controlStatus: finalControlStatus,
        correlationId,
        localizationRequestIds,
      };

      if (!mountedRef.current) return;
      setMessages((prev) => {
        const exists = prev.some((m) => m.id === assistantMsgId);
        return exists ? prev.map((m) => (m.id === assistantMsgId ? assistantMsg : m)) : [...prev, assistantMsg];
      });
      setProcessingLabel('');
      void replyVoice.read(assistantMsgId, finalReplyText);
      if (result.intent === 'SPEAK_TEXT') {
        setSpeechDrafts((prev) => ({ ...prev, [assistantMsgId]: result.speechText ?? '' }));
      }
      if (
        ['NEEDS_CLARIFICATION', 'NEEDS_CONFIRMATION', 'NEEDS_CANCELLATION_CONFIRMATION'].includes(
          result.status,
        )
      ) {
        setPendingContext({
          transcript: effectiveTranscript,
          correlationId,
          result,
          robotId: resolvedRobotId ?? result.robotId ?? result.activeMission?.robotId ?? null,
          speechText: continuation?.speechText ?? result.speechText ?? null,
          cancelMissionId: continuation?.cancelMissionId ?? result.activeMission?.id ?? null,
        });
      } else {
        setPendingContext(null);
      }

      if (!(await userPersistPromise)) return;
      await assistantApi
        .appendMessage(houseId, convId, {
          sender: 'ASSISTANT',
          text: finalReplyText,
          inputType: 'TEXT',
          metadata: {
            voiceCommand: result,
            selectedOptionIds: continuation?.selectedOptionIds ?? [],
            commandTranscript: effectiveTranscript,
            commandStage: finalCommandStage,
            controlStatus: finalControlStatus,
            correlationId,
            localizationRequestIds,
          },
        })
        .then((saved) => {
          if (mountedRef.current && saved.messages?.[0]) {
            const persisted = mapConversationMessage(saved.messages[0]);
            setMessages((prev) => prev.map((m) => (m.id === assistantMsgId ? { ...persisted, playbackId: assistantMsgId } : m)));
            if (result.intent === 'SPEAK_TEXT') {
              setSpeechDrafts((prev) => ({
                ...prev,
                [persisted.id]: prev[assistantMsgId] ?? result.speechText ?? '',
              }));
            }
          }
        })
        .catch(() => {
          if (mountedRef.current) toast.info(vi ? 'Chưa lưu được câu trả lời.' : 'Could not save the reply.');
        });
    } catch (err: any) {
      if (err?.message === 'ABORTED' || !mountedRef.current) return;
      const denied = isHousePolicyDenied(err);
      if (localReply) {
        if (denied) onRetryAccess();
        else toast.info(vi ? 'Chưa lưu được cuộc trò chuyện.' : 'Could not save the conversation.');
        return;
      }
      const errMsg = denied
        ? featureAccessMessage('robotCommand', 'denied', vi)
        : describeMissionError(err?.message, vi) ||
          (vi ? 'Chưa gửi được yêu cầu tới Robot.' : 'Could not send command.');

      const failedMsgId = `pending-err-${Date.now()}`;
      const failedMsg: ChatMessageView = {
        id: failedMsgId,
        sender: 'ASSISTANT',
        text: errMsg,
        inputType: 'TEXT',
        createdAt: new Date().toISOString(),
        commandTranscript: effectiveTranscript,
        commandError: errMsg,
        commandStage: 'FAILED',
        correlationId,
      };
      setMessages((prev) => [...prev, failedMsg]);
      setProcessingLabel('');
      if (!denied) void replyVoice.read(failedMsgId, errMsg);
      if (convId) {
        await assistantApi
          .appendMessage(houseId, convId, {
            sender: 'ASSISTANT',
            text: errMsg,
            inputType: 'TEXT',
            metadata: {
              commandTranscript: effectiveTranscript,
              commandError: errMsg,
              commandStage: 'FAILED',
              correlationId,
            },
          })
          .catch(() => null);
      }
      if (denied) {
        toast.warning(errMsg, vi ? 'Trợ lý Robot' : 'Assistant');
        onRetryAccess();
      } else {
        toast.error(errMsg, vi ? 'Trợ lý Robot' : 'Assistant');
      }
    } finally {
      sendingRef.current = false;
      if (mountedRef.current) {
        setSending(false);
        setProcessingLabel('');
      }
    }
  };

  const quickPrompts = vi
    ? ['Đi kiểm tra phòng khách', 'Tuần tra nhà bếp', 'Quay về trạm sạc']
    : ['Check the living room', 'Patrol the kitchen', 'Return to dock'];

  const stageBadgeStyle = (stage: VoiceCommandStage) => {
    if (['FAILED', 'LOCALIZATION_REJECTED', 'CANCELLATION_FAILED'].includes(stage)) {
      return { bg: '#FFF1F2', fg: '#BE123C', border: '#FECDD3' };
    }
    if (['COMPLETED', 'CANCELLATION_CONFIRMED'].includes(stage)) {
      return { bg: '#ECFDF5', fg: '#047857', border: '#A7F3D0' };
    }
    if (stage === 'CANCELLATION_DECLINED') {
      return { bg: '#F1F5F9', fg: '#475569', border: '#CBD5E1' };
    }
    return { bg: '#EFF6FF', fg: '#1D4ED8', border: '#BFDBFE' };
  };

  const renderVoiceCard = (msg: ChatMessageView, isLatestMessage: boolean) => {
    const vc = msg.voiceCommand;
    if (!vc) return null;
    const options = vc.options ?? [];
    const robotOptions = options.filter((o) => o.type === 'ROBOT');
    const zoneOptions = options.filter((o) => o.type === 'ZONE');
    const endpointOptions = options.filter((o) => o.type === 'ENDPOINT');
    const selectedLocs = locationSelections[msg.id] ?? msg.selectedOptionIds ?? [];
    const interactiveDisabled = sending || !isLatestMessage;

    const statusPillStyle =
      vc.status === 'ACCEPTED'
        ? { bg: '#ECFDF5', fg: '#047857' }
        : vc.status === 'REJECTED' || vc.status === 'CANCELLATION_FAILED'
        ? { bg: '#FFF1F2', fg: '#BE123C' }
        : { bg: '#FFFBEB', fg: '#B45309' };

    const handleToggle = (optId: string, optType: 'ZONE' | 'ENDPOINT') => {
      setLocationSelections((prev) => ({
        ...prev,
        [msg.id]: toggleLocationSelection(
          prev[msg.id] ?? [],
          optId,
          optType,
          zoneOptions,
          endpointOptions,
        ),
      }));
    };

    return (
      <View style={styles.vcCard}>
        <View style={styles.vcStatusRow}>
          <View style={[styles.vcStatusPill, { backgroundColor: surface(statusPillStyle.bg) }]}>
            <Text style={[styles.vcStatusText, { color: ink(statusPillStyle.fg) }]}>
              {formatVoiceStatusLabel(vc.status, vc.executionState, vc.intent, vi)}
            </Text>
          </View>
          {Boolean(vc.intent) && (
            <Text style={styles.vcMetaText}>
              {vi ? 'Lệnh: ' : 'Action: '}
              <Text style={styles.vcMetaBold}>{formatVoiceIntentLabel(vc.intent, vi)}</Text>
            </Text>
          )}
        </View>

        {vc.resolvedTarget && (
          <Text style={styles.vcMetaText}>
            {vi ? 'Vị trí nhận dạng: ' : 'Destination: '}
            <Text style={styles.vcMetaBold}>
              {vc.resolvedTarget.label || vc.resolvedTarget.name}
            </Text>
            <Text style={styles.vcMetaMuted}>
              {' '}({formatResolvedTargetTypeLabel(vc.resolvedTarget.type, vi)})
            </Text>
          </Text>
        )}

        {Boolean(vc.executionState) && (
          <Text style={styles.vcMetaMuted}>
            {vi ? 'Trạng thái: ' : 'Status: '}
            {formatExecutionStateLabel(vc.executionState, vi)}
          </Text>
        )}

        {vc.intent === 'SPEAK_TEXT' && vc.executionState === 'NOT_DISPATCHED' && isLatestMessage && (
          <View style={styles.speakDraftBox}>
            <Text style={styles.speakDraftTitle}>
              {vi ? 'Nội dung Robot sẽ đọc qua loa' : 'Message Robot will read aloud'}
            </Text>
            <TextInput
              value={speechDrafts[msg.id] ?? vc.speechText ?? ''}
              onChangeText={(txt) => setSpeechDrafts((prev) => ({ ...prev, [msg.id]: txt }))}
              maxLength={200}
              multiline
              editable={!sending}
              placeholder={vi ? 'Nhập lời nhắn...' : 'Type message...'}
              placeholderTextColor={ink(colors.textLight)}
              style={styles.speakDraftInput}
            />
            <View style={styles.speakDraftFooter}>
              <Text style={styles.speakDraftHint}>
                {vi ? 'Tối đa 200 ký tự' : 'Up to 200 chars'}
              </Text>
              <TouchableOpacity
                disabled={sending || !(speechDrafts[msg.id] ?? vc.speechText ?? '').trim()}
                onPress={() =>
                  void dispatchCommand(msg.commandTranscript || vc.speechText || 'nói qua loa', {
                    correlationId: msg.correlationId ?? vc.correlationId ?? undefined,
                    confirmed: true,
                    speechText: speechDrafts[msg.id] ?? vc.speechText ?? '',
                    prepareOnly: true,
                    displayText: vi ? 'Xác nhận phát nội dung qua loa' : 'Confirm speaker message',
                  })
                }
                style={[
                  styles.speakConfirmBtn,
                  (sending || !(speechDrafts[msg.id] ?? vc.speechText ?? '').trim()) && styles.disabledBtn,
                ]}
              >
                <Text style={styles.speakConfirmBtnText}>
                  {vi ? 'Xác nhận phát' : 'Confirm & speak'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {options.length > 0 && isLatestMessage && (
          vc.status === 'NEEDS_CLARIFICATION' &&
          vc.intent !== 'PATROL_LOCATION' &&
          robotOptions.length === 0 ? (
            <View style={styles.optionChipsWrap}>
              {options.map((option) => (
                <TouchableOpacity
                  key={option.id}
                  disabled={interactiveDisabled}
                  onPress={() =>
                    void dispatchCommand(msg.commandTranscript || option.label, {
                      correlationId: msg.correlationId ?? vc.correlationId ?? undefined,
                      selectedOptionId: option.id,
                      prepareOnly: true,
                      displayText: `${vi ? 'Đã chọn' : 'Selected'}: ${
                        option.parentZoneLabel ? `${option.parentZoneLabel} · ` : ''
                      }${option.label}`,
                    })
                  }
                  style={[styles.optionChip, interactiveDisabled && styles.disabledBtn]}
                >
                  <Text style={styles.optionChipText}>
                    {option.parentZoneLabel ? `${option.parentZoneLabel} · ` : ''}
                    {option.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : robotOptions.length > 0 ? (
            <View style={styles.optionChipsWrap}>
              {robotOptions.map((option) => (
                <TouchableOpacity
                  key={option.id}
                  disabled={interactiveDisabled}
                  onPress={() =>
                    void dispatchCommand(msg.commandTranscript || option.label, {
                      correlationId: msg.correlationId ?? vc.correlationId ?? undefined,
                      selectedOptionIds: selectedLocs.length ? selectedLocs : undefined,
                      selectedOptionId: vc.resolvedTarget?.id ?? undefined,
                      robotId: Number(option.id.replace('ROBOT:', '')),
                      confirmed: vc.intent === 'SPEAK_TEXT',
                      speechText:
                        vc.intent === 'SPEAK_TEXT'
                          ? speechDrafts[msg.id] ?? vc.speechText ?? ''
                          : undefined,
                      prepareOnly: true,
                      displayText: `${vi ? 'Đã chọn Robot' : 'Selected Robot'}: ${option.label}`,
                    })
                  }
                  style={[styles.optionChip, interactiveDisabled && styles.disabledBtn]}
                >
                  <Text style={styles.optionChipText}>{option.label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            <View style={styles.multiLocationBox}>
              {zoneOptions.map((zone) => {
                const children = endpointOptions.filter((opt) => opt.parentZoneId === zone.id);
                const zoneSelected = selectedLocs.includes(zone.id);
                return (
                  <View key={zone.id} style={styles.zoneGroupBox}>
                    <TouchableOpacity
                      disabled={interactiveDisabled}
                      onPress={() => handleToggle(zone.id, 'ZONE')}
                      style={[styles.zonePill, zoneSelected && styles.zonePillSelected]}
                    >
                      {zoneSelected && <Check size={13} color={ink("#5B21B6")} />}
                      <Text style={[styles.zonePillText, zoneSelected && styles.zonePillTextSelected]}>
                        {vi ? 'Khu vực' : 'Area'}: {zone.label}
                      </Text>
                    </TouchableOpacity>
                    {children.length > 0 && (
                      <View style={styles.childEndpointWrap}>
                        {children.map((child) => {
                          const childSelected = selectedLocs.includes(child.id);
                          const disabled = interactiveDisabled || zoneSelected;
                          return (
                            <TouchableOpacity
                              key={child.id}
                              disabled={disabled}
                              onPress={() => handleToggle(child.id, 'ENDPOINT')}
                              style={[
                                styles.endpointPill,
                                childSelected && styles.endpointPillSelected,
                                zoneSelected && styles.endpointPillMuted,
                              ]}
                            >
                              {childSelected && <Check size={12} color={ink("#0369A1")} />}
                              <Text
                                style={[
                                  styles.endpointPillText,
                                  childSelected && styles.endpointPillTextSelected,
                                ]}
                              >
                                {child.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    )}
                  </View>
                );
              })}

              {endpointOptions
                .filter(
                  (opt) =>
                    !opt.parentZoneId || !zoneOptions.some((z) => z.id === opt.parentZoneId),
                )
                .map((opt) => {
                  const selected = selectedLocs.includes(opt.id);
                  return (
                    <TouchableOpacity
                      key={opt.id}
                      disabled={interactiveDisabled}
                      onPress={() => handleToggle(opt.id, 'ENDPOINT')}
                      style={[styles.endpointPill, selected && styles.endpointPillSelected]}
                    >
                      {selected && <Check size={12} color={ink("#0369A1")} />}
                      <Text
                        style={[styles.endpointPillText, selected && styles.endpointPillTextSelected]}
                      >
                        {opt.parentZoneLabel ? `${opt.parentZoneLabel} · ` : ''}
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}

              <TouchableOpacity
                disabled={interactiveDisabled || selectedLocs.length === 0}
                onPress={() => {
                  const selectedLabels = [...zoneOptions, ...endpointOptions]
                    .filter((o) => selectedLocs.includes(o.id))
                    .map((o) => o.label)
                    .join(', ');
                  void dispatchCommand(msg.commandTranscript || selectedLabels, {
                    correlationId: msg.correlationId ?? vc.correlationId ?? undefined,
                    selectedOptionIds: selectedLocs,
                    prepareOnly: true,
                    displayText: `${vi ? 'Đã chọn vị trí' : 'Selected'}: ${selectedLabels}`,
                  });
                }}
                style={[
                  styles.continueMultiBtn,
                  (interactiveDisabled || selectedLocs.length === 0) && styles.disabledBtn,
                ]}
              >
                <Text style={styles.continueMultiBtnText}>
                  {vi
                    ? `Tiếp tục với ${selectedLocs.length} lựa chọn`
                    : `Continue (${selectedLocs.length} selected)`}
                </Text>
              </TouchableOpacity>
            </View>
          )
        )}

        {vc.status === 'NEEDS_CONFIRMATION' && isLatestMessage && (
          <TouchableOpacity
            disabled={interactiveDisabled}
            onPress={() =>
              void dispatchCommand(msg.commandTranscript || (vi ? 'xác nhận' : 'confirm'), {
                correlationId: msg.correlationId ?? vc.correlationId ?? undefined,
                confirmed: true,
                prepareOnly: true,
                displayText: vi ? 'Xác nhận yêu cầu' : 'Confirm request',
              })
            }
            style={[styles.confirmCommandBtn, interactiveDisabled && styles.disabledBtn]}
          >
            <CheckCircle2 size={16} color={colors.white} />
            <Text style={styles.confirmCommandText}>{vi ? 'Xác nhận' : 'Confirm'}</Text>
          </TouchableOpacity>
        )}

        {vc.status === 'NEEDS_CANCELLATION_CONFIRMATION' &&
          vc.activeMission &&
          isLatestMessage && (
            <View style={styles.cancelConfirmBox}>
              <Text style={styles.cancelConfirmPrompt}>
                {vi
                  ? `Robot đang thực hiện “${vc.activeMission.name}”. Dừng nhiệm vụ này để chạy lệnh mới?`
                  : `Robot is running “${vc.activeMission.name}”. Stop it to run the new command?`}
              </Text>
              <View style={styles.cancelConfirmActions}>
                <TouchableOpacity
                  disabled={interactiveDisabled}
                  onPress={() =>
                    void dispatchCommand(msg.commandTranscript || '', {
                      correlationId: msg.correlationId ?? vc.correlationId ?? undefined,
                      robotId: vc.activeMission?.robotId,
                      cancelMissionId: vc.activeMission?.id,
                      cancelConfirmed: true,
                      prepareOnly: true,
                      displayText: vi ? 'Đồng ý dừng nhiệm vụ đang chạy' : 'Stop current task',
                    })
                  }
                  style={[styles.cancelYesBtn, interactiveDisabled && styles.disabledBtn]}
                >
                  <Text style={styles.cancelYesText}>
                    {vi ? 'Dừng và tiếp tục' : 'Stop & continue'}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  disabled={interactiveDisabled}
                  onPress={() =>
                    void dispatchCommand(msg.commandTranscript || '', {
                      correlationId: msg.correlationId ?? vc.correlationId ?? undefined,
                      robotId: vc.activeMission?.robotId,
                      cancelMissionId: vc.activeMission?.id,
                      cancelDeclined: true,
                      prepareOnly: true,
                      displayText: vi ? 'Giữ nguyên nhiệm vụ đang chạy' : 'Keep current task',
                    })
                  }
                  style={[styles.cancelNoBtn, interactiveDisabled && styles.disabledBtn]}
                >
                  <Text style={styles.cancelNoText}>
                    {vi ? 'Giữ nguyên' : 'Keep running'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Dedicated Header for Robot Assistant */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={onBack}
            style={styles.headerIconBtn}
            accessibilityLabel={vi ? 'Quay lại' : 'Back'}
          >
            <ArrowLeft size={19} color={ink(colors.text)} />
          </TouchableOpacity>
          {canUseAssistant && (
            <TouchableOpacity
              onPress={openHistoryDrawer}
              style={styles.headerIconBtn}
              accessibilityLabel={vi ? 'Lịch sử hội thoại' : 'Conversation history'}
            >
              <PanelLeft size={19} color={ink(colors.text)} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {activeConversation?.title && messages.length > 0
              ? activeConversation.title
              : vi
              ? 'Trợ lý Robot'
              : 'Robot Assistant'}
          </Text>
          <View style={styles.headerStatusRow}>
            <View
              style={[
                styles.statusDot,
                {
                  backgroundColor: surface(sending
                    ? colors.primary
                    : robotConnected
                    ? colors.success
                    : colors.textLight),
                },
              ]}
            />
            <Text style={styles.headerSub} numberOfLines={1}>
              {house?.house.houseName || (vi ? 'Chưa chọn nhà' : 'No home')} ·{' '}
              {sending
                ? vi
                  ? 'Đang xử lý...'
                  : 'Working...'
                : robotConnected
                ? vi
                  ? 'Sẵn sàng'
                  : 'Ready'
                : vi
                ? 'Ngoại tuyến'
                : 'Offline'}
            </Text>
          </View>
        </View>

        {canUseAssistant ? (
          <View style={styles.headerLeft}>
            <TouchableOpacity
              onPress={() => {
                Keyboard.dismiss();
                void replyVoice.stop();
                setVoiceOpen(true);
              }}
              disabled={isListening || sending || !replyVoice.ready}
              style={[replyVoice.settings.enabled ? styles.newChatBtn : styles.headerIconBtn,
                (isListening || sending || !replyVoice.ready) && styles.disabledBtn]}
              accessibilityRole="button"
              accessibilityLabel={vi ? 'Cài đặt giọng đọc' : 'Voice settings'}
            >
              {replyVoice.settings.enabled ? <Volume2 size={18} color={ink(colors.primary)} /> : <VolumeX size={18} color={ink(colors.textMuted)} />}
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleNewConversation}
              disabled={!houseId || sending}
              style={[styles.newChatBtn, (!houseId || sending) && styles.disabledBtn]}
              accessibilityLabel={vi ? 'Cuộc trò chuyện mới' : 'New chat'}
            >
              <MessageSquarePlus size={18} color={ink(colors.primary)} />
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.headerIconBtn} />
        )}
      </View>

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior="padding"
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : (StatusBar.currentHeight ?? 24)}
      >
        {!houseId ? (
          <View style={styles.centerEmpty}>
            <Bot size={36} color={ink(colors.textLight)} />
            <Text style={styles.emptyTitle}>
              {vi ? 'Bạn chưa kết nối ngôi nhà nào' : 'No Home Selected'}
            </Text>
            <Text style={styles.emptySub}>
              {vi
                ? 'Hãy tham gia một ngôi nhà để ra lệnh cho Robot.'
                : 'Join a home to give commands to your robot.'}
            </Text>
          </View>
        ) : !canUseAssistant ? (
          <View style={{ padding: 16 }}>
            <HouseAccessNotice
              state={robotCommandAccess}
              vi={vi}
              message={featureAccessMessage('robotCommand', robotCommandAccess, vi)}
              onRetry={onRetryAccess}
            />
          </View>
        ) : (
          <ScrollView
            ref={scrollRef}
            style={styles.flexOne}
            contentContainerStyle={styles.chatContent}
            onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
            keyboardShouldPersistTaps="handled"
          >
            {messages.length === 0 ? (
              <View style={styles.welcomeWrap}>
                <View style={styles.welcomeIcon}>
                  <Sparkles size={26} color={ink(colors.primary)} />
                </View>
                <Text style={styles.welcomeTitle}>
                  {vi ? 'Tôi có thể giúp gì cho ngôi nhà của bạn?' : 'How can I help around your home?'}
                </Text>
                <Text style={styles.welcomeSub}>
                  {vi
                    ? 'Nhập yêu cầu tự nhiên để điều Robot tuần tra, kiểm tra phòng, về trạm sạc hoặc phát loa.'
                    : 'Type a natural command to send your robot to a room, dock, or speak on its speaker.'}
                </Text>

                <View style={styles.promptGrid}>
                  {quickPrompts.map((p) => (
                    <TouchableOpacity
                      key={p}
                      disabled={sending}
                      onPress={() => void dispatchCommand(p)}
                      style={styles.promptChip}
                    >
                      <Text style={styles.promptChipText}>{p}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ) : (
              messages.map((msg, idx) => {
                const isUser = msg.sender === 'USER';
                const dayKey = getLocalDayKey(msg.createdAt);
                const prevDayKey = idx > 0 ? getLocalDayKey(messages[idx - 1].createdAt) : '';
                const dayDivider =
                  dayKey && dayKey !== prevDayKey ? formatDayDividerLabel(msg.createdAt, vi) : '';
                const isLatestMessage = idx === messages.length - 1;
                const playbackId = msg.playbackId ?? msg.id;
                const playing = replyVoice.playing === playbackId;
                const badge = msg.commandStage ? stageBadgeStyle(msg.commandStage) : null;

                return (
                  <React.Fragment key={`${msg.id}-${msg.createdAt}`}>
                    {Boolean(dayDivider) && (
                      <View style={styles.dayDividerWrap}>
                        <View style={styles.dayDividerPill}>
                          <Text style={styles.dayDividerText}>{dayDivider}</Text>
                        </View>
                      </View>
                    )}

                    <View
                      style={[
                        styles.bubbleRow,
                        isUser ? styles.bubbleRowUser : styles.bubbleRowBot,
                      ]}
                    >
                      {!isUser && (
                        <View style={styles.botAvatar}>
                          <Bot size={15} color={ink(colors.primary)} />
                        </View>
                      )}
                      <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleBot]}>
                        <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>
                          {msg.text}
                        </Text>

                        {Boolean(msg.commandStage && badge) && (
                          <View
                            style={[
                              styles.stageBadge,
                              { backgroundColor: surface(badge!.bg), borderColor: edge(badge!.border) },
                            ]}
                          >
                            <Text style={[styles.stageBadgeText, { color: ink(badge!.fg) }]}>
                              {formatCommandStageLabel(msg.commandStage!, vi)}
                            </Text>
                          </View>
                        )}

                        {!msg.commandStage && Boolean(msg.controlStatus) && (
                          <View style={styles.neutralStageBadge}>
                            <Text style={styles.neutralStageBadgeText}>
                              {formatControlStatusLabel(msg.controlStatus!, vi)}
                            </Text>
                          </View>
                        )}

                        {!isUser && renderVoiceCard(msg, isLatestMessage)}

                        {Boolean(msg.commandError && msg.commandError !== msg.text) && (
                          <Text style={styles.commandErrorText}>
                            {vi ? 'Lỗi gửi lệnh: ' : 'Command error: '}
                            {msg.commandError}
                          </Text>
                        )}

                        <View style={styles.bubbleMetaFooter}>
                          {!isUser && !(sending && isLatestMessage && processingLabel) && (
                            <TouchableOpacity
                              style={styles.replayBtn}
                              hitSlop={6}
                              disabled={isListening}
                              accessibilityRole="button"
                              accessibilityLabel={playing ? (vi ? 'Dừng đọc' : 'Stop reading') : (vi ? 'Nghe câu trả lời' : 'Play reply')}
                              onPress={() => playing ? void replyVoice.stop() : void replyVoice.read(playbackId, msg.text, true)}
                            >
                              {playing ? <Square size={12} fill={colors.primary} color={ink(colors.primary)} />
                                : <Volume2 size={15} color={ink(isListening ? colors.textLight : colors.primary)} />}
                              <Text style={[styles.replayLabel, isListening && styles.disabledBtn]}>
                                {playing ? (vi ? 'Dừng đọc' : 'Stop') : (vi ? 'Nghe lại' : 'Listen')}
                              </Text>
                            </TouchableOpacity>
                          )}
                          {msg.inputType === 'VOICE' && (
                            <View style={styles.voiceOriginTag}>
                              <Mic size={10} color={ink(isUser ? '#E0F2FE' : '#0284C7')} />
                              <Text
                                style={[
                                  styles.voiceOriginText,
                                  isUser && { color: ink('#E0F2FE') },
                                ]}
                              >
                                {vi ? 'Giọng nói' : 'Voice'}
                              </Text>
                            </View>
                          )}
                          <Text style={[styles.bubbleTime, isUser && styles.bubbleTimeUser]}>
                            {formatSmartMessageTime(msg.createdAt, vi)}
                          </Text>
                        </View>
                      </View>
                    </View>
                  </React.Fragment>
                );
              })
            )}

            {sending && !!processingLabel && (
              <View style={[styles.bubbleRow, styles.bubbleRowBot]}>
                <View style={styles.botAvatar}>
                  <Bot size={15} color={ink(colors.primary)} />
                </View>
                <View style={[styles.bubble, styles.bubbleBot, styles.typingBubble]}>
                  <ActivityIndicator size="small" color={ink(colors.primary)} />
                  <Text style={styles.typingText}>
                    {processingLabel || (vi ? 'Đang xử lý yêu cầu...' : 'Processing...')}
                  </Text>
                </View>
              </View>
            )}
          </ScrollView>
        )}

        {/* Voice Status & Composer Bar */}
        {canUseAssistant && (
          <View style={styles.composerContainer}>
            {(isListening || Boolean(speechNotice)) && (
              <View
                style={[
                  styles.speechBanner,
                  speechError ? styles.speechBannerError : styles.speechBannerActive,
                ]}
              >
                <View
                  style={[
                    styles.speechDot,
                    { backgroundColor: speechError ? '#DC2626' : '#EF4444' },
                  ]}
                />
                <Text
                  style={[
                    styles.speechBannerText,
                    speechError && { color: ink('#991B1B') },
                  ]}
                >
                  {speechNotice}
                </Text>
                {micPermissionBlocked && (
                  <TouchableOpacity
                    onPress={() => void Linking.openSettings()}
                    style={styles.speechSettingsBtn}
                  >
                    <Text style={styles.speechSettingsBtnText}>
                      {vi ? 'Cài đặt' : 'Settings'}
                    </Text>
                  </TouchableOpacity>
                )}
                {!isListening && (
                  <TouchableOpacity
                    onPress={() => {
                      speechErrorRef.current = false;
                      setSpeechNotice('');
                      setSpeechError(false);
                      setMicPermissionBlocked(false);
                    }}
                    style={styles.speechDismissBtn}
                    accessibilityLabel={vi ? 'Đóng thông báo' : 'Dismiss'}
                  >
                    <X size={14} color={ink(speechError ? '#991B1B' : '#475569')} />
                  </TouchableOpacity>
                )}
              </View>
            )}

            <View style={styles.composerBar}>
              <TouchableOpacity
                disabled={!houseId || sending}
                onPress={() => void handleToggleMic()}
                style={[
                  styles.micBtn,
                  isListening && styles.micBtnListening,
                  (!houseId || sending) && styles.disabledBtn,
                ]}
                accessibilityLabel={
                  isListening
                    ? vi
                      ? 'Dừng ghi âm'
                      : 'Stop listening'
                    : vi
                    ? 'Nói lệnh bằng micro'
                    : 'Speak command'
                }
              >
                {isListening ? (
                  <MicOff size={18} color={colors.white} />
                ) : (
                  <Mic size={18} color={ink("#0284C7")} />
                )}
              </TouchableOpacity>
              <TextInput
                ref={composerRef}
                value={inputText}
                onChangeText={(txt) => {
                  if (!txt.trim()) voiceDraft.current = false;
                  setInputText(txt);
                  if (isListening) voiceDraftBaseRef.current = txt;
                }}
                editable={!sending && Boolean(houseId)}
                placeholder={
                  isListening
                    ? vi
                      ? 'Đang nghe giọng nói của bạn...'
                      : 'Listening...'
                    : vi
                    ? 'Ví dụ: Tuần tra phòng khách, về trạm sạc...'
                    : 'Example: Patrol living room, dock...'
                }
                placeholderTextColor={ink(colors.textLight)}
                style={styles.composerInput}
                multiline
                maxLength={500}
              />
              <TouchableOpacity
                disabled={!houseId || sending || !inputText.trim()}
                onPress={() => {
                  void dispatchCommand(inputText, undefined, voiceDraft.current ? 'VOICE' : 'TEXT');
                }}
                style={[
                  styles.sendBtn,
                  (!houseId || sending || !inputText.trim()) && styles.disabledBtn,
                ]}
                accessibilityLabel={vi ? 'Gửi lệnh' : 'Send'}
              >
                {sending ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Send size={18} color={colors.white} />
                )}
              </TouchableOpacity>
            </View>
          </View>
        )}
      </KeyboardAvoidingView>

      {voiceOpen && canUseAssistant && (
        <VoiceSheet vi={vi} voice={replyVoice} onClose={() => setVoiceOpen(false)} />
      )}

      {/* Left History Drawer (Max 7 -> Show More button disappears +10 -> Infinite Scroll) */}
      <Modal
        visible={historyOpen}
        transparent
        animationType="fade"
        onRequestClose={closeHistoryDrawer}
      >
        <View style={styles.drawerBackdrop}>
          <View style={styles.drawerPanel}>
            <View style={styles.drawerHeader}>
              <Text style={styles.drawerTitle}>
                {vi ? 'Lịch sử trò chuyện' : 'Chat History'}
              </Text>
              <TouchableOpacity onPress={closeHistoryDrawer} style={styles.headerIconBtn}>
                <X size={18} color={ink(colors.text)} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={handleNewConversation}
              disabled={sending}
              style={[styles.drawerNewBtn, sending && styles.disabledBtn]}
            >
              <MessageSquarePlus size={16} color={colors.white} />
              <Text style={styles.drawerNewText}>
                {vi ? 'Đoạn hội thoại mới' : 'New Conversation'}
              </Text>
            </TouchableOpacity>

            <View style={styles.drawerSearchWrap}>
              <Search size={15} color={ink(colors.textLight)} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={vi ? 'Tìm cuộc trò chuyện...' : 'Search conversations...'}
                placeholderTextColor={ink(colors.textLight)}
                style={styles.drawerSearchInput}
              />
              {Boolean(searchQuery) && (
                <TouchableOpacity onPress={() => setSearchQuery('')} style={styles.clearSearchBtn}>
                  <X size={14} color={ink(colors.textMuted)} />
                </TouchableOpacity>
              )}
            </View>

            <FlatList
              data={historyState === 'error' ? [] : historyPagination.items}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={styles.drawerListContent}
              onEndReached={handleLoadMoreOnScroll}
              onEndReachedThreshold={0.2}
              ListEmptyComponent={
                historyState === 'loading' ? (
                  <ActivityIndicator color={ink(colors.primary)} />
                ) : historyState === 'error' ? (
                  <Text style={styles.drawerEmpty}>
                    {vi ? 'Chưa tải được lịch sử. Hãy mở lại sau.' : 'Could not load your chats. Please try again later.'}
                  </Text>
                ) : <Text style={styles.drawerEmpty}>
                  {searchQuery.trim()
                    ? vi
                      ? 'Không tìm thấy cuộc trò chuyện nào.'
                      : 'No matching conversations.'
                    : vi
                    ? 'Chưa có đoạn hội thoại nào.'
                    : 'No conversations yet.'}
                </Text>
              }
              renderItem={({ item }) => {
                const isActive = activeConversation?.id === item.id;
                const isOpening = loadingConvId === item.id;
                const isDeleting = deletingConvId === item.id;
                return (
                  <View style={[styles.historyRow, isActive && styles.historyRowActive]}>
                    <TouchableOpacity
                      style={styles.historyRowBody}
                      disabled={isOpening || isDeleting || sending}
                      onPress={() => void handleSelectConversation(item)}
                    >
                      <Text
                        style={[styles.historyTitle, isActive && styles.historyTitleActive]}
                        numberOfLines={1}
                      >
                        {item.title || (vi ? 'Cuộc trò chuyện' : 'Conversation')}
                      </Text>
                      {!!item.lastMessage && (
                        <Text style={styles.historyPreview} numberOfLines={1}>
                          {item.lastMessage}
                        </Text>
                      )}
                      <Text style={styles.historyTime}>{formatDateTime(item.updatedAt, vi)}</Text>
                    </TouchableOpacity>

                    {isOpening ? (
                      <ActivityIndicator
                        size="small"
                        color={ink(colors.primary)}
                        style={{ marginRight: 6 }}
                      />
                    ) : (
                      <TouchableOpacity
                        disabled={isDeleting || sending}
                        onPress={() => setPendingDeleteConv(item)}
                        style={styles.historyDeleteBtn}
                        accessibilityLabel={vi ? 'Xóa cuộc trò chuyện' : 'Delete conversation'}
                      >
                        {isDeleting ? (
                          <ActivityIndicator size="small" color={ink(colors.danger)} />
                        ) : (
                          <Trash2 size={15} color={ink(colors.textLight)} />
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                );
              }}
              ListFooterComponent={
                <View style={styles.drawerFooter}>
                  {historyPagination.canShowMoreButton && (
                    <TouchableOpacity
                      onPress={handleClickShowMore}
                      style={styles.showMoreBtn}
                      activeOpacity={0.85}
                    >
                      <Text style={styles.showMoreText}>{vi ? 'Xem thêm' : 'Show more'}</Text>
                    </TouchableOpacity>
                  )}
                  {loadingMoreHistory && (
                    <View style={styles.loadingMoreRow}>
                      <ActivityIndicator size="small" color={ink(colors.primary)} />
                      <Text style={styles.loadingMoreText}>
                        {vi ? 'Đang tải thêm...' : 'Loading more...'}
                      </Text>
                    </View>
                  )}
                </View>
              }
            />
          </View>
          <TouchableOpacity
            style={styles.drawerScrim}
            activeOpacity={1}
            onPress={closeHistoryDrawer}
          />
        </View>
      </Modal>

      {/* Delete Conversation Confirmation Modal */}
      <Modal
        visible={Boolean(pendingDeleteConv)}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (deletingConvId === null) setPendingDeleteConv(null);
        }}
      >
        <View style={styles.confirmModalBackdrop}>
          <View style={styles.confirmModalCard}>
            <View style={styles.confirmModalHeader}>
              <View style={styles.confirmDeleteIcon}>
                <AlertTriangle size={20} color={ink("#DC2626")} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.confirmModalTitle}>
                  {vi ? 'Xác nhận xóa cuộc trò chuyện' : 'Delete Conversation'}
                </Text>
                <Text style={styles.confirmModalBody}>
                  {vi
                    ? `Bạn có chắc muốn xóa “${pendingDeleteConv?.title || ''}”? Toàn bộ nội dung trong cuộc trò chuyện này sẽ bị xóa vĩnh viễn.`
                    : `Delete “${pendingDeleteConv?.title || ''}”? All messages in this conversation will be permanently removed.`}
                </Text>
              </View>
            </View>
            <View style={styles.confirmModalActions}>
              <TouchableOpacity
                disabled={deletingConvId !== null}
                onPress={() => setPendingDeleteConv(null)}
                style={[styles.modalCancelBtn, deletingConvId !== null && styles.disabledBtn]}
              >
                <Text style={styles.modalCancelBtnText}>{vi ? 'Hủy' : 'Cancel'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={deletingConvId !== null}
                onPress={() => void handleConfirmDeleteConversation()}
                style={[styles.modalDeleteBtn, deletingConvId !== null && styles.disabledBtn]}
              >
                {deletingConvId !== null ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Text style={styles.modalDeleteBtnText}>
                    {vi ? 'Xóa cuộc trò chuyện' : 'Delete'}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const lightStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  flexOne: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 6,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 15.5, fontWeight: '800', color: colors.text },
  headerStatusRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  headerSub: { flexShrink: 1, fontSize: 11, fontWeight: '600', color: colors.textMuted },
  newChatBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: { opacity: 0.5 },
  centerEmpty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.text },
  emptySub: { fontSize: 13, color: colors.textMuted, textAlign: 'center', lineHeight: 19 },
  chatContent: { padding: 14, gap: 12, flexGrow: 1 },
  welcomeWrap: {
    marginTop: 28,
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 10,
  },
  welcomeIcon: {
    width: 56,
    height: 56,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  welcomeTitle: { fontSize: 18, fontWeight: '800', color: colors.text, textAlign: 'center' },
  welcomeSub: { fontSize: 13, color: colors.textMuted, textAlign: 'center', lineHeight: 19 },
  promptGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
  },
  promptChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.pill,
    ...cardShadow,
  },
  promptChipText: { fontSize: 12.5, fontWeight: '700', color: colors.primaryDark },
  dayDividerWrap: { alignItems: 'center', paddingVertical: 4 },
  dayDividerPill: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 12,
    paddingVertical: 3,
    borderRadius: 999,
  },
  dayDividerText: { fontSize: 10.5, fontWeight: '700', color: '#64748B' },
  bubbleRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  bubbleRowUser: { justifyContent: 'flex-end' },
  bubbleRowBot: { justifyContent: 'flex-start' },
  botAvatar: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubble: {
    maxWidth: '84%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 6,
  },
  bubbleUser: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleBot: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  bubbleText: { fontSize: 13.5, color: colors.text, lineHeight: 19.5 },
  bubbleTextUser: { color: colors.white },
  stageBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
    borderWidth: 1,
  },
  stageBadgeText: { fontSize: 10.5, fontWeight: '700' },
  neutralStageBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2.5,
    borderRadius: 999,
  },
  neutralStageBadgeText: { fontSize: 10.5, fontWeight: '700', color: '#475569' },
  vcCard: {
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 6,
  },
  vcStatusRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  vcStatusPill: { paddingHorizontal: 8, paddingVertical: 2.5, borderRadius: 999 },
  vcStatusText: { fontSize: 11, fontWeight: '800' },
  vcMetaText: { fontSize: 12, color: '#475569' },
  vcMetaBold: { fontWeight: '700', color: '#0F172A' },
  vcMetaMuted: { fontSize: 11.5, color: '#64748B' },
  speakDraftBox: {
    backgroundColor: '#F5F3FF',
    borderColor: '#DDD6FE',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    gap: 8,
    marginTop: 2,
  },
  speakDraftTitle: { fontSize: 12, fontWeight: '700', color: '#4C1D95' },
  speakDraftInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
    minHeight: 54,
    textAlignVertical: 'top',
  },
  speakDraftFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  speakDraftHint: { fontSize: 10.5, color: '#64748B' },
  speakConfirmBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  speakConfirmBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  optionChipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 2 },
  optionChip: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  optionChipText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  multiLocationBox: { gap: 8, marginTop: 2 },
  zoneGroupBox: { gap: 6 },
  zonePill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: '#F5F3FF',
    borderWidth: 1,
    borderColor: '#DDD6FE',
  },
  zonePillSelected: {
    backgroundColor: '#EDE9FE',
    borderColor: '#8B5CF6',
  },
  zonePillText: { fontSize: 12, fontWeight: '700', color: '#5B21B6' },
  zonePillTextSelected: { color: '#4C1D95' },
  childEndpointWrap: {
    marginLeft: 10,
    paddingLeft: 10,
    borderLeftWidth: 2,
    borderLeftColor: '#E2E8F0',
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  endpointPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 9,
    backgroundColor: '#F0F9FF',
    borderWidth: 1,
    borderColor: '#BAE6FD',
  },
  endpointPillSelected: {
    backgroundColor: '#E0F2FE',
    borderColor: '#0284C7',
  },
  endpointPillMuted: { opacity: 0.45 },
  endpointPillText: { fontSize: 11.5, fontWeight: '600', color: '#0369A1' },
  endpointPillTextSelected: { fontWeight: '700', color: '#0C4A6E' },
  continueMultiBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#0284C7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginTop: 2,
  },
  continueMultiBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  confirmCommandBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 9,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 2,
  },
  confirmCommandText: { fontSize: 12.5, fontWeight: '700', color: colors.white },
  cancelConfirmBox: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 12,
    padding: 10,
    gap: 8,
    marginTop: 2,
  },
  cancelConfirmPrompt: { fontSize: 12, fontWeight: '600', color: '#78350F', lineHeight: 17 },
  cancelConfirmActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cancelYesBtn: {
    backgroundColor: '#D97706',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },
  cancelYesText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  cancelNoBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },
  cancelNoText: { fontSize: 12, fontWeight: '700', color: '#334155' },
  commandErrorText: {
    marginTop: 4,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: '#FFE4E6',
    fontSize: 11.5,
    fontWeight: '600',
    color: '#BE123C',
  },
  replayBtn: {flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 30, marginRight: 'auto'},
  replayLabel: {fontSize: 11.5, color: colors.primary, fontWeight: '600'},
  bubbleMetaFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  voiceOriginTag: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  voiceOriginText: { fontSize: 10, fontWeight: '700', color: '#0284C7' },
  bubbleTime: { fontSize: 10, color: colors.textLight },
  bubbleTimeUser: { color: 'rgba(255,255,255,0.8)' },
  typingBubble: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typingText: { fontSize: 12.5, color: colors.textMuted, fontWeight: '600' },
  composerContainer: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  speechBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderBottomWidth: 1,
  },
  speechBannerActive: {
    backgroundColor: '#EFF6FF',
    borderBottomColor: '#DBEAFE',
  },
  speechBannerError: {
    backgroundColor: '#FEF2F2',
    borderBottomColor: '#FECACA',
  },
  speechDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  speechBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: '#1E40AF',
  },
  speechSettingsBtn: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#FEE2E2',
  },
  speechSettingsBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#991B1B',
  },
  speechDismissBtn: {
    padding: 3,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  micBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#E0F2FE',
    borderWidth: 1,
    borderColor: '#BAE6FD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  micBtnListening: {
    backgroundColor: '#DC2626',
    borderColor: '#B91C1C',
  },
  composerInput: {
    flex: 1,
    minHeight: 42,
    maxHeight: 110,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: colors.text,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerBackdrop: {
    flex: 1,
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  drawerPanel: {
    width: '82%',
    maxWidth: 340,
    backgroundColor: colors.surface,
    height: '100%',
    paddingTop: Platform.OS === 'ios' ? 50 : 18,
    paddingHorizontal: 14,
    paddingBottom: 20,
    gap: 10,
  },
  drawerScrim: { flex: 1 },
  drawerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  drawerTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  drawerNewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 11,
  },
  drawerNewText: { fontSize: 13.5, fontWeight: '700', color: colors.white },
  drawerSearchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    height: 38,
  },
  drawerSearchInput: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
    paddingVertical: 0,
  },
  clearSearchBtn: { padding: 4 },
  drawerListContent: { gap: 8, paddingBottom: 20 },
  drawerEmpty: { fontSize: 13, color: colors.textMuted, textAlign: 'center', marginTop: 24 },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.md,
    padding: 11,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  historyRowActive: {
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  historyRowBody: { flex: 1, gap: 2 },
  historyTitle: { fontSize: 13.5, fontWeight: '700', color: colors.text },
  historyTitleActive: { color: colors.primaryDark },
  historyPreview: { fontSize: 11.5, color: colors.textMuted },
  historyTime: { fontSize: 10.5, color: colors.textLight, marginTop: 2 },
  historyDeleteBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drawerFooter: { paddingVertical: 10, alignItems: 'center' },
  showMoreBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: radius.pill,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  showMoreText: { fontSize: 12.5, fontWeight: '700', color: colors.text },
  loadingMoreRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 6 },
  loadingMoreText: { fontSize: 12, color: colors.textMuted, fontWeight: '600' },
  confirmModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  confirmModalCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.surface,
    borderRadius: 20,
    padding: 18,
    gap: 16,
    ...cardShadow,
  },
  confirmModalHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  confirmDeleteIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#FFF1F2',
    borderWidth: 1,
    borderColor: '#FECDD3',
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmModalTitle: { fontSize: 15.5, fontWeight: '800', color: colors.text },
  confirmModalBody: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  confirmModalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalCancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  modalCancelBtnText: { fontSize: 13, fontWeight: '700', color: colors.text },
  modalDeleteBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 11,
    backgroundColor: '#DC2626',
    minWidth: 96,
    alignItems: 'center',
  },
  modalDeleteBtnText: { fontSize: 13, fontWeight: '700', color: colors.white },
});
