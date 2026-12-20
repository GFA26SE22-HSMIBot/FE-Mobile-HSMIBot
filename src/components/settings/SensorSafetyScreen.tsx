import { useAppTheme } from '../../theme/ThemeProvider';
import type { RobotSnapshot } from '../overview/useRobotSnapshot';
import { readingState } from '../../services/sensorFreshness';
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  AlertTriangle,
  ArrowLeft,
  Droplets,
  Flame,
  Info,
  RefreshCw,
  Thermometer,
  Wind,
} from 'lucide-react-native';
import { HouseDetail } from '../../services/houseApi';
import { type AccessState } from '../../services/houseAccess';
import { alertApi, AlertItem } from '../../services/alertApi';
import { sanitizeAlertMessage } from '../../services/alertDisplay';
import { EnvironmentReading } from '../../services/runtimeClient';
import { sensorApi, SensorMetricCatalogItem, SensorThresholdItem, MqReading, MqHistoryPoint, MqSensor } from '../../services/sensorApi';
import { cardShadow, colors, radius } from '../../theme/tokens';
import { formatDateTime } from '../../utils/dateTime';

interface SensorSafetyScreenProps {
  snapshot?: RobotSnapshot;
  refreshRobot: () => Promise<void>;
  robotKnown: boolean;
  house: HouseDetail | null;
  historyAccess: AccessState;
  robotConnected: boolean;
  lang: 'vi' | 'en';
  onBack: () => void;
}

type MetricKey = 'TEMPERATURE' | 'HUMIDITY' | 'MQ2' | 'MQ135';

function matchAlertForMetric(alerts: AlertItem[], key: MetricKey): AlertItem | null {
  const keywords: Record<MetricKey, RegExp> = {
    TEMPERATURE: /temp|nhiệt|nóng|fire|cháy/i,
    HUMIDITY: /humid|ẩm/i,
    MQ2: /gas|propane|mq-?2\b/i,
    MQ135: /air_quality|không khí|mq-?135|CO₂/i,
  };
  const rx = keywords[key];
  return (
    alerts.find((a) => rx.test(`${a.type || ''} ${a.title || ''} ${a.message || ''}`)) || null
  );
}

export const SensorSafetyScreen: React.FC<SensorSafetyScreenProps> = ({
  house,
  snapshot, refreshRobot, robotKnown,
  historyAccess,
  robotConnected,
  lang,
  onBack,
}) => {
  const { themed, ink, surface } = useAppTheme();
  const styles = themed(lightStyles);
  const vi = lang === 'vi';
  const houseId = house?.house.houseId ?? null;

  const status = snapshot?.statuses.find(s => s.online) ?? snapshot?.statuses[0] ?? null;
  const [thresholds, setThresholds] = useState<SensorThresholdItem[]>([]);
  const [metrics, setMetrics] = useState<Record<string, SensorMetricCatalogItem>>({});
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadData = useCallback(
    async (isRefresh = false, signal?: AbortSignal) => {
      if (!houseId) {
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      try {
        const [_, thresholdRes, metricRes, alertRes] = await Promise.allSettled([
          isRefresh ? refreshRobot() : Promise.resolve(),
          sensorApi.getThresholds(houseId, signal),
          sensorApi.getMetrics(houseId, signal),
          historyAccess === 'allowed'
            ? alertApi.listAlerts({ houseId, page: 0, size: 20, sort: 'createdAt,desc' })
            : Promise.resolve(null),
        ]);
        if (signal?.aborted) return;
        if (thresholdRes.status === 'fulfilled') setThresholds(thresholdRes.value);
        if (metricRes.status === 'fulfilled') setMetrics(metricRes.value);
        if (alertRes.status === 'fulfilled' && alertRes.value) {
          setAlerts(alertRes.value.content || []);
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [houseId, historyAccess, refreshRobot],
  );

  useEffect(() => {
    if (historyAccess !== 'allowed') setAlerts([]);
    const controller = new AbortController();
    void loadData(false, controller.signal);
    return () => controller.abort();
  }, [loadData, historyAccess]);

  const robotId = status?.robotId ?? null;
  const [mq, setMq] = useState<MqReading[]>([]);
  const [historySensor, setHistorySensor] = useState<MqSensor | null>(null);
  const [mqHistory, setMqHistory] = useState<MqHistoryPoint[] | null>(null);
  const [historyError, setHistoryError] = useState(false);
  useEffect(() => {
    setMq([]);
    setHistorySensor(null);
    if (!houseId || !robotId) return;
    const controller = new AbortController();
    let pending = false;
    const refresh = async () => {
      if (pending) return;
      pending = true;
      try {
        const data = await sensorApi.mqAdc(houseId, robotId, controller.signal);
        if (!controller.signal.aborted) setMq(data);
      } catch {
        if (!controller.signal.aborted) setMq([]);
      } finally { pending = false; }
    };
    void refresh();
    const timer = setInterval(refresh, 5000);
    return () => { controller.abort(); clearInterval(timer); };
  }, [houseId, robotId]);

  useEffect(() => {
    setMqHistory(null);
    setHistoryError(false);
    if (!houseId || !robotId || !historySensor) return;
    const controller = new AbortController();
    sensorApi.mqHistory(houseId, robotId, historySensor, controller.signal).then(data => {
      if (!controller.signal.aborted) setMqHistory(data);
    }).catch(() => {
      if (!controller.signal.aborted) setHistoryError(true);
    });
    return () => controller.abort();
  }, [houseId, robotId, historySensor]);

  const envRaw = status?.environment;
  const env = envRaw ? (envRaw.readings ?? envRaw) : null;

  const items: Array<{
    key: MetricKey;
    title: string;
    reading?: EnvironmentReading | null;
    unitLabel: string;
    icon: React.ReactNode;
    accentBg: string;
    friendlyValue: (val: number | null | undefined) => string;
  }> = [
    {
      key: 'TEMPERATURE',
      title: vi ? 'Nhiệt độ trong nhà' : 'Indoor Temperature',
      reading: env?.temperatureC,
      unitLabel: '°C',
      icon: <Thermometer size={20} color={ink("#D97706")} />,
      accentBg: '#FEF3C7',
      friendlyValue: (val) => (val !== null && val !== undefined ? `${val}°C` : '-- °C'),
    },
    {
      key: 'HUMIDITY',
      title: vi ? 'Độ ẩm không khí' : 'Air Humidity',
      reading: env?.humidityPct,
      unitLabel: '%',
      icon: <Droplets size={20} color={ink("#0284C7")} />,
      accentBg: '#E0F2FE',
      friendlyValue: (val) => (val !== null && val !== undefined ? `${val}%` : '-- %'),
    },
    {
      key: 'MQ2',
      title: 'MQ-2',
      reading: envRaw?.mq2Adc,
      unitLabel: 'ADC',
      icon: <Flame size={20} color={ink("#E11D48")} />,
      accentBg: '#FFE4E6',
      friendlyValue: (val) => `${val ?? '--'} ADC`,
    },
    {
      key: 'MQ135',
      title: 'MQ-135',
      reading: envRaw?.mq135Adc,
      unitLabel: 'ADC',
      icon: <Wind size={20} color={ink("#0D9488")} />,
      accentBg: '#CCFBF1',
      friendlyValue: (val) => `${val ?? '--'} ADC`,
    },
  ];

  const thresholdFor = (key: MetricKey) =>
    thresholds.find((t) => t.metricType?.toUpperCase() === key) ?? null;

  return (
    <View style={styles.container}>
      {/* Dedicated Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.headerIconBtn}>
          <ArrowLeft size={19} color={ink(colors.text)} />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {vi ? 'Cảm biến & Ngưỡng an toàn' : 'Sensors & Safety Thresholds'}
          </Text>
          <Text style={styles.headerSub} numberOfLines={1}>
            {house?.house.houseName || ''} ·{' '}
            {!robotKnown ? (vi ? 'Đang kiểm tra' : 'Checking') : robotConnected ? (vi ? 'Đang kết nối' : 'Connected') : vi ? 'Ngoại tuyến' : 'Offline'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => void loadData(true)}
          disabled={refreshing}
          style={styles.headerIconBtn}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color={ink(colors.primary)} />
          ) : (
            <RefreshCw size={17} color={ink(colors.text)} />
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => void loadData(true)} tintColor={ink(colors.primary)} />
        }
      >
        <View style={styles.infoBanner}>
          <Info size={16} color={ink(colors.primaryDark)} />
          <Text style={styles.infoBannerText}>
            {vi
              ? 'Màn hình hiển thị giá trị hiện tại, cảnh báo gần đây và ngưỡng an toàn. Để thay đổi ngưỡng, vui lòng chỉnh trên trang Web.'
              : 'View current readings, latest alerts, and safety thresholds. Threshold values can be adjusted on the Web portal.'}
          </Text>
        </View>

        {houseId != null && snapshot && (
          <Text style={styles.headerSub}>
            {envRaw?.receivedAt ? (vi ? 'Nhận số đo lúc ' : 'Readings received ')
              : (vi ? 'Kiểm tra lúc ' : 'Last checked ')}
            {formatDateTime(envRaw?.receivedAt || new Date(snapshot.fetchedAt).toISOString(), vi)}
          </Text>
        )}
        {!houseId ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              {vi ? 'Vui lòng chọn ngôi nhà để xem thông số cảm biến.' : 'Select a home to view sensor status.'}
            </Text>
          </View>
        ) : loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={ink(colors.primary)} />
            <Text style={styles.emptyText}>
              {vi ? 'Đang tải thông tin cảm biến...' : 'Loading sensor readings...'}
            </Text>
          </View>
        ) : (
          items.map((item) => {
            const adc = item.key === 'MQ2' || item.key === 'MQ135';
            const adcReading = adc ? mq.find(row => row.sensorType === item.key) : undefined;
            const th = thresholdFor(item.key);
            const catalog = metrics[item.key];
            const relatedAlert = historyAccess === 'allowed' ? matchAlertForMetric(alerts, item.key) : null;
            const readingStatus = readingState(item.reading?.status, status, snapshot?.fetchedAt ?? 0, Date.now());
            const badge =
              readingStatus === 'LIVE'
                ? { text: vi ? 'Đang đo trực tiếp' : 'Live', bg: colors.successSoft, fg: colors.successDark }
                : readingStatus === 'STALE'
                ? { text: vi ? 'Dữ liệu cũ' : 'Older', bg: colors.warningSoft, fg: colors.warningDark }
                : { text: vi ? 'Chưa có tín hiệu' : 'Waiting', bg: colors.surfaceMuted, fg: colors.textMuted };

            return (
              <View key={item.key} style={styles.sensorCard}>
                <View style={styles.cardTop}>
                  <View style={[styles.iconBox, { backgroundColor: surface(item.accentBg) }]}>{item.icon}</View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.cardTitle}>{item.title}</Text>
                    <Text style={styles.cardValue}>{item.friendlyValue(adc ? adcReading?.adc : item.reading?.value)}</Text>
                  </View>
                  <View style={[styles.badgePill, { backgroundColor: surface(badge.bg) }]}>
                    <Text style={[styles.badgeText, { color: ink(badge.fg) }]}>{adc ? adcReading?.status ?? 'UNAVAILABLE' : badge.text}</Text>
                  </View>
                </View>

                {/* Thresholds read-only */}
                <View style={styles.thresholdBox}>
                  <Text style={styles.thresholdHeading}>
                    {vi ? 'Ngưỡng cảnh báo đang áp dụng' : 'Configured Safety Thresholds'}
                  </Text>
                  {adc ? (
                    <>
                      {adcReading?.policy.warning == null ? (
                        <Text style={styles.thresholdEmpty}>{vi ? 'Chưa đặt ngưỡng riêng.' : 'No custom thresholds.'}</Text>
                      ) : (
                        <Text style={styles.thresholdVal}>
                          {vi ? 'Cảnh báo' : 'Warning'} {adcReading.policy.warning} · {vi ? 'Nghiêm trọng' : 'Critical'} {adcReading.policy.critical} ADC
                          {'\n'}{vi ? 'Ngưỡng hạ mức' : 'Clear limits'} {adcReading.policy.warningClear} / {adcReading.policy.criticalClear} ADC
                        </Text>
                      )}
                      <TouchableOpacity onPress={() => setHistorySensor(current => current === item.key ? null : item.key as MqSensor)}>
                        <Text style={styles.thresholdLabel}>{vi ? 'Lịch sử ADC' : 'ADC history'}</Text>
                      </TouchableOpacity>
                      {historySensor === item.key && (historyError ?
                        <Text style={styles.thresholdEmpty}>{vi ? 'Không tải được lịch sử.' : 'History unavailable.'}</Text>
                        : mqHistory?.length ? mqHistory.slice(0, 10).map(point => (
                          <Text style={styles.thresholdLabel} key={point.observedAt}>
                            {formatDateTime(point.observedAt, vi)} · {point.adc} ADC · {point.status}
                          </Text>
                        )) : <Text style={styles.thresholdEmpty}>
                          {mqHistory ? (vi ? 'Chưa có mẫu.' : 'No samples yet.') : (vi ? 'Đang tải…' : 'Loading…')}
                        </Text>)}
                    </>
                  ) : th ? (
                    <View style={styles.thresholdRow}>
                      <View style={styles.thresholdCol}>
                        <Text style={styles.thresholdLabel}>{vi ? 'Cảnh báo sớm' : 'Warning'}</Text>
                        <Text style={styles.thresholdVal}>
                          {th.configuration.warningThreshold}
                          {item.unitLabel ? ` ${item.unitLabel}` : ''}
                        </Text>
                      </View>
                      <View style={styles.thresholdCol}>
                        <Text style={styles.thresholdLabel}>{vi ? 'Nguy hiểm' : 'Critical'}</Text>
                        <Text style={[styles.thresholdVal, { color: ink(colors.dangerDark) }]}>
                          {th.configuration.criticalThreshold}
                          {item.unitLabel ? ` ${item.unitLabel}` : ''}
                        </Text>
                      </View>
                      <View style={styles.thresholdCol}>
                        <Text style={styles.thresholdLabel}>{vi ? 'Theo dõi' : 'Monitoring'}</Text>
                        <Text
                          style={[
                            styles.thresholdVal,
                            { color: ink(th.configuration.enabled ? colors.successDark : colors.textMuted) },
                          ]}
                        >
                          {th.configuration.enabled ? (vi ? 'Đang bật' : 'Active') : vi ? 'Đang tắt' : 'Paused'}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <Text style={styles.thresholdEmpty}>
                      {vi
                        ? `Chưa đặt ngưỡng cảnh báo riêng${
                            catalog ? ` (Dải đo: ${catalog.minimum} – ${catalog.maximum})` : ''
                          }.`
                        : 'No custom thresholds configured yet.'}
                    </Text>
                  )}
                </View>

                {/* Alert info per sensor */}
                <View style={styles.alertBox}>
                  {historyAccess !== 'allowed' ? (
                    <Text style={styles.alertMuted}>
                      {vi
                        ? 'Bạn chưa được cấp quyền xem lịch sử cảnh báo.'
                        : 'Alert history permission is required to view past alerts.'}
                    </Text>
                  ) : relatedAlert ? (
                    <View style={styles.alertRow}>
                      <AlertTriangle size={14} color={ink(colors.warningDark)} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.alertTitle} numberOfLines={1}>
                          {relatedAlert.title}
                        </Text>
                        <Text style={styles.alertSub} numberOfLines={2}>
                          {sanitizeAlertMessage(relatedAlert, vi)} · {formatDateTime(relatedAlert.createdAt, vi)}
                        </Text>
                      </View>
                    </View>
                  ) : (
                    <Text style={styles.alertOk}>
                      {vi ? 'Không có cảnh báo bất thường gần đây.' : 'No recent alerts for this sensor.'}
                    </Text>
                  )}
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
};

const lightStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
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
  headerIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center' },
  headerTitle: { fontSize: 15, fontWeight: '800', color: colors.text },
  headerSub: { fontSize: 11, fontWeight: '600', color: colors.textMuted, marginTop: 2 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radius.md,
    padding: 12,
  },
  infoBannerText: { flex: 1, fontSize: 12, color: colors.primaryDark, fontWeight: '500', lineHeight: 17 },
  loadingWrap: { paddingVertical: 40, alignItems: 'center', gap: 10 },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyText: { fontSize: 13, color: colors.textMuted, fontWeight: '600', textAlign: 'center' },
  sensorCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
    ...cardShadow,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconBox: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 12.5, fontWeight: '700', color: colors.textMuted },
  cardValue: { fontSize: 17, fontWeight: '800', color: colors.text, marginTop: 2 },
  badgePill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  badgeText: { fontSize: 11, fontWeight: '700' },
  thresholdBox: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
  },
  thresholdHeading: { fontSize: 11.5, fontWeight: '700', color: colors.textSub },
  thresholdRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  thresholdCol: { flex: 1 },
  thresholdLabel: { fontSize: 11, color: colors.textMuted },
  thresholdVal: { fontSize: 13.5, fontWeight: '800', color: colors.text, marginTop: 2 },
  thresholdEmpty: { fontSize: 12, color: colors.textMuted },
  alertBox: { paddingTop: 2 },
  alertRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.sm,
    padding: 10,
  },
  alertTitle: { fontSize: 12.5, fontWeight: '700', color: colors.warningDark },
  alertSub: { fontSize: 11.5, color: colors.textSub, marginTop: 2 },
  alertOk: { fontSize: 12, color: colors.successDark, fontWeight: '600' },
  alertMuted: { fontSize: 12, color: colors.textMuted },
});
