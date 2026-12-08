import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Easing,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Activity,
  BatteryCharging,
  Bot,
  ChevronRight,
  Droplets,
  Flame,
  Navigation,
  Play,
  Radio,
  ShieldAlert,
  Thermometer,
  Video,
  Wind,
} from 'lucide-react-native';
import { HouseDetail } from '../../services/houseApi';
import { featureAccessMessage, type AccessState } from '../../services/houseAccess';
import { alertApi, AlertItem } from '../../services/alertApi';
import { OverviewSkeleton } from '../common/Skeleton';
import { runtimeApi } from '../../services/runtimeApi';
import { EnvironmentReading, Mission, Robot, RobotStatus } from '../../services/runtimeClient';
import { formatTimeOnly } from '../../utils/dateTime';

export type OverviewTargetTab = 'stream' | 'workflow' | 'alerts';

interface OverviewPanelProps {
  house: HouseDetail | null;
  houses: HouseDetail[];
  houseLoading?: boolean;
  historyAccess: AccessState;
  onSelectHouse: (house: HouseDetail) => void;
  onNavigateTab: (tab: OverviewTargetTab) => void;
  onUnreadCountChange?: (count: number) => void;
  lang: 'vi' | 'en';
}

function deriveBatteryPct(status: RobotStatus | null): number | null {
  if (!status?.online) return null;
  if (typeof status.batteryLevel === 'number' && Number.isFinite(status.batteryLevel)) {
    return Math.max(0, Math.min(100, Math.round(status.batteryLevel)));
  }
  return null;
}

export const OverviewPanel: React.FC<OverviewPanelProps> = ({
  house,
  houses,
  houseLoading = false,
  historyAccess,
  onSelectHouse,
  onNavigateTab,
  onUnreadCountChange,
  lang,
}) => {
  const vi = lang === 'vi';
  const houseId = house?.house.houseId ?? null;

  const [robots, setRobots] = useState<Robot[]>([]);
  const [statuses, setStatuses] = useState<RobotStatus[]>([]);
  const [latestMission, setLatestMission] = useState<Mission | null>(null);
  const [unreadAlerts, setUnreadAlerts] = useState<AlertItem[]>([]);
  const [unreadTotal, setUnreadTotal] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [foreground, setForeground] = useState<boolean>(AppState.currentState !== 'background');

  // Subtle radar pulse animation for live robot telemetry
  const pulseScale = useRef(new Animated.Value(1)).current;
  const pulseOpacity = useRef(new Animated.Value(0.65)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.parallel([
        Animated.timing(pulseScale, {
          toValue: 1.75,
          duration: 1800,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulseOpacity, {
          toValue: 0,
          duration: 1800,
          easing: Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseOpacity, pulseScale]);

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
    [houseId, historyAccess, onUnreadCountChange]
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
  const primaryRobot =
    robots.find((r) => r.robotId === primaryStatus?.robotId) ?? robots[0] ?? null;
  const isOnline = Boolean(primaryStatus?.online);
  const batteryPct = deriveBatteryPct(primaryStatus);
  const envRaw = primaryStatus?.environment;
  const env = envRaw ? (envRaw.readings ?? envRaw) : null;

  const sensorCards: Array<{
    key: string;
    label: string;
    unit: string;
    reading?: EnvironmentReading | null;
    icon: React.ReactNode;
    accentBg: string;
  }> = [
    {
      key: 'temp',
      label: vi ? 'Nhiệt độ' : 'Temperature',
      unit: '°C',
      reading: env?.temperatureC,
      icon: <Thermometer size={18} color="#D97706" />,
      accentBg: '#FEF3C7',
    },
    {
      key: 'smoke',
      label: vi ? 'Khói' : 'Smoke',
      unit: 'ADC',
      reading: env?.mq2RawAdc,
      icon: <Flame size={18} color="#E11D48" />,
      accentBg: '#FFE4E6',
    },
    {
      key: 'humidity',
      label: vi ? 'Độ ẩm' : 'Humidity',
      unit: '%',
      reading: env?.humidityPct,
      icon: <Droplets size={18} color="#0284C7" />,
      accentBg: '#E0F2FE',
    },
    {
      key: 'air',
      label: vi ? 'Không khí' : 'Air quality',
      unit: 'ADC',
      reading: env?.mq135RawAdc,
      icon: <Wind size={18} color="#0D9488" />,
      accentBg: '#CCFBF1',
    },
  ];

  const statusBadge = (status?: string) => {
    if (status === 'LIVE') return { text: 'LIVE', bg: '#DCFCE7', fg: '#15803D' };
    if (status === 'STALE') return { text: vi ? 'CŨ' : 'STALE', bg: '#FEF3C7', fg: '#B45309' };
    return { text: vi ? 'CHỜ' : 'N/A', bg: '#F1F5F9', fg: '#64748B' };
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={() => void loadData(true)} tintColor="#2563EB" />
      }
    >
      {(houseLoading || loading) && robots.length === 0 && statuses.length === 0 ? (
        <OverviewSkeleton />
      ) : (
        <>
      {!houseId ? (
        <View style={styles.emptyCard}>
          <Bot size={36} color="#94A3B8" />
          <Text style={styles.emptyTitle}>{vi ? 'Chưa có ngôi nhà nào' : 'No House Selected'}</Text>
          <Text style={styles.emptySub}>
            {vi
              ? 'Tài khoản hiện chưa tham gia ngôi nhà nào. Vui lòng tạo hoặc chấp nhận lời mời trên Web.'
              : 'This account is not linked to a house yet.'}
          </Text>
        </View>
      ) : (
        <>
          {/* 1. Robot Status Hero Card with Animated Radar Pulse */}
          <View style={styles.heroCard}>
            <View style={styles.heroHeader}>
              <View style={styles.heroLeft}>
                <View style={styles.radarWrap}>
                  {isOnline && (
                    <Animated.View
                      style={[
                        styles.radarRing,
                        { transform: [{ scale: pulseScale }], opacity: pulseOpacity },
                      ]}
                    />
                  )}
                  <View style={[styles.robotIconBox, isOnline ? styles.robotIconOnline : styles.robotIconOffline]}>
                    <Bot size={22} color="#FFFFFF" />
                  </View>
                </View>
                <View>
                  <Text style={styles.heroTitle}>{primaryRobot?.robotName || 'HSMIBot'}</Text>
                  <Text style={styles.heroSub}>
                    {isOnline
                      ? vi
                        ? 'Đang kết nối trực tuyến'
                        : 'Connected online'
                      : vi
                      ? 'Robot đang ngoại tuyến'
                      : 'Robot offline'}
                  </Text>
                </View>
              </View>

              <View style={[styles.livePill, isOnline ? styles.livePillOn : styles.livePillOff]}>
                <View style={[styles.liveDot, { backgroundColor: isOnline ? '#16A34A' : '#94A3B8' }]} />
                <Text style={[styles.livePillText, { color: isOnline ? '#15803D' : '#64748B' }]}>
                  {isOnline ? 'ONLINE' : 'OFFLINE'}
                </Text>
              </View>
            </View>

            {/* Telemetry Row */}
            <View style={styles.telemetryGrid}>
              <View style={styles.telemetryBox}>
                <View style={styles.telemetryLabelRow}>
                  <BatteryCharging size={13} color="#2563EB" />
                  <Text style={styles.telemetryLabel}>{vi ? 'Pin' : 'Battery'}</Text>
                </View>
                <Text style={styles.telemetryValue}>
                  {batteryPct !== null ? `${batteryPct}%` : '—'}
                </Text>
                <Text style={styles.telemetryHint}>
                  {primaryStatus?.online && typeof primaryStatus.batteryVoltage === 'number'
                    ? `${primaryStatus.batteryVoltage.toFixed(1)}V`
                    : 'N/A'}
                </Text>
              </View>

              <View style={styles.telemetryBox}>
                <View style={styles.telemetryLabelRow}>
                  <Navigation size={13} color="#2563EB" />
                  <Text style={styles.telemetryLabel}>{vi ? 'Tọa độ' : 'Pose'}</Text>
                </View>
                <Text style={styles.telemetryValue}>
                  {primaryStatus?.pose
                    ? `${primaryStatus.pose.x.toFixed(1)}, ${primaryStatus.pose.y.toFixed(1)}`
                    : '—'}
                </Text>
                <Text style={styles.telemetryHint}>
                  {primaryStatus?.navigation?.armed
                    ? vi
                      ? 'Đang di chuyển'
                      : 'Active'
                    : vi
                    ? 'Đang chờ'
                    : 'Standby'}
                </Text>
              </View>

              <View style={styles.telemetryBox}>
                <View style={styles.telemetryLabelRow}>
                  <Radio size={13} color="#2563EB" />
                  <Text style={styles.telemetryLabel}>{vi ? 'Cập nhật' : 'Updated'}</Text>
                </View>
                <Text style={styles.telemetryValue}>
                  {formatTimeOnly(primaryStatus?.lastSeenAt, vi)}
                </Text>
                <Text style={styles.telemetryHint}>{isOnline ? (vi ? 'Trực tiếp' : 'Live') : (vi ? 'Đã lưu' : 'Saved')}</Text>
              </View>
            </View>

            {/* Quick Action Buttons */}
            <View style={styles.heroActions}>
              <TouchableOpacity
                style={styles.heroPrimaryBtn}
                activeOpacity={0.85}
                onPress={() => onNavigateTab('stream')}
              >
                <Video size={15} color="#1E3A8A" />
                <Text style={styles.heroPrimaryText}>{vi ? 'Xem Stream' : 'Live Stream'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.heroSecondaryBtn}
                activeOpacity={0.85}
                onPress={() => onNavigateTab('workflow')}
              >
                <Play size={15} color="#FFFFFF" />
                <Text style={styles.heroSecondaryText}>{vi ? 'Chạy Workflow' : 'Run Workflow'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 2. Live Environment Sensors Grid */}
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {vi ? 'CẢM BIẾN MÔI TRƯỜNG' : 'ENVIRONMENT SENSORS'}
            </Text>
            {loading && <ActivityIndicator size="small" color="#2563EB" />}
          </View>

          <View style={styles.sensorGrid}>
            {sensorCards.map((card) => {
              const badge = statusBadge(card.reading?.status);
              const valStr =
                card.reading?.value !== null && card.reading?.value !== undefined
                  ? `${card.reading.value} ${card.unit}`
                  : `-- ${card.unit}`;
              return (
                <View key={card.key} style={styles.sensorCard}>
                  <View style={styles.sensorTop}>
                    <View style={[styles.sensorIconBox, { backgroundColor: card.accentBg }]}>
                      {card.icon}
                    </View>
                    <View style={[styles.sensorBadge, { backgroundColor: badge.bg }]}>
                      <Text style={[styles.sensorBadgeText, { color: badge.fg }]}>{badge.text}</Text>
                    </View>
                  </View>
                  <Text style={styles.sensorVal}>{valStr}</Text>
                  <Text style={styles.sensorLabel}>{card.label}</Text>
                </View>
              );
            })}
          </View>

          {/* 3. Latest Mission & Alerts Shortcut Cards */}
          <Text style={styles.sectionTitle}>
            {vi ? 'HOẠT ĐỘNG & CẢNH BÁO' : 'ACTIVITY & ALERTS'}
          </Text>

          <TouchableOpacity
            style={styles.summaryCard}
            activeOpacity={0.85}
            onPress={() => onNavigateTab('workflow')}
          >
            <View style={[styles.summaryIconBox, { backgroundColor: '#EFF6FF' }]}>
              <Activity size={20} color="#2563EB" />
            </View>
            <View style={styles.summaryBody}>
              <Text style={styles.summaryTitle}>
                {historyAccess !== 'allowed'
                  ? (vi ? 'Lịch sử nhiệm vụ' : 'Mission history')
                  : latestMission ? latestMission.name : vi ? 'Chưa có nhiệm vụ nào' : 'No missions yet'}
              </Text>
              <Text style={styles.summarySub}>
                {historyAccess !== 'allowed'
                  ? featureAccessMessage('missionHistory', historyAccess, vi)
                  : latestMission
                  ? `${vi ? 'Trạng thái' : 'Status'}: ${latestMission.status} · ${formatTimeOnly(
                      latestMission.createdAt,
                      vi
                    )}`
                  : vi
                  ? 'Nhấn để chọn Workflow và khởi chạy Robot'
                  : 'Tap to choose and run a Workflow'}
              </Text>
            </View>
            <ChevronRight size={18} color="#94A3B8" />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.summaryCard, historyAccess === 'allowed' && unreadTotal > 0 && styles.summaryCardAlert]}
            activeOpacity={0.85}
            onPress={() => onNavigateTab('alerts')}
          >
            <View
              style={[
                styles.summaryIconBox,
                { backgroundColor: unreadTotal > 0 ? '#FEE2E2' : '#F1F5F9' },
              ]}
            >
              <ShieldAlert size={20} color={unreadTotal > 0 ? '#DC2626' : '#64748B'} />
            </View>
            <View style={styles.summaryBody}>
              <Text style={styles.summaryTitle}>
                {historyAccess !== 'allowed'
                  ? (vi ? 'Nhật ký sự cố' : 'Incident history')
                  : unreadTotal > 0
                  ? vi
                    ? `${unreadTotal} cảnh báo chưa đọc`
                    : `${unreadTotal} unread alerts`
                  : vi
                  ? 'Không có cảnh báo mới'
                  : 'No unread alerts'}
              </Text>
              <Text style={styles.summarySub} numberOfLines={historyAccess === 'allowed' ? 1 : undefined}>
                {historyAccess !== 'allowed'
                  ? featureAccessMessage('alertHistory', historyAccess, vi)
                  : unreadAlerts[0]
                  ? unreadAlerts[0].title
                  : vi
                  ? 'Hệ thống an ninh & cháy nổ đang bình thường'
                  : 'Security & fire monitoring is normal'}
              </Text>
            </View>
            <ChevronRight size={18} color="#94A3B8" />
          </TouchableOpacity>
        </>
      )}
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 28, gap: 12 },
  houseRow: { gap: 8, paddingBottom: 4 },
  houseChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  houseChipActive: { backgroundColor: '#EFF6FF', borderColor: '#3B82F6' },
  houseChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  houseChipTextActive: { color: '#1D4ED8' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 12,
  },
  emptyTitle: { fontSize: 15, fontWeight: '900', color: '#0F172A', marginTop: 12 },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', marginTop: 6, lineHeight: 18 },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#DBEAFE',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 16,
    elevation: 4,
    gap: 16,
  },
  heroHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  radarWrap: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center' },
  radarRing: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#60A5FA',
  },
  robotIconBox: {
    width: 44,
    height: 44,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  robotIconOnline: { backgroundColor: '#2563EB' },
  robotIconOffline: { backgroundColor: '#94A3B8' },
  heroTitle: { fontSize: 17, fontWeight: '900', color: '#0F172A' },
  heroSub: { fontSize: 11, color: '#64748B', fontWeight: '600', marginTop: 2 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  livePillOn: { backgroundColor: '#DCFCE7' },
  livePillOff: { backgroundColor: '#F1F5F9' },
  liveDot: { width: 7, height: 7, borderRadius: 4 },
  livePillText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  telemetryGrid: { flexDirection: 'row', gap: 8 },
  telemetryBox: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 16,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  telemetryLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  telemetryLabel: { fontSize: 10, fontWeight: '700', color: '#64748B' },
  telemetryValue: { fontSize: 15, fontWeight: '900', color: '#0F172A', marginTop: 6 },
  telemetryHint: { fontSize: 10, color: '#64748B', fontWeight: '600', marginTop: 2 },
  heroActions: { flexDirection: 'row', gap: 10 },
  heroPrimaryBtn: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    borderRadius: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroPrimaryText: { fontSize: 13, fontWeight: '900', color: '#1D4ED8' },
  heroSecondaryBtn: {
    flex: 1,
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  heroSecondaryText: { fontSize: 13, fontWeight: '900', color: '#FFFFFF' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '900',
    color: '#64748B',
    letterSpacing: 0.8,
    marginTop: 4,
    paddingHorizontal: 2,
  },
  sensorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  sensorCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 13,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  sensorTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  sensorIconBox: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  sensorBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
  sensorBadgeText: { fontSize: 9, fontWeight: '900' },
  sensorVal: { fontSize: 16, fontWeight: '900', color: '#0F172A' },
  sensorLabel: { fontSize: 11, fontWeight: '700', color: '#64748B', marginTop: 2 },
  summaryCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  summaryCardAlert: { borderColor: '#FCA5A5', backgroundColor: '#FEF2F2' },
  summaryIconBox: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  summaryBody: { flex: 1 },
  summaryTitle: { fontSize: 13, fontWeight: '900', color: '#0F172A' },
  summarySub: { fontSize: 11, color: '#64748B', fontWeight: '600', marginTop: 2 },
});
