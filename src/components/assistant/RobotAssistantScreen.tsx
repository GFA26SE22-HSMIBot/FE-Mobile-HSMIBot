import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ArrowLeft,
  Bot,
  CheckCircle2,
  MessageSquarePlus,
  PanelLeft,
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
  sliceConversationHistory,
  VoiceCommandOption,
} from '../../services/assistantApi';
import { colors, cardShadow, radius } from '../../theme/tokens';
import { formatDateTime, formatTimeOnly } from '../../utils/dateTime';
import { toast } from '../common/ToastHost';
import { describeMissionError } from '../missions/missionDisplay';

function formatAssistantReply(raw: string, vi: boolean): string {
  const cleaned = raw
    .replace(/\(\s*(?:x\s*=\s*)?-?\d+(?:\.\d+)?\s*,\s*(?:y\s*=\s*)?-?\d+(?:\.\d+)?(?:\s*m)?\s*\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  const mapped = describeMissionError(cleaned, vi);
  return mapped || cleaned;
}

interface RobotAssistantScreenProps {
  house: HouseDetail | null;
  robotConnected: boolean;
  robotCommandAccess: AccessState;
  onRetryAccess: () => void;
  lang: 'vi' | 'en';
  onBack: () => void;
}

interface PendingInteraction {
  transcript: string;
  intent?: string | null;
  needsConfirmation?: boolean;
  options: VoiceCommandOption[];
}

export const RobotAssistantScreen: React.FC<RobotAssistantScreenProps> = ({
  house,
  robotConnected,
  robotCommandAccess,
  onRetryAccess,
  lang,
  onBack,
}) => {
  const vi = lang === 'vi';
  const houseId = house?.house.houseId ?? null;
  const canUseAssistant = robotCommandAccess === 'allowed';

  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [activeConversation, setActiveConversation] = useState<ConversationDetail | null>(null);
  const [messages, setMessages] = useState<ConversationMessage[]>([]);
  const [pending, setPending] = useState<PendingInteraction | null>(null);

  const [bootstrapping, setBootstrapping] = useState(true);
  const [creatingNew, setCreatingNew] = useState(false);
  const [sending, setSending] = useState(false);
  const [loadingConvId, setLoadingConvId] = useState<number | null>(null);
  const [deletingConvId, setDeletingConvId] = useState<number | null>(null);
  const [inputText, setInputText] = useState('');

  // History drawer state (7 -> button disappears +10 -> infinite scroll)
  const [historyOpen, setHistoryOpen] = useState(false);
  const [visibleCount, setVisibleCount] = useState(INITIAL_HISTORY_LIMIT);
  const [hasClickedShowMore, setHasClickedShowMore] = useState(false);
  const [loadingMoreHistory, setLoadingMoreHistory] = useState(false);

  const scrollRef = useRef<any>(null);
  const loadMoreTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (loadMoreTimerRef.current) clearTimeout(loadMoreTimerRef.current);
    };
  }, []);

  const refreshHistoryList = useCallback(async () => {
    if (!houseId) return;
    const list = await assistantApi.listConversations(houseId).catch(() => null);
    if (list) setConversations(list);
  }, [houseId]);

  useEffect(() => {
    if (!houseId || !canUseAssistant) {
      setConversations([]);
      setActiveConversation(null);
      setMessages([]);
      setPending(null);
      setBootstrapping(false);
      return;
    }
    const controller = new AbortController();
    setBootstrapping(true);
    assistantApi
      .bootstrap(houseId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setConversations(res.conversations || []);
        setActiveConversation(res.activeConversation);
        setMessages(res.activeConversation?.messages || []);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setConversations([]);
          if (isHousePolicyDenied(err)) {
            onRetryAccess();
          }
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setBootstrapping(false);
      });
    return () => controller.abort();
  }, [canUseAssistant, houseId, onRetryAccess]);

  const openHistoryDrawer = () => {
    setVisibleCount(INITIAL_HISTORY_LIMIT);
    setHasClickedShowMore(false);
    setLoadingMoreHistory(false);
    setHistoryOpen(true);
    void refreshHistoryList();
  };

  const historyPagination = useMemo(
    () => sliceConversationHistory(conversations, visibleCount, hasClickedShowMore),
    [conversations, visibleCount, hasClickedShowMore],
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
      setVisibleCount((prev) => prev + HISTORY_PAGE_INCREMENT);
      setLoadingMoreHistory(false);
    }, 220);
  };

  const handleNewConversation = async () => {
    if (!houseId || creatingNew) return;
    setCreatingNew(true);
    setPending(null);
    try {
      const created = await assistantApi.createConversation(
        houseId,
        vi ? 'Cuộc trò chuyện mới' : 'New chat',
      );
      setActiveConversation(created);
      setMessages(created.messages || []);
      setHistoryOpen(false);
      void refreshHistoryList();
    } catch (err: any) {
      const denied = isHousePolicyDenied(err);
      const msg = denied
        ? featureAccessMessage('robotCommand', 'denied', vi)
        : describeMissionError(err?.message, vi) || (vi ? 'Chưa tạo được hội thoại mới.' : 'Could not create conversation.');
      if (denied) {
        toast.warning(msg, vi ? 'Trợ lý Robot' : 'Assistant');
        onRetryAccess();
      } else {
        toast.error(msg, vi ? 'Trợ lý Robot' : 'Assistant');
      }
    } finally {
      setCreatingNew(false);
    }
  };

  const handleSelectConversation = async (item: ConversationSummary) => {
    if (!houseId || loadingConvId === item.id) return;
    setLoadingConvId(item.id);
    setPending(null);
    try {
      const detail = await assistantApi.getConversation(houseId, item.id);
      setActiveConversation(detail);
      setMessages(detail.messages || []);
      setHistoryOpen(false);
    } catch (err: any) {
      const denied = isHousePolicyDenied(err);
      const msg = denied
        ? featureAccessMessage('robotCommand', 'denied', vi)
        : describeMissionError(err?.message, vi) || (vi ? 'Không mở được hội thoại.' : 'Cannot open conversation.');
      if (denied) {
        toast.warning(msg, vi ? 'Trợ lý Robot' : 'Assistant');
        onRetryAccess();
      } else {
        toast.error(msg, vi ? 'Lỗi' : 'Error');
      }
    } finally {
      setLoadingConvId(null);
    }
  };

  const handleDeleteConversation = async (convId: number) => {
    if (!houseId || deletingConvId === convId) return;
    setDeletingConvId(convId);
    try {
      await assistantApi.deleteConversation(houseId, convId);
      setConversations((prev) => prev.filter((c) => c.id !== convId));
      if (activeConversation?.id === convId) {
        setActiveConversation(null);
        setMessages([]);
        setPending(null);
      }
      toast.info(vi ? 'Đã xóa cuộc trò chuyện.' : 'Conversation deleted.', vi ? 'Trợ lý' : 'Assistant');
    } catch (err: any) {
      const denied = isHousePolicyDenied(err);
      const msg = denied
        ? featureAccessMessage('robotCommand', 'denied', vi)
        : describeMissionError(err?.message, vi) || (vi ? 'Chưa xóa được hội thoại.' : 'Delete failed.');
      if (denied) {
        toast.warning(msg, vi ? 'Trợ lý Robot' : 'Assistant');
        onRetryAccess();
      } else {
        toast.error(msg, vi ? 'Lỗi' : 'Error');
      }
    } finally {
      setDeletingConvId(null);
    }
  };

  const dispatchCommand = async (
    rawText: string,
    opts?: { confirmed?: boolean; selectedOptionId?: string },
  ) => {
    const trimmed = rawText.trim();
    if (!houseId || !trimmed || sending) return;

    setSending(true);
    setPending(null);

    const tempUserMsg: ConversationMessage = {
      id: Date.now(),
      sender: 'USER',
      text: trimmed,
      createdAt: new Date().toISOString(),
    };
    if (!opts?.confirmed) {
      setMessages((prev) => [...prev, tempUserMsg]);
      setInputText('');
    }

    let convId = activeConversation?.id ?? null;
    try {
      if (!convId) {
        const created = await assistantApi.createConversation(houseId, trimmed.slice(0, 42));
        convId = created.id;
        setActiveConversation(created);
      }

      if (!opts?.confirmed) {
        await assistantApi
          .appendMessage(houseId, convId, { sender: 'USER', text: trimmed, inputType: 'TEXT' })
          .catch(() => null);
      }

      const result = await assistantApi.sendCommand(houseId, {
        transcript: trimmed,
        confirmed: opts?.confirmed,
        selectedOptionId: opts?.selectedOptionId,
      });

      const rawBotReplyText =
        result.message ||
        (result.resolvedTarget
          ? vi
            ? `Đã hiểu yêu cầu tới ${result.resolvedTarget.name}.`
            : `Understood command for ${result.resolvedTarget.name}.`
          : vi
          ? 'Đã tiếp nhận yêu cầu.'
          : 'Command received.');
      const botReplyText = formatAssistantReply(rawBotReplyText, vi);

      const botMsg: ConversationMessage = {
        id: Date.now() + 1,
        sender: 'BOT',
        text: botReplyText,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, botMsg]);

      await assistantApi
        .appendMessage(houseId, convId, {
          sender: 'BOT',
          text: botReplyText,
          inputType: 'TEXT',
          metadata: { status: result.status, intent: result.intent ?? null },
        })
        .catch(() => null);

      if (result.status === 'NEEDS_CLARIFICATION' && result.options?.length > 0) {
        setPending({ transcript: trimmed, intent: result.intent, options: result.options });
      } else if (result.status === 'NEEDS_CONFIRMATION') {
        setPending({ transcript: trimmed, intent: result.intent, needsConfirmation: true, options: [] });
      }

      void refreshHistoryList();
    } catch (err: any) {
      const denied = isHousePolicyDenied(err);
      const errMsg = denied
        ? featureAccessMessage('robotCommand', 'denied', vi)
        : describeMissionError(err?.message, vi) || (vi ? 'Chưa gửi được yêu cầu tới Robot.' : 'Could not send command.');
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 2,
          sender: 'BOT',
          text: errMsg,
          createdAt: new Date().toISOString(),
        },
      ]);
      if (denied) {
        toast.warning(errMsg, vi ? 'Trợ lý Robot' : 'Assistant');
        onRetryAccess();
      } else {
        toast.error(errMsg, vi ? 'Trợ lý Robot' : 'Assistant');
      }
    } finally {
      setSending(false);
    }
  };

  const quickPrompts = vi
    ? ['Đi kiểm tra phòng khách', 'Tuần tra nhà bếp', 'Quay về trạm sạc']
    : ['Check the living room', 'Patrol the kitchen', 'Return to dock'];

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
            <ArrowLeft size={19} color={colors.text} />
          </TouchableOpacity>
          {canUseAssistant && (
            <TouchableOpacity
              onPress={openHistoryDrawer}
              style={styles.headerIconBtn}
              accessibilityLabel={vi ? 'Lịch sử hội thoại' : 'Conversation history'}
            >
              <PanelLeft size={19} color={colors.text} />
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {vi ? 'Trợ lý Robot' : 'Robot Assistant'}
          </Text>
          <View style={styles.headerStatusRow}>
            <View
              style={[
                styles.statusDot,
                { backgroundColor: robotConnected ? colors.success : colors.textLight },
              ]}
            />
            <Text style={styles.headerSub} numberOfLines={1}>
              {house?.house.houseName || (vi ? 'Chưa chọn nhà' : 'No home')} ·{' '}
              {robotConnected ? (vi ? 'Sẵn sàng' : 'Ready') : vi ? 'Ngoại tuyến' : 'Offline'}
            </Text>
          </View>
        </View>

        {canUseAssistant ? (
          <TouchableOpacity
            onPress={() => void handleNewConversation()}
            disabled={!houseId || creatingNew}
            style={[styles.newChatBtn, (!houseId || creatingNew) && styles.disabledBtn]}
            accessibilityLabel={vi ? 'Cuộc trò chuyện mới' : 'New chat'}
          >
            {creatingNew ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <MessageSquarePlus size={18} color={colors.primary} />
            )}
          </TouchableOpacity>
        ) : (
          <View style={styles.headerIconBtn} />
        )}
      </View>

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 12 : 0}
      >
        {!houseId ? (
          <View style={styles.centerEmpty}>
            <Bot size={36} color={colors.textLight} />
            <Text style={styles.emptyTitle}>
              {vi ? 'Bạn chưa kết nối ngôi nhà nào' : 'No Home Selected'}
            </Text>
            <Text style={styles.emptySub}>
              {vi ? 'Hãy tham gia một ngôi nhà để ra lệnh cho Robot.' : 'Join a home to give commands to your robot.'}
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
        ) : bootstrapping ? (
          <View style={styles.centerEmpty}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={styles.emptySub}>
              {vi ? 'Đang tải cuộc trò chuyện...' : 'Loading conversations...'}
            </Text>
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
                  <Sparkles size={26} color={colors.primary} />
                </View>
                <Text style={styles.welcomeTitle}>
                  {vi ? 'Tôi có thể giúp gì cho ngôi nhà của bạn?' : 'How can I help around your home?'}
                </Text>
                <Text style={styles.welcomeSub}>
                  {vi
                    ? 'Nhập yêu cầu bằng tiếng Việt tự nhiên để điều Robot tới các phòng hoặc điểm trong nhà.'
                    : 'Type a natural command to send your robot to a room or checkpoint.'}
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
              messages.map((msg) => {
                const isUser = msg.sender === 'USER';
                return (
                  <View
                    key={`${msg.id}-${msg.createdAt}`}
                    style={[styles.bubbleRow, isUser ? styles.bubbleRowUser : styles.bubbleRowBot]}
                  >
                    {!isUser && (
                      <View style={styles.botAvatar}>
                        <Bot size={15} color={colors.primary} />
                      </View>
                    )}
                    <View style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleBot]}>
                      <Text style={[styles.bubbleText, isUser && styles.bubbleTextUser]}>
                        {msg.text}
                      </Text>
                      <Text style={[styles.bubbleTime, isUser && styles.bubbleTimeUser]}>
                        {formatTimeOnly(msg.createdAt, vi)}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}

            {sending && (
              <View style={[styles.bubbleRow, styles.bubbleRowBot]}>
                <View style={styles.botAvatar}>
                  <Bot size={15} color={colors.primary} />
                </View>
                <View style={[styles.bubble, styles.bubbleBot, styles.typingBubble]}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={styles.typingText}>
                    {vi ? 'Đang xử lý yêu cầu...' : 'Processing...'}
                  </Text>
                </View>
              </View>
            )}

            {pending && !sending && (
              <View style={styles.actionPromptCard}>
                {pending.options.length > 0 && (
                  <>
                    <Text style={styles.actionPromptTitle}>
                      {vi ? 'Chọn điểm đến phù hợp:' : 'Choose a destination:'}
                    </Text>
                    <View style={styles.optionChipsWrap}>
                      {pending.options.map((opt) => (
                        <TouchableOpacity
                          key={opt.id}
                          onPress={() =>
                            void dispatchCommand(pending.transcript, { selectedOptionId: opt.id })
                          }
                          style={styles.optionChip}
                        >
                          <Text style={styles.optionChipText}>
                            {opt.label}
                            {opt.parentZoneLabel ? ` (${opt.parentZoneLabel})` : ''}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  </>
                )}

                {pending.needsConfirmation && (
                  <TouchableOpacity
                    onPress={() => void dispatchCommand(pending.transcript, { confirmed: true })}
                    style={styles.confirmCommandBtn}
                  >
                    <CheckCircle2 size={16} color={colors.white} />
                    <Text style={styles.confirmCommandText}>
                      {vi ? 'Xác nhận thực hiện' : 'Confirm command'}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </ScrollView>
        )}

        {/* Composer Bar */}
        {canUseAssistant && (
          <View style={styles.composerBar}>
            <TextInput
              value={inputText}
              onChangeText={setInputText}
              editable={!sending && Boolean(houseId)}
              placeholder={
                vi ? 'Ví dụ: Đi kiểm tra phòng khách...' : 'Example: Check the living room...'
              }
              placeholderTextColor={colors.textLight}
              style={styles.composerInput}
              multiline
              maxLength={500}
            />
            <TouchableOpacity
              disabled={!houseId || sending || !inputText.trim()}
              onPress={() => void dispatchCommand(inputText)}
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
        )}
      </KeyboardAvoidingView>

      {/* Left History Drawer (Max 7 -> Show More button disappears +10 -> Infinite Scroll) */}
      <Modal
        visible={historyOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setHistoryOpen(false)}
      >
        <View style={styles.drawerBackdrop}>
          <View style={styles.drawerPanel}>
            <View style={styles.drawerHeader}>
              <Text style={styles.drawerTitle}>
                {vi ? 'Lịch sử trò chuyện' : 'Chat History'}
              </Text>
              <TouchableOpacity
                onPress={() => setHistoryOpen(false)}
                style={styles.headerIconBtn}
              >
                <X size={18} color={colors.text} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={() => void handleNewConversation()}
              disabled={creatingNew}
              style={[styles.drawerNewBtn, creatingNew && styles.disabledBtn]}
            >
              {creatingNew ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <MessageSquarePlus size={16} color={colors.white} />
              )}
              <Text style={styles.drawerNewText}>
                {creatingNew
                  ? vi ? 'Đang tạo...' : 'Creating...'
                  : vi ? 'Đoạn hội thoại mới' : 'New Conversation'}
              </Text>
            </TouchableOpacity>

            <FlatList
              data={historyPagination.items}
              keyExtractor={(item) => String(item.id)}
              contentContainerStyle={styles.drawerListContent}
              onEndReached={handleLoadMoreOnScroll}
              onEndReachedThreshold={0.2}
              ListEmptyComponent={
                <Text style={styles.drawerEmpty}>
                  {vi ? 'Chưa có đoạn hội thoại nào.' : 'No conversations yet.'}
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
                      disabled={isOpening || isDeleting}
                      onPress={() => void handleSelectConversation(item)}
                    >
                      <Text style={[styles.historyTitle, isActive && styles.historyTitleActive]} numberOfLines={1}>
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
                      <ActivityIndicator size="small" color={colors.primary} style={{ marginRight: 6 }} />
                    ) : (
                      <TouchableOpacity
                        disabled={isDeleting}
                        onPress={() => void handleDeleteConversation(item.id)}
                        style={styles.historyDeleteBtn}
                      >
                        {isDeleting ? (
                          <ActivityIndicator size="small" color={colors.danger} />
                        ) : (
                          <Trash2 size={15} color={colors.textLight} />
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
                      <Text style={styles.showMoreText}>
                        {vi ? 'Xem thêm' : 'Show more'}
                      </Text>
                    </TouchableOpacity>
                  )}
                  {loadingMoreHistory && (
                    <View style={styles.loadingMoreRow}>
                      <ActivityIndicator size="small" color={colors.primary} />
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
            onPress={() => setHistoryOpen(false)}
          />
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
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
    gap: 10,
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
  headerSub: { fontSize: 11, fontWeight: '600', color: colors.textMuted },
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
  chatContent: { padding: 16, gap: 12, flexGrow: 1 },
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
  promptGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 8 },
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
  bubble: { maxWidth: '80%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, gap: 4 },
  bubbleUser: { backgroundColor: colors.primary, borderBottomRightRadius: 4 },
  bubbleBot: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: 4,
  },
  bubbleText: { fontSize: 14, color: colors.text, lineHeight: 20 },
  bubbleTextUser: { color: colors.white },
  bubbleTime: { fontSize: 10, color: colors.textLight, alignSelf: 'flex-end' },
  bubbleTimeUser: { color: 'rgba(255,255,255,0.75)' },
  typingBubble: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typingText: { fontSize: 12.5, color: colors.textMuted, fontWeight: '600' },
  actionPromptCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    gap: 8,
  },
  actionPromptTitle: { fontSize: 12.5, fontWeight: '700', color: colors.text },
  optionChipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  optionChip: {
    backgroundColor: colors.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  optionChipText: { fontSize: 12.5, fontWeight: '700', color: colors.primaryDark },
  confirmCommandBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  confirmCommandText: { fontSize: 13, fontWeight: '700', color: colors.white },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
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
    gap: 12,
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
});
