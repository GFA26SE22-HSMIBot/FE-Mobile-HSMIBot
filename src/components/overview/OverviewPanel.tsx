import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Activity,
  Bot,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Droplets,
  Flame,
  Lock,
  MessageSquareText,
  Route,
  ShieldAlert,
  ShieldCheck,
  Thermometer,
  Video,
  Wind,
} from 'lucide-react-native';
import { HouseDetail } from '../../services/houseApi';
import { featureAccessMessage, type AccessState } from '../../services/houseAccess';
import { toast } from '../common/ToastHost';
import { alertApi, AlertItem } from '../../services/alertApi';
import { OverviewSkeleton } from '../common/Skeleton';
import { runtimeApi } from '../../services/runtimeApi';
import { EnvironmentReading, Mission, Robot, RobotStatus } from '../../services/runtimeClient';
import { formatTimeOnly } from '../../utils/dateTime';
import { formatMissionActor } from '../missions/missionCopy';
import { cardShadow, colors, radius } from '../../theme/tokens';

export type OverviewTargetTab = 'stream' | 'workflow' | 'alerts';

interface OverviewPanelProps {
  userName: string;
  house: HouseDetail | null;
  houses: HouseDetail[];
  houseLoading?: boolean;
  liveAccess: AccessState;
  historyAccess: AccessState;
  missionRunAccess: AccessState;
  robotCommandAccess: AccessState;
  onSelectHouse: (house: HouseDetail) => void;
  onOpenHousePicker?: () => void;
  onNavigateTab: (tab: OverviewTargetTab) => void;
  onOpenAssistant: () => void;
  onOpenSensors: () => void;
  onOpenInvitations?: () => void;
  pendingInvitesCount?: number;
  onUnreadCountChange?: (count: number) => void;
  lang: 'vi' | 'en';
}

function getGreeting(vi: boolean): string {
  const hour = new Date().getHours();
  if (hour < 12) return vi ? 'Chào buổi sáng' : 'Good morning';
  if (hour < 18) return vi ? 'Chào buổi chiều' : 'Good afternoon';
  return vi ? 'Chào buổi tối' : 'Good evening';
}

function friendlyMissionStatus(status: string, vi: boolean): string {
  switch ((status || '').toUpperCase()) {
    case 'RUNNING':
      return vi ? 'Đang tuần tra' : 'Patrolling';
    case 'QUEUED':
      return vi ? 'Đang chờ khởi hành' : 'Queued';
    case 'SUCCEEDED':
    case 'COMPLETED':
      return vi ? 'Hoàn thành' : 'Completed';
    case 'FAILED':
      return vi ? 'Chưa hoàn tất' : 'Incomplete';
    case 'CANCELED':
    case 'CANCELLED':
      return vi ? 'Đã dừng' : 'Stopped';
    case 'CANCEL_REQUESTED':
      return vi ? 'Đang dừng...' : 'Stopping...';
    default:
      return vi ? 'Đang cập nhật' : 'Updating';
  }
}

export const OverviewPanel: React.FC<OverviewPanelProps> = ({
  userName,
  house,
  houses,
  houseLoading = false,
  liveAccess,
  historyAccess,
  missionRunAccess,
  robotCommandAccess,
  onOpenHousePicker,
  onNavigateTab,
  onOpenAssistant,
  onOpenSensors,
  onOpenInvitations,
  pendingInvitesCount = 0,
  onUnreadCountChange,
  lang,
}) => {
  const vi = lang === 'vi';
  const houseId = house?.house.houseId ?? null;
  const firstName = (userName || '').trim().split(/\s+/).slice(-1)[0] || (vi ? 'bạn' : 'there');

  const [robots, setRobots] = useState<Robot[]>([]);
  const [statuses, setStatuses] = useState<RobotStatus[]>([]);
  const [latestMission, setLatestMission] = useState<Mission | null>(null);
  const [unreadAlerts, setUnreadAlerts] = useState<AlertItem[]>([]);
  const [unreadTotal, setUnreadTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [foreground, setForeground] = useState<boolean>(AppState.currentState !== 'background');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => sub.remove();
  }, []);

  const loadData = useCallback(
    async (pull = false, signal?: AbortSignal) => {
      if (!houseId) {
        setRobots([]);
        setStatuses([]);
        setLatestMission(null);
        setUnreadAlerts([]);
        setUnreadTotal(0);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (pull) setRefreshing(true);
      try {
        const [robotsRes, statusRes, missionsRes, alertsRes] = await Promise.allSettled([
          runtimeApi.robots(houseId, signal),
          runtimeApi.robotStatuses(houseId, signal),
          historyAccess === 'allowed' ? runtimeApi.missions(houseId, 0, signal) : Promise.resolve(null),
          historyAccess === 'allowed'
            ? alertApi.listAlerts({ houseId, unread: true, page: 0, size: 3, sort: 'createdAt,desc' })
            : Promise.resolve(null),
        ]);
        if (signal?.aborted) return;

        if (robotsRes.status === 'fulfilled') setRobots(robotsRes.value || []);
        if (statusRes.status === 'fulfilled') setStatuses(statusRes.value || []);
        if (missionsRes.status === 'fulfilled') {
          setLatestMission(missionsRes.value?.content[0] ?? null);
        }
        if (alertsRes.status === 'fulfilled') {
          setUnreadAlerts(alertsRes.value?.content ?? []);
          const total = alertsRes.value?.totalElements ?? alertsRes.value?.content.length ?? 0;
          setUnreadTotal(total);
          onUnreadCountChange?.(total);
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [houseId, historyAccess, onUnreadCountChange],
  );

  useEffect(() => {
    if (!foreground) return;
    const controller = new AbortController();
    setLoading(true);
    void loadData(false, controller.signal);
    const timer = setInterval(() => {
      void loadData(false, controller.signal);
    }, 5000);
    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [loadData, foreground]);

  const primaryStatus = statuses.find((s) => s.online) ?? statuses[0] ?? null;
  const envRaw = primaryStatus?.environment;
  const env = envRaw ? (envRaw.readings ?? envRaw) : null;

  const formatSmokeDisplay = (reading?: EnvironmentReading | null) => {
    if (!reading || reading.value === null || reading.value === undefined) {
      return vi ? 'Đang chờ' : 'Waiting';
    }
    if (reading.value >= 600) return vi ? 'Cảnh báo khói' : 'Alert';
    if (reading.value >= 350) return vi ? 'Cần chú ý' : 'Elevated';
    return vi ? 'An toàn' : 'Safe';
  };

  const formatAirDisplay = (reading?: EnvironmentReading | null) => {
    if (!reading || reading.value === null || reading.value === undefined) {
      return vi ? 'Đang chờ' : 'Waiting';
    }
    if (reading.value >= 600) return vi ? 'Không khí kém' : 'Poor';
    if (reading.value >= 380) return vi ? 'Trung bình' : 'Moderate';
    return vi ? 'Trong lành' : 'Fresh';
  };

  const sensorCards: Array<{
    key: string;
    label: string;
    valueText: string;
    status?: string;
    icon: React.ReactNode;
    accentBg: string;
  }> = [
    {
      key: 'temp',
      label: vi ? 'Nhiệt độ phòng' : 'Temperature',
      valueText:
        env?.temperatureC?.value !== null && env?.temperatureC?.value !== undefined
          ? `${env.temperatureC.value}°C`
          : '-- °C',
      status: env?.temperatureC?.status,
      icon: <Thermometer size={18} color="#D97706" />,
      accentBg: '#FEF3C7',
    },
    {
      key: 'humidity',
      label: vi ? 'Độ ẩm không khí' : 'Humidity',
      valueText:
        env?.humidityPct?.value !== null && env?.humidityPct?.value !== undefined
          ? `${env.humidityPct.value}%`
          : '-- %',
      status: env?.humidityPct?.status,
      icon: <Droplets size={18} color="#0284C7" />,
      accentBg: '#E0F2FE',
    },
    {
      key: 'smoke',
      label: vi ? 'Khói & Khí cháy' : 'Smoke & Gas',
      valueText: formatSmokeDisplay(env?.mq2RawAdc),
      status: env?.mq2RawAdc?.status,
      icon: <Flame size={18} color="#E11D48" />,
      accentBg: '#FFE4E6',
    },
    {
      key: 'air',
      label: vi ? 'Chất lượng khí' : 'Air Quality',
      valueText: formatAirDisplay(env?.mq135RawAdc),
      status: env?.mq135RawAdc?.status,
      icon: <Wind size={18} color="#0D9488" />,
      accentBg: '#CCFBF1',
    },
  ];

  const statusBadge = (status?: string) => {
    if (status === 'LIVE') return { text: vi ? 'Ổn định' : 'Live', bg: colors.successSoft, fg: colors.successDark };
    if (status === 'STALE') return { text: vi ? 'Chưa mới' : 'Older', bg: colors.warningSoft, fg: colors.warningDark };
    return { text: vi ? 'Đang chờ' : 'Waiting', bg: colors.surfaceMuted, fg: colors.textMuted };
  };

  const quickActions: Array<{
    key: string;
    title: string;
    sub: string;
    icon: React.ReactNode;
    iconBg: string;
    locked?: boolean;
    onPress: () => void;
  }> = [
    {
      key: 'camera',
      title: vi ? 'Mở Camera' : 'Open Camera',
      sub: liveAccess === 'denied' ? (vi ? 'Chưa cấp quyền' : 'Locked') : vi ? 'Xem & điều khiển' : 'Watch & steer',
      icon: <Video size={20} color={colors.white} />,
      iconBg: liveAccess === 'denied' ? colors.textMuted : colors.primary,
      locked: liveAccess === 'denied',
      onPress: () => {
        if (liveAccess === 'denied') {
          toast.info(featureAccessMessage('live', 'denied', vi), 'Camera');
          return;
        }
        onNavigateTab('stream');
      },
    },
    {
      key: 'assistant',
      title: vi ? 'Trợ lý Robot' : 'Robot Assistant',
      sub: robotCommandAccess === 'denied' ? (vi ? 'Chưa cấp quyền' : 'Locked') : vi ? 'Ra lệnh nhanh' : 'Quick commands',
      icon: <MessageSquareText size={20} color="#0284C7" />,
      iconBg: '#E0F2FE',
      locked: robotCommandAccess === 'denied',
      onPress: () => {
        if (robotCommandAccess === 'denied') {
          toast.info(featureAccessMessage('robotCommand', 'denied', vi), vi ? 'Trợ lý Robot' : 'Robot Assistant');
          return;
        }
        onOpenAssistant();
      },
    },
    {
      key: 'patrol',
      title: vi ? 'Tuần tra' : 'Patrol',
      sub:
        missionRunAccess === 'denied' && historyAccess === 'denied'
          ? vi
            ? 'Chưa cấp quyền'
            : 'Locked'
          : vi
          ? 'Chọn & chạy'
          : 'Run workflows',
      icon: <Route size={20} color="#7C3AED" />,
      iconBg: '#F3E8FF',
      locked: missionRunAccess === 'denied' && historyAccess === 'denied',
      onPress: () => {
        if (missionRunAccess === 'denied' && historyAccess === 'denied') {
          toast.info(featureAccessMessage('missionRun', 'denied', vi), vi ? 'Tuần tra' : 'Patrol');
          return;
        }
        onNavigateTab('workflow');
      },
    },
    {
      key: 'logs',
      title: vi ? 'Nhật ký' : 'Logs',
      sub: historyAccess === 'denied' ? (vi ? 'Chưa cấp quyền' : 'Locked') : vi ? 'Cảnh báo & sự cố' : 'Incidents & alerts',
      icon: <ClipboardList size={20} color="#D97706" />,
      iconBg: '#FEF3C7',
      locked: historyAccess === 'denied',
      onPress: () => {
        if (historyAccess === 'denied') {
          toast.info(featureAccessMessage('alertHistory', 'denied', vi), vi ? 'Nhật ký' : 'Logs');
          return;
        }
        onNavigateTab('alerts');
      },
    },
    {
      key: 'sensors',
      title: vi ? 'Cảm biến' : 'Sensors',
      sub: vi ? '4 chỉ số an toàn' : 'Safety levels',
      icon: <ShieldCheck size={20} color="#059669" />,
      iconBg: '#DCFCE7',
      onPress: onOpenSensors,
    },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void loadData(true)} tintColor={colors.primary} />
      }
    >
      {(houseLoading || loading) && robots.length === 0 && statuses.length === 0 ? (
        <OverviewSkeleton />
      ) : (
        <>
          {/* Personalized Greeting + House Selector */}
          <View style={styles.greetingRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.greetingText}>
                {getGreeting(vi)}, {firstName}
              </Text>
              <Text style={styles.greetingSub}>
                {house
                  ? house.house.houseName
                  : vi
                  ? 'Chưa tham gia ngôi nhà nào'
                  : 'No home connected yet'}
              </Text>
              {primaryStatus?.online && (
                <Text style={styles.greetingSub}>
                  {vi ? 'Khu vực robot' : 'Robot area'}: {primaryStatus.currentZone?.zoneName ?? (vi ? 'Chưa xác định' : 'Unknown')}
                </Text>
              )}
            </View>
            {houses.length > 1 && onOpenHousePicker && (
              <Pressable
                onPress={onOpenHousePicker}
                style={({ pressed }) => [styles.houseSwitchBtn, pressed && styles.houseSwitchBtnPressed]}
              >
                <Text style={styles.houseSwitchText}>{vi ? 'Đổi nhà' : 'Switch'}</Text>
                <ChevronDown size={14} color={colors.primaryDark} />
              </Pressable>
            )}
          </View>

          {!houseId ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Bot size={30} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>
                {vi ? 'Bạn chưa kết nối với ngôi nhà nào' : 'No Home Linked Yet'}
              </Text>
              <Text style={styles.emptySub}>
                {vi
                  ? 'Khi Gia chủ gửi lời mời qua email, bạn có thể chấp nhận để bắt đầu theo dõi ngôi nhà tại đây.'
                  : 'Once a homeowner invites you, accept the invitation to start monitoring your home.'}
              </Text>
              {onOpenInvitations && (
                <Pressable
                  onPress={onOpenInvitations}
                  style={({ pressed }) => [styles.emptyInviteBtn, pressed && styles.emptyInviteBtnPressed]}
                >
                  <Text style={styles.emptyInviteText}>
                    {pendingInvitesCount > 0
                      ? vi
                        ? `Xem ${pendingInvitesCount} lời mời đang chờ`
                        : `View ${pendingInvitesCount} pending invitations`
                      : vi
                      ? 'Kiểm tra lời mời vào nhà'
                      : 'Check home invitations'}
                  </Text>
                </Pressable>
              )}
            </View>
          ) : (
            <>
              {/* 4 Environment Sensor Cards FIRST */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {vi ? 'An toàn không gian sống' : 'Home Environment'}
                </Text>
                <Pressable
                  onPress={onOpenSensors}
                  style={({ pressed }) => [styles.sectionLinkBtn, pressed && styles.sectionLinkBtnPressed]}
                >
                  <Text style={styles.sectionLinkText}>{vi ? 'Xem ngưỡng' : 'Thresholds'}</Text>
                  <ChevronRight size={14} color={colors.primary} />
                </Pressable>
              </View>

              <View style={styles.sensorGrid}>
                {sensorCards.map((card) => {
                  const badge = statusBadge(card.status);
                  return (
                    <Pressable
                      key={card.key}
                      onPress={onOpenSensors}
                      style={({ pressed }) => [styles.sensorCard, pressed && styles.cardPressed]}
                    >
                      <View style={styles.sensorTop}>
                        <View style={[styles.sensorIconBox, { backgroundColor: card.accentBg }]}>
                          {card.icon}
                        </View>
                        <View style={[styles.sensorBadge, { backgroundColor: badge.bg }]}>
                          <Text style={[styles.sensorBadgeText, { color: badge.fg }]}>{badge.text}</Text>
                        </View>
                      </View>
                      <Text style={styles.sensorVal} numberOfLines={1}>{card.valueText}</Text>
                      <Text style={styles.sensorLabel}>{card.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Quick Actions Grid: all 5 actions visible without horizontal scrolling */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {vi ? 'Thao tác nhanh' : 'Quick Actions'}
                </Text>
              </View>
              <View style={styles.quickActionsGrid}>
                {quickActions.map((act, idx) => {
                  const isLastOdd = idx === quickActions.length - 1 && quickActions.length % 2 === 1;
                  return (
                    <Pressable
                      key={act.key}
                      onPress={act.onPress}
                      style={({ pressed }) => [
                        styles.quickCard,
                        isLastOdd && styles.quickCardWide,
                        act.key === 'camera' && !act.locked && styles.quickCardHighlight,
                        act.locked && styles.quickCardLocked,
                        pressed && styles.cardPressed,
                      ]}
                    >
                      {isLastOdd ? (
                        <>
                          <View style={[styles.quickIconBox, { backgroundColor: act.iconBg, marginBottom: 0 }]}>
                            {act.icon}
                          </View>
                          <View style={styles.quickWideBody}>
                            <Text style={styles.quickTitle} numberOfLines={1}>
                              {act.title}
                            </Text>
                            <Text style={styles.quickSub} numberOfLines={1}>
                              {act.sub}
                            </Text>
                          </View>
                          {act.locked ? (
                            <View style={styles.quickLockBadge}>
                              <Lock size={12} color={colors.textMuted} />
                            </View>
                          ) : (
                            <ChevronRight size={18} color={colors.textLight} />
                          )}
                        </>
                      ) : (
                        <>
                          <View style={styles.quickCardTopRow}>
                            <View style={[styles.quickIconBox, { backgroundColor: act.iconBg }]}>
                              {act.icon}
                            </View>
                            {act.locked && (
                              <View style={styles.quickLockBadge}>
                                <Lock size={12} color={colors.textMuted} />
                              </View>
                            )}
                          </View>
                          <Text style={styles.quickTitle} numberOfLines={1}>
                            {act.title}
                          </Text>
                          <Text style={styles.quickSub} numberOfLines={1}>
                            {act.sub}
                          </Text>
                        </>
                      )}
                    </Pressable>
                  );
                })}
              </View>

              {/* Recent Activity & Alerts */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {vi ? 'Hoạt động & Cảnh báo gần đây' : 'Recent Activity & Alerts'}
                </Text>
                {loading && <ActivityIndicator size="small" color={colors.primary} />}
              </View>

              <Pressable
                style={({ pressed }) => [styles.summaryCard, pressed && styles.cardPressed]}
                onPress={() => onNavigateTab('workflow')}
              >
                <View style={[styles.summaryIconBox, { backgroundColor: colors.primarySoft }]}>
                  <Activity size={20} color={colors.primary} />
                </View>
                <View style={styles.summaryBody}>
                  <Text style={styles.summaryTitle}>
                    {historyAccess !== 'allowed'
                      ? vi ? 'Lịch sử tuần tra' : 'Patrol history'
                      : latestMission
                      ? latestMission.name
                      : vi ? 'Chưa có chuyến tuần tra nào' : 'No patrol trips yet'}
                  </Text>
                  <Text style={styles.summarySub}>
                    {historyAccess !== 'allowed'
                      ? featureAccessMessage('missionHistory', historyAccess, vi)
                      : latestMission
                      ? `${friendlyMissionStatus(latestMission.status, vi)} · ${formatTimeOnly(
                          latestMission.createdAt,
                          vi,
                        )}${formatMissionActor(latestMission, vi) ? ` · ${formatMissionActor(latestMission, vi)}` : ''}`
                      : vi
                      ? 'Nhấn để chọn quy trình tuần tra cho Robot'
                      : 'Tap to start a home patrol'}
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.textLight} />
              </Pressable>

              <Pressable
                style={({ pressed }) => [
                  styles.summaryCard,
                  historyAccess === 'allowed' && unreadTotal > 0 && styles.summaryCardAlert,
                  pressed && styles.cardPressed,
                ]}
                onPress={() => onNavigateTab('alerts')}
              >
                <View
                  style={[
                    styles.summaryIconBox,
                    { backgroundColor: unreadTotal > 0 ? colors.dangerSoft : colors.surfaceMuted },
                  ]}
                >
                  <ShieldAlert size={20} color={unreadTotal > 0 ? colors.danger : colors.textMuted} />
                </View>
                <View style={styles.summaryBody}>
                  <Text style={styles.summaryTitle}>
                    {historyAccess !== 'allowed'
                      ? vi ? 'Nhật ký cảnh báo' : 'Alert logs'
                      : unreadTotal > 0
                      ? vi ? `${unreadTotal} cảnh báo chưa xem` : `${unreadTotal} unread alerts`
                      : vi ? 'Ngôi nhà đang an toàn' : 'Everything looks safe'}
                  </Text>
                  <Text style={styles.summarySub} numberOfLines={historyAccess === 'allowed' ? 1 : undefined}>
                    {historyAccess !== 'allowed'
                      ? featureAccessMessage('alertHistory', historyAccess, vi)
                      : unreadAlerts[0]
                      ? unreadAlerts[0].title
                      : vi
                      ? 'Chưa ghi nhận cảnh báo khói cháy hay người lạ'
                      : 'No smoke, fire, or stranger alerts'}
                  </Text>
                </View>
                <ChevronRight size={18} color={colors.textLight} />
              </Pressable>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 28, gap: 14 },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 2,
  },
  greetingText: { fontSize: 20, fontWeight: '800', color: colors.text, letterSpacing: -0.3 },
  greetingSub: { fontSize: 13, fontWeight: '600', color: colors.textMuted, marginTop: 2 },
  houseSwitchBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  houseSwitchBtnPressed: {
    backgroundColor: '#CBD5E1',
    borderColor: '#94A3B8',
  },
  houseSwitchText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 6,
    ...cardShadow,
  },
  emptyIconWrap: {
    width: 60,
    height: 60,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: colors.text, marginTop: 14, textAlign: 'center' },
  emptySub: { fontSize: 13, color: colors.textMuted, textAlign: 'center', marginTop: 6, lineHeight: 19 },
  emptyInviteBtn: {
    marginTop: 16,
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: radius.md,
  },
  emptyInviteBtnPressed: {
    backgroundColor: colors.primaryDark,
  },
  emptyInviteText: { fontSize: 13, fontWeight: '700', color: colors.white },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 2 },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.text,
    paddingHorizontal: 2,
  },
  sectionLinkBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  sectionLinkBtnPressed: {
    backgroundColor: '#E2E8F0',
  },
  sectionLinkText: { fontSize: 12.5, fontWeight: '700', color: colors.primary },
  quickActionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  quickCard: {
    width: '48%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
    ...cardShadow,
  },
  quickCardWide: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
  },
  quickWideBody: { flex: 1, gap: 2 },
  quickCardHighlight: {
    borderColor: colors.primaryBorder,
    backgroundColor: '#F8FBFF',
  },
  quickCardLocked: {
    opacity: 0.56,
    backgroundColor: colors.surfaceMuted,
    borderColor: colors.border,
  },
  quickCardTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  quickLockBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardPressed: {
    backgroundColor: '#E2E8F0',
    borderColor: '#CBD5E1',
  },
  quickIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  quickTitle: { fontSize: 13, fontWeight: '800', color: colors.text },
  quickSub: { fontSize: 11, fontWeight: '500', color: colors.textMuted },
  sensorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sensorCard: {
    width: '48%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    ...cardShadow,
  },
  sensorTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sensorIconBox: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  sensorBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  sensorBadgeText: { fontSize: 10, fontWeight: '700' },
  sensorVal: { fontSize: 16, fontWeight: '800', color: colors.text },
  sensorLabel: { fontSize: 11.5, fontWeight: '600', color: colors.textMuted, marginTop: 2 },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    ...cardShadow,
  },
  summaryCardAlert: { borderColor: colors.dangerBorder, backgroundColor: '#FFF9F9' },
  summaryIconBox: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  summaryBody: { flex: 1 },
  summaryTitle: { fontSize: 13.5, fontWeight: '800', color: colors.text },
  summarySub: { fontSize: 12, color: colors.textMuted, fontWeight: '500', marginTop: 2 },
});
