import { useAppTheme } from '../../theme/ThemeProvider';
import type { RobotSnapshot } from '../overview/useRobotSnapshot';
import { readingState } from '../../services/sensorFreshness';
import React, { useCallback, useEffect, useState } from 'react';
import {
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
  ShieldCheck,
  Thermometer,
  Video,
  Wind,
} from 'lucide-react-native';
import { HouseDetail } from '../../services/houseApi';
import { featureAccessMessage, type AccessState } from '../../services/houseAccess';
import { toast } from '../common/ToastHost';
import { alertApi } from '../../services/alertApi';
import { OverviewSkeleton } from '../common/Skeleton';
import { runtimeApi } from '../../services/runtimeApi';
import { Mission, Robot } from '../../services/runtimeClient';
import { cardShadow, colors, radius } from '../../theme/tokens';

const ACTIVE_RUNNING_MISSION_STATUSES = new Set([
  'RUNNING',
  'PAUSED',
  'CANCEL_REQUESTED',
  'RECONCILING',
]);

export type OverviewTargetTab = 'stream' | 'workflow' | 'alerts';

interface OverviewPanelProps {
  userName: string;
  snapshot?: RobotSnapshot;
  refreshRobot: () => Promise<void>;
  robotKnown: boolean;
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

export const OverviewPanel: React.FC<OverviewPanelProps> = ({
  userName,
  house,
  snapshot, refreshRobot, robotKnown,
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
  const { themed, ink, surface, edge } = useAppTheme();
  const styles = themed(lightStyles);
  const vi = lang === 'vi';
  const houseId = house?.house.houseId ?? null;
  const firstName = (userName || '').trim().split(/\s+/).slice(-1)[0] || (vi ? 'bạn' : 'there');

  const [robots, setRobots] = useState<Robot[]>([]);
  const statuses = snapshot?.statuses ?? [];
  const currentRobot = React.useRef<number | undefined>(undefined);
  currentRobot.current = (statuses.find(s => s.online) ?? statuses[0])?.robotId;
  const [running, setActiveRunningMission] = useState<Mission | null>(null);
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
        setActiveRunningMission(null);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (pull) setRefreshing(true);
      try {
        const [robotsRes, _, missionsRes, alertsRes] = await Promise.allSettled([
          runtimeApi.robots(houseId, signal),
          pull ? refreshRobot() : Promise.resolve(),
          historyAccess === 'allowed' ? runtimeApi.missions(houseId, 0, signal) : Promise.resolve(null),
          historyAccess === 'allowed'
            ? alertApi.listAlerts({ houseId, unread: true, page: 0, size: 1, sort: 'createdAt,desc' })
            : Promise.resolve(null),
        ]);
        if (signal?.aborted) return;

        if (robotsRes.status === 'fulfilled') setRobots(robotsRes.value || []);
        if (missionsRes.status === 'fulfilled') {
          const missionRows = missionsRes.value?.content ?? [];
          const targetRobotId =
            currentRobot.current ??
            (robotsRes.status === 'fulfilled' ? robotsRes.value?.[0]?.robotId : null) ??
            null;
          const running =
            missionRows.find(
              (m) =>
                ACTIVE_RUNNING_MISSION_STATUSES.has(String(m.status || '').toUpperCase()) &&
                (targetRobotId == null || m.robotId === targetRobotId),
            ) ?? null;
          setActiveRunningMission(running);
        }
        if (alertsRes.status === 'fulfilled') {
          const total = alertsRes.value?.totalElements ?? alertsRes.value?.content.length ?? 0;
          onUnreadCountChange?.(total);
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [houseId, historyAccess, onUnreadCountChange, refreshRobot],
  );

  useEffect(() => {
    if (historyAccess !== 'allowed') setActiveRunningMission(null);
    if (!foreground) return;
    const controller = new AbortController();
    setLoading(true);
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      await loadData(false, controller.signal);
      if (!controller.signal.aborted) timer = setTimeout(refresh, 5000);
    };
    void refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [loadData, foreground, historyAccess]);

  const primaryStatus = statuses.find((s) => s.online) ?? statuses[0] ?? null;
  const primaryRobot = robots.find((r) => r.robotId === primaryStatus?.robotId) ?? robots[0] ?? null;
  const envRaw = primaryStatus?.environment;
  const env = envRaw ? (envRaw.readings ?? envRaw) : null;

  const activeRunningMission = historyAccess === 'allowed' && running?.robotId === primaryStatus?.robotId ? running : null;
  const isOnline = robotKnown && Boolean(primaryStatus?.online);
  const isMapping = isOnline && String(primaryStatus?.mode?.mode || '').toUpperCase() === 'MAPPING';
  const isPatrolling =
    isOnline &&
    !isMapping &&
    (Boolean(activeRunningMission) || Boolean(primaryStatus?.navigation?.armed));
  const rawBattery = primaryStatus?.batteryLevel;
  const batteryPct =
    isOnline && typeof rawBattery === 'number' && Number.isFinite(rawBattery)
      ? Math.max(0, Math.min(100, Math.round(rawBattery)))
      : null;

  const robotStateLabel = !robotKnown ? (vi ? "Đang kiểm tra" : "Checking") : !isOnline
    ? vi
      ? 'Ngoại tuyến'
      : 'Offline'
    : isMapping
    ? vi
      ? 'Đang quét bản đồ'
      : 'Scanning map'
    : isPatrolling
    ? vi
      ? 'Tuần tra'
      : 'Patrolling'
    : vi
    ? 'Trực tuyến'
    : 'Online';

  const robotStateDotColor = !isOnline
    ? '#94A3B8'
    : isMapping
    ? '#7C3AED'
    : isPatrolling
    ? '#2563EB'
    : '#10B981';

  const robotStateSub = !robotKnown ? (vi ? "Đang cập nhật trạng thái robot" : "Updating robot status") : !isOnline
    ? vi
      ? 'Chưa có kết nối tới robot'
      : 'Robot is currently offline'
    : isMapping
    ? vi
      ? 'Đang cập nhật bản đồ không gian'
      : 'Updating floor map'
    : isPatrolling
    ? activeRunningMission
      ? vi
        ? `Đang thực hiện: ${activeRunningMission.name}`
        : `Running: ${activeRunningMission.name}`
      : vi
      ? 'Đang thực hiện tuần tra'
      : 'Patrol in progress'
    : primaryStatus?.currentZone?.zoneName?.trim()
    ? `${vi ? 'Khu vực' : 'Area'}: ${primaryStatus.currentZone.zoneName.trim()}`
    : vi
    ? 'Sẵn sàng nhận nhiệm vụ mới'
    : 'Ready for new missions';

  const sensorCards: Array<{
    key: string;
    label: string;
    valueText: string;
    unitText?: string;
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
      icon: <Thermometer size={18} color={ink("#D97706")} />,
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
      icon: <Droplets size={18} color={ink("#0284C7")} />,
      accentBg: '#E0F2FE',
    },
    {
      key: 'smoke',
      label: vi ? 'Khói & Khí cháy' : 'Smoke & Gas',
      valueText:
        env?.mq2RawAdc?.value !== null && env?.mq2RawAdc?.value !== undefined
          ? String(env.mq2RawAdc.value)
          : '--',
      unitText:
        env?.mq2RawAdc?.value !== null && env?.mq2RawAdc?.value !== undefined
          ? vi ? 'Chỉ số đo' : 'Reading'
          : '',
      status: env?.mq2RawAdc?.status,
      icon: <Flame size={18} color={ink("#E11D48")} />,
      accentBg: '#FFE4E6',
    },
    {
      key: 'air',
      label: vi ? 'Chất lượng khí' : 'Air Quality',
      valueText:
        env?.mq135RawAdc?.value !== null && env?.mq135RawAdc?.value !== undefined
          ? String(env.mq135RawAdc.value)
          : '--',
      unitText:
        env?.mq135RawAdc?.value !== null && env?.mq135RawAdc?.value !== undefined
          ? vi ? 'Chỉ số đo' : 'Reading'
          : '',
      status: env?.mq135RawAdc?.status,
      icon: <Wind size={18} color={ink("#0D9488")} />,
      accentBg: '#CCFBF1',
    },
  ];

  const statusBadge = (status?: string) => {
    if (status === 'LIVE') return { text: vi ? 'Đang đo' : 'Live', bg: colors.successSoft, fg: colors.successDark };
    if (status === 'STALE') return { text: vi ? 'Dữ liệu cũ' : 'Older', bg: colors.warningSoft, fg: colors.warningDark };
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
      icon: <MessageSquareText size={20} color={ink("#0284C7")} />,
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
      icon: <Route size={20} color={ink("#7C3AED")} />,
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
      icon: <ClipboardList size={20} color={ink("#D97706")} />,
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
      icon: <ShieldCheck size={20} color={ink("#059669")} />,
      iconBg: '#DCFCE7',
      onPress: onOpenSensors,
    },
    {
      key: 'missions',
      title: vi ? 'Nhiệm vụ' : 'Missions',
      sub:
        missionRunAccess === 'denied' && historyAccess === 'denied'
          ? vi
            ? 'Chưa cấp quyền'
            : 'Locked'
          : activeRunningMission
          ? vi
            ? 'Đang có nhiệm vụ chạy'
            : 'Mission in progress'
          : vi
          ? 'Mở nhanh nhiệm vụ'
          : 'Quick missions',
      icon: <Activity size={20} color={ink("#0284C7")} />,
      iconBg: '#E0F2FE',
      locked: missionRunAccess === 'denied' && historyAccess === 'denied',
      onPress: () => {
        if (missionRunAccess === 'denied' && historyAccess === 'denied') {
          toast.info(featureAccessMessage('missionRun', 'denied', vi), vi ? 'Nhiệm vụ' : 'Missions');
          return;
        }
        onNavigateTab('workflow');
      },
    },
  ];

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void loadData(true)} tintColor={ink(colors.primary)} />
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
              {primaryStatus?.online && Boolean(primaryStatus.currentZone?.zoneName?.trim()) && (
                <Text style={styles.greetingSub}>
                  {vi ? 'Khu vực robot' : 'Robot area'}: {primaryStatus.currentZone?.zoneName}
                </Text>
              )}
            </View>
            {houses.length > 1 && onOpenHousePicker && (
              <Pressable
                onPress={onOpenHousePicker}
                style={({ pressed }) => [styles.houseSwitchBtn, pressed && styles.houseSwitchBtnPressed]}
              >
                <Text style={styles.houseSwitchText}>{vi ? 'Đổi nhà' : 'Switch'}</Text>
                <ChevronDown size={14} color={ink(colors.primaryDark)} />
              </Pressable>
            )}
          </View>

          {!houseId ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconWrap}>
                <Bot size={30} color={ink(colors.primary)} />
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
                  <ChevronRight size={14} color={ink(colors.primary)} />
                </Pressable>
              </View>

              <View style={styles.sensorGrid}>
                {sensorCards.map((card) => {
                  const badge = statusBadge(readingState(card.status, primaryStatus, snapshot?.fetchedAt ?? 0, Date.now()));
                  return (
                    <Pressable
                      key={card.key}
                      onPress={onOpenSensors}
                      style={({ pressed }) => [styles.sensorCard, pressed && styles.cardPressed]}
                    >
                      <View style={styles.sensorTop}>
                        <View style={[styles.sensorIconBox, { backgroundColor: surface(card.accentBg) }]}>
                          {card.icon}
                        </View>
                        <View style={[styles.sensorBadge, { backgroundColor: surface(badge.bg) }]}>
                          <Text style={[styles.sensorBadgeText, { color: ink(badge.fg) }]}>{badge.text}</Text>
                        </View>
                      </View>
                      <Text style={styles.sensorVal} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>
                        {card.valueText}
                        {card.unitText ? (
                          <Text style={styles.sensorUnit}> {card.unitText}</Text>
                        ) : null}
                      </Text>
                      <Text style={styles.sensorLabel}>{card.label}</Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Horizontal Robot Status Card right below the 4 sensors */}
              <Pressable
                onPress={() => {
                  if (missionRunAccess === 'denied' && historyAccess === 'denied') {
                    toast.info(
                      featureAccessMessage('missionRun', 'denied', vi),
                      vi ? 'Trạng thái Robot' : 'Robot Status',
                    );
                    return;
                  }
                  onNavigateTab('workflow');
                }}
                style={({ pressed }) => [styles.robotStatusCard, pressed && styles.cardPressed]}
              >
                <View style={styles.robotStatusTopRow}>
                  <View style={styles.robotStatusIdentity}>
                    <View style={styles.robotStatusIconBox}>
                      <Bot size={20} color={ink("#0284C7")} />
                    </View>
                    <Text style={styles.robotStatusName} numberOfLines={1}>
                      {primaryRobot?.robotName || (vi ? 'Trạng thái Robot' : 'Robot Status')}
                    </Text>
                  </View>
                  <View
                    style={[
                      styles.robotConnBadge,
                      {
                        backgroundColor: surface(isOnline ? colors.successSoft : colors.surfaceMuted),
                        borderColor: edge(isOnline ? '#BBF7D0' : colors.border),
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.robotConnDot,
                        { backgroundColor: isOnline ? '#10B981' : '#94A3B8' },
                      ]}
                    />
                    <Text
                      style={[
                        styles.robotConnBadgeText,
                        { color: ink(isOnline ? colors.successDark : colors.textMuted) },
                      ]}
                    >
                      {!robotKnown ? (vi ? 'Đang kiểm tra' : 'Checking') : isOnline ? (vi ? 'Trực tuyến' : 'Online') : vi ? 'Ngoại tuyến' : 'Offline'}
                    </Text>
                  </View>
                </View>

                <View style={styles.robotStatusBottomRow}>
                  <View style={styles.robotStateBody}>
                    <View style={styles.robotStateTitleRow}>
                      <View style={[styles.robotStateDot, { backgroundColor: robotStateDotColor }]} />
                      <Text style={styles.robotStateTitle} numberOfLines={1}>
                        {robotStateLabel}
                      </Text>
                      {batteryPct !== null && (
                        <View style={styles.robotBatteryChip}>
                          <Text style={styles.robotBatteryText}>{batteryPct}%</Text>
                        </View>
                      )}
                    </View>
                    <Text style={styles.robotStateSub} numberOfLines={1}>
                      {robotStateSub}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={ink(colors.textLight)} />
                </View>
              </Pressable>

              {/* Quick Actions Grid: 6 uniform cards (3 rows of 2) */}
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>
                  {vi ? 'Thao tác nhanh' : 'Quick Actions'}
                </Text>
              </View>
              <View style={styles.quickActionsGrid}>
                {quickActions.map((act) => (
                  <Pressable
                    key={act.key}
                    onPress={act.onPress}
                    style={({ pressed }) => [
                      styles.quickCard,
                      act.key === 'camera' && !act.locked && styles.quickCardHighlight,
                      act.locked && styles.quickCardLocked,
                      pressed && styles.cardPressed,
                    ]}
                  >
                    <View style={styles.quickCardTopRow}>
                      <View style={[styles.quickIconBox, { backgroundColor: surface(act.iconBg) }]}>
                        {act.icon}
                      </View>
                      {act.locked && (
                        <View style={styles.quickLockBadge}>
                          <Lock size={12} color={ink(colors.textMuted)} />
                        </View>
                      )}
                    </View>
                    <Text style={styles.quickTitle} numberOfLines={1}>
                      {act.title}
                    </Text>
                    <Text style={styles.quickSub} numberOfLines={1}>
                      {act.sub}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}
        </>
      )}
    </ScrollView>
  );
};

const lightStyles = StyleSheet.create({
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
  robotStatusCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 10,
    ...cardShadow,
  },
  robotStatusTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  robotStatusIdentity: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 0,
  },
  robotStatusIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#DBEAFE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  robotStatusName: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSub,
  },
  robotBatteryChip: {
    backgroundColor: colors.successSoft,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  robotBatteryText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: colors.successDark,
  },
  robotConnBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: radius.pill,
    borderWidth: 1,
  },
  robotConnDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  robotConnBadgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  robotStatusBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingTop: 2,
  },
  robotStateBody: {
    flex: 1,
    minWidth: 0,
  },
  robotStateTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  robotStateDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  robotStateTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  robotStateSub: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMuted,
    marginTop: 2,
  },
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
  sensorUnit: { fontSize: 11, fontWeight: '600', color: colors.textMuted },
  sensorLabel: { fontSize: 11.5, fontWeight: '600', color: colors.textMuted, marginTop: 2 },
});
