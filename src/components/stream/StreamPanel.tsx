import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Image,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  Maximize2,
  Minimize2,
  Navigation,
  Play,
  ShieldAlert,
  Square,
  UserCheck,
  Video,
  ZoomIn,
} from 'lucide-react-native';
import { HouseDetail } from '../../services/houseApi';
import { LiveRecognitionEvent, robotApi } from '../../services/robotApi';
import { runtimeApi } from '../../services/runtimeApi';
import { RobotStatus } from '../../services/runtimeClient';
import { useAppTranslation } from '../../i18n';
import { formatDateTime } from '../../utils/dateTime';
import { StreamSkeleton } from '../common/Skeleton';
import { toast } from '../common/ToastHost';
import { MjpegCanvasPlayer } from './MjpegCanvasPlayer';
import { isHousePolicyDenied, type AccessState } from '../../services/houseAccess';
import { HouseAccessNotice } from '../common/HouseAccessNotice';

interface StreamPanelProps {
  house: HouseDetail | null;
  lang: 'vi' | 'en';
  onOpenStrangerAlert?: (event: LiveRecognitionEvent) => void;
  liveAccess: AccessState;
  historyAccess: AccessState;
  mediaAccess: AccessState;
  onRetryAccess: () => void;
}

function findSequence(buf: Uint8Array, seq: number[], start = 0): number {
  outer: for (let i = start; i <= buf.length - seq.length; i++) {
    for (let j = 0; j < seq.length; j++) {
      if (buf[i + j] !== seq[j]) continue outer;
    }
    return i;
  }
  return -1;
}

export const StreamPanel: React.FC<StreamPanelProps> = ({
  house, lang, onOpenStrangerAlert, liveAccess, historyAccess, mediaAccess, onRetryAccess,
}) => {
  const vi = lang === 'vi';
  const { t } = useAppTranslation('camera');
  const houseId = house?.house.houseId ?? null;
  const canViewLive = liveAccess === 'allowed';
  const canReadHistory = historyAccess === 'allowed';
  const canViewEvidence = canReadHistory && mediaAccess === 'allowed';

  const [robotId, setRobotId] = useState<number | null>(null);
  const [robotStatus, setRobotStatus] = useState<RobotStatus | null>(null);
  const [streaming, setStreaming] = useState<boolean>(false);
  const [connecting, setConnecting] = useState<boolean>(false);
  const [nativeStreamConfig, setNativeStreamConfig] = useState<{ url: string; token: string } | null>(null);
  const [webFrameUri, setWebFrameUri] = useState<string | null>(null);
  const [streamError, setStreamError] = useState<string>('');
  const [fps, setFps] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [fullscreen, setFullscreen] = useState<boolean>(false);
  const [faceEvents, setFaceEvents] = useState<LiveRecognitionEvent[] | 'unavailable' | null>(null);
  const [evidenceUris, setEvidenceUris] = useState<Record<number, string>>({});
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [foreground, setForeground] = useState<boolean>(AppState.currentState !== 'background');

  const { width: winW, height: winH } = useWindowDimensions();
  const streamAbortRef = useRef<AbortController | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const connectedToastRef = useRef<boolean>(false);
  const metadataControllerRef = useRef<AbortController | null>(null);
  const loadedEvidenceRef = useRef<Set<number>>(new Set());
  const livePulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!canViewLive) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(livePulse, { toValue: 0.3, duration: 750, useNativeDriver: true }),
        Animated.timing(livePulse, { toValue: 1, duration: 750, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [canViewLive, livePulse]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    return () => sub.remove();
  }, []);

  const stopStream = useCallback(() => {
    streamAbortRef.current?.abort();
    streamAbortRef.current = null;
    if (Platform.OS === 'web' && objectUrlRef.current && typeof URL !== 'undefined') {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    setStreaming(false);
    setConnecting(false);
    setNativeStreamConfig(null);
    setWebFrameUri(null);
    connectedToastRef.current = false;
    setFps(0);
  }, []);

  useEffect(() => {
    stopStream();
    setFullscreen(false);
    setStreamError('');
    if (!houseId) {
      setRobotId(null);
      setRobotStatus(null);
      setFaceEvents([]);
      setInitialLoading(false);
    } else {
      setInitialLoading(true);
    }
    return stopStream;
  }, [houseId, canViewLive, stopStream]);

  useEffect(() => {
    if (!canReadHistory) setFaceEvents(null);
    if (!canViewEvidence) setEvidenceUris({});
  }, [canReadHistory, canViewEvidence]);

  const loadMetadata = useCallback(
    async (pull = false) => {
      const signal = metadataControllerRef.current?.signal;
      if (!houseId || !signal || signal.aborted) return;
      const loadedEvidence = loadedEvidenceRef.current;
      if (pull) setRefreshing(true);
      await Promise.allSettled([
        canViewLive && Promise.allSettled([
          runtimeApi.robots(houseId, signal),
          runtimeApi.robotStatuses(houseId, signal),
        ]).then(([robotsRes, statusesRes]) => {
          if (signal.aborted) return;
          const robots = robotsRes.status === 'fulfilled' ? robotsRes.value : [];
          const statuses = statusesRes.status === 'fulfilled' ? statusesRes.value : [];
          const primaryStatus = statuses.find((status) => status.online) ?? statuses[0] ?? null;
          setRobotStatus(primaryStatus);
          setRobotId(primaryStatus?.robotId ?? robots[0]?.robotId ?? null);
          setInitialLoading(false);
        }),
        canReadHistory && robotApi.listLiveRecognitionEvents(houseId, 5, signal).then((events) => {
          if (signal.aborted) return;
          setFaceEvents(events);
          if (!canViewEvidence) return;
          for (const event of events) {
            if (!event.hasEvidence || loadedEvidence.has(event.eventId)) continue;
            loadedEvidence.add(event.eventId);
            void robotApi
              .fetchLiveRecognitionEvidenceDataUri(houseId, event.eventId, signal)
              .then((uri) => {
                if (uri && !signal.aborted) {
                  setEvidenceUris((prev) => ({ ...prev, [event.eventId]: uri }));
                } else if (!uri) {
                  loadedEvidence.delete(event.eventId);
                }
              })
              .catch(() => loadedEvidence.delete(event.eventId));
          }
        }).catch((err) => {
          if (signal.aborted) return;
          if (isHousePolicyDenied(err)) {
            setFaceEvents(null);
            onRetryAccess();
            return;
          }
          setFaceEvents((previous) => previous ?? 'unavailable');
        }),
      ]);
      if (!signal.aborted) setRefreshing(false);
    },
    [houseId, canViewLive, canReadHistory, canViewEvidence, onRetryAccess],
  );

  useEffect(() => {
    setRefreshing(false);
    if (!foreground || !houseId || (!canViewLive && !canReadHistory)) return;
    const controller = new AbortController();
    metadataControllerRef.current = controller;
    loadedEvidenceRef.current = new Set();
    void loadMetadata();
    const timer = setInterval(() => void loadMetadata(), 4000);
    return () => {
      clearInterval(timer);
      controller.abort();
      metadataControllerRef.current = null;
    };
  }, [canViewLive, canReadHistory, foreground, houseId, loadMetadata]);

  const startStream = async () => {
    if (!canViewLive) return;
    if (!robotId) {
      setStreamError(vi ? 'Chưa có Robot được gán cho nhà này.' : 'No Robot assigned to this house.');
      return;
    }
    stopStream();
    setStreamError('');
    setConnecting(true);
    setStreaming(true);

    const controller = new AbortController();
    streamAbortRef.current = controller;

    try {
      const camStatus = await robotApi.getCameraStatus(robotId, controller.signal);
      if (controller.signal.aborted) return;
      const isReady =
        camStatus.streamAvailable ??
        camStatus.cameraConnected ??
        camStatus.available ??
        (camStatus.status === 'AVAILABLE' || camStatus.status === 'STREAM_UNAVAILABLE');
      if (!isReady) {
        throw new Error(
          camStatus.message ||
            (vi ? 'Camera Robot đang tắt hoặc chưa sẵn sàng.' : 'Robot camera is currently offline.')
        );
      }

      if (Platform.OS !== 'web') {
        const src = await robotApi.getCameraStreamSource(robotId);
        if (controller.signal.aborted) return;
        const token = (src.headers.Authorization || '').replace(/^Bearer\s+/i, '');
        setNativeStreamConfig({ url: src.uri, token });
        return;
      }

      const res = await robotApi.openCameraStream(robotId, controller.signal);
      if (!res.ok || !res.body) {
        throw new Error(vi ? `Không mở được luồng camera (HTTP ${res.status})` : `Stream failed (HTTP ${res.status})`);
      }

      const reader = res.body.getReader();
      toast.success(
        vi ? 'Đã kết nối camera trực tiếp.' : 'Live camera stream connected.',
        vi ? 'Stream' : 'Stream'
      );

      let buffer = new Uint8Array(0);
      let frameCount = 0;
      let windowStart = Date.now();

      while (!controller.signal.aborted) {
        const { done, value } = await reader.read();
        if (done) break;
        if (!value || value.length === 0) continue;

        const merged = new Uint8Array(buffer.length + value.length);
        merged.set(buffer, 0);
        merged.set(value, buffer.length);
        buffer = merged;

        while (true) {
          let jpeg: Uint8Array | null = null;
          const headerSep = findSequence(buffer, [0x0d, 0x0a, 0x0d, 0x0a]);
          if (headerSep >= 0) {
            let headerStr = '';
            for (let i = 0; i < headerSep; i++) headerStr += String.fromCharCode(buffer[i]);
            const clMatch = /content-length:\s*(\d+)/i.exec(headerStr);
            if (clMatch) {
              const contentLen = parseInt(clMatch[1], 10);
              const bodyStart = headerSep + 4;
              if (buffer.length < bodyStart + contentLen) break;
              jpeg = buffer.slice(bodyStart, bodyStart + contentLen);
              buffer = buffer.slice(bodyStart + contentLen);
            }
          }
          if (!jpeg) break;

          const nextUrl = URL.createObjectURL(new Blob([jpeg as unknown as BlobPart], { type: 'image/jpeg' }));
          if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
          objectUrlRef.current = nextUrl;
          setWebFrameUri(nextUrl);
          setConnecting(false);

          frameCount += 1;
          const now = Date.now();
          if (now - windowStart >= 1000) {
            setFps(Math.round((frameCount * 1000) / (now - windowStart)));
            frameCount = 0;
            windowStart = now;
          }
        }
      }
    } catch (err: any) {
      if (!controller.signal.aborted) {
        const denied = isHousePolicyDenied(err);
        const msg = denied ? t('permissions.live.denied') :
          err?.message || (vi ? 'Mất kết nối luồng camera.' : 'Camera stream disconnected.');
        setStreamError(msg);
        setStreaming(false);
        setConnecting(false);
        toast.error(msg, vi ? 'Lỗi Stream' : 'Stream Error');
        if (denied) onRetryAccess();
      }
    }
  };

  const yawDeg =
    robotStatus?.pose && typeof robotStatus.pose.yaw === 'number'
      ? Math.round((((robotStatus.pose.yaw * 180) / Math.PI) % 360 + 360) % 360)
      : null;

  const handleNativeLive = useCallback(() => {
    setConnecting(false);
    if (!connectedToastRef.current) {
      connectedToastRef.current = true;
      toast.success(
        vi ? 'Đã kết nối camera trực tiếp.' : 'Live camera stream connected.',
        vi ? 'Stream' : 'Stream'
      );
    }
  }, [vi]);

  const handleNativeError = useCallback(
    (msg: string, code?: string) => {
      const denied = code === 'HOUSE_POLICY_DENIED';
      const displayMsg = denied ? t('permissions.live.denied') : msg;
      setStreamError(displayMsg);
      setStreaming(false);
      setConnecting(false);
      setNativeStreamConfig(null);
      toast.error(displayMsg, vi ? 'Lỗi Stream' : 'Stream Error');
      if (denied) onRetryAccess();
    },
    [onRetryAccess, t, vi]
  );

  const renderVideoSurface = (isFs: boolean) => {
    const showStandby = !streaming || connecting || (Platform.OS === 'web' && !webFrameUri);

    return (
      <>
        {Platform.OS !== 'web' && streaming && nativeStreamConfig && isFs === fullscreen ? (
          <MjpegCanvasPlayer
            streamUrl={nativeStreamConfig.url}
            accessToken={nativeStreamConfig.token}
            zoom={zoom}
            onLive={handleNativeLive}
            onFps={setFps}
            onError={handleNativeError}
          />
        ) : null}

        {Platform.OS === 'web' && webFrameUri ? (
          <Image
            source={{ uri: webFrameUri }}
            style={[styles.streamImage, { transform: [{ scale: zoom }] }]}
            resizeMode="contain"
          />
        ) : null}

        {showStandby ? (
          <View style={[styles.standbyOverlay, { zIndex: 5 }]}>
            <View style={styles.standbyIconBox}>
              <Video size={28} color="#60A5FA" />
            </View>
            <Text style={styles.standbyTitle}>
              {connecting
                ? vi
                  ? 'Đang kết nối luồng MJPEG...'
                  : 'Connecting MJPEG stream...'
                : vi
                ? 'Camera trực tiếp đang chờ'
                : 'Live Camera Standby'}
            </Text>
            <Text style={styles.standbySub}>
              {robotStatus?.online
                ? vi
                  ? 'Nhấn "Bật Stream" để xem trực tiếp từ Robot'
                  : 'Tap "Start Stream" to watch live robot feed'
                : vi
                ? 'Robot hiện đang ngoại tuyến'
                : 'Robot is currently offline'}
            </Text>
          </View>
        ) : null}
      </>
    );
  };

  const renderViewportHud = (isFs: boolean) => (
    <>
      <View style={styles.hudTop}>
        <View style={styles.hudBadge}>
          <Animated.View
            style={[
              styles.hudDot,
              {
                backgroundColor: streaming && !connecting ? '#22C55E' : '#94A3B8',
                opacity: streaming && !connecting ? livePulse : 1,
              },
            ]}
          />
          <Text style={styles.hudText}>
            {streaming && !connecting
              ? `LIVE • ${fps > 0 ? `${fps} FPS` : 'MJPEG'}`
              : 'STANDBY'}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.zoomBtn}
          onPress={() => setZoom((z) => (z >= 2 ? 1 : Number((z + 0.5).toFixed(1))))}
        >
          <ZoomIn size={13} color="#FFFFFF" />
          <Text style={styles.hudText}>{zoom.toFixed(1)}x</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.hudBottom}>
        <View style={styles.poseRow}>
          <Navigation size={12} color="#60A5FA" />
          <Text style={styles.poseText}>
            X: {robotStatus?.pose ? robotStatus.pose.x.toFixed(2) : '—'} m · Y:{' '}
            {robotStatus?.pose ? robotStatus.pose.y.toFixed(2) : '—'} m ·{' '}
            {yawDeg !== null ? `${yawDeg}°` : '—°'}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.fullscreenBtn}
          activeOpacity={0.8}
          onPress={() => setFullscreen(!isFs)}
          accessibilityLabel={isFs ? (vi ? 'Thu nhỏ' : 'Exit fullscreen') : (vi ? 'Phóng to ngang' : 'Fullscreen landscape')}
        >
          {isFs ? <Minimize2 size={15} color="#FFFFFF" /> : <Maximize2 size={15} color="#FFFFFF" />}
        </TouchableOpacity>
      </View>
    </>
  );

  const isPortrait = winH > winW;
  const accessPendingOrError =
    (liveAccess === 'checking' && historyAccess === 'checking') ||
    (liveAccess === 'unavailable' && historyAccess === 'unavailable');

  return (
    <>
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      refreshControl={(canViewLive || canReadHistory) ? (
        <RefreshControl refreshing={refreshing} onRefresh={() => void loadMetadata(true)} tintColor="#2563EB" />
      ) : undefined}
    >
      {accessPendingOrError ? (
        <HouseAccessNotice state={liveAccess} vi={vi} onRetry={onRetryAccess} />
      ) : (
        <>
          {liveAccess !== 'allowed' ? (
            <HouseAccessNotice
              state={liveAccess}
              vi={vi}
              message={t(`permissions.live.${liveAccess}`)}
              onRetry={onRetryAccess}
            />
          ) : initialLoading && !robotStatus ? (
            <StreamSkeleton />
          ) : (
            <>
              <View style={styles.viewport}>
                {renderVideoSurface(false)}
                {renderViewportHud(false)}
              </View>

              <View style={styles.controlRow}>
                {!streaming ? (
                  <TouchableOpacity
                    style={[styles.primaryBtn, !robotId && styles.btnDisabled]}
                    disabled={!robotId}
                    activeOpacity={0.85}
                    onPress={() => void startStream()}
                  >
                    <Play size={16} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>{vi ? 'Kích hoạt Stream Camera' : 'Start Camera Stream'}</Text>
                  </TouchableOpacity>
                ) : (
                  <TouchableOpacity
                    style={styles.stopBtn}
                    activeOpacity={0.85}
                    onPress={() => {
                      stopStream();
                      toast.info(vi ? 'Đã dừng phát camera trực tiếp.' : 'Live camera stream stopped.', 'Stream');
                    }}
                  >
                    <Square size={15} color="#FFFFFF" />
                    <Text style={styles.primaryBtnText}>{vi ? 'Dừng Stream' : 'Stop Stream'}</Text>
                  </TouchableOpacity>
                )}
              </View>

              {!!streamError && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{streamError}</Text>
                </View>
              )}
            </>
          )}

          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>
              {vi ? 'NHẬN DIỆN KHUÔN MẶT (MỚI NHẤT)' : 'LIVE FACE RECOGNITION'}
            </Text>
          </View>

          {historyAccess !== 'allowed' ? (
            <HouseAccessNotice
              state={historyAccess}
              vi={vi}
              message={t(`permissions.history.${historyAccess}`)}
              onRetry={onRetryAccess}
            />
          ) : faceEvents === null ? (
        <View style={styles.emptyCard}>
          <ActivityIndicator color="#2563EB" />
          <Text style={styles.emptyText}>{t('recognitionLoading')}</Text>
        </View>
      ) : faceEvents === 'unavailable' ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>{t('recognitionUnavailable')}</Text>
        </View>
      ) : faceEvents.length === 0 ? (
        <View style={styles.emptyCard}>
          <UserCheck size={24} color="#94A3B8" />
          <Text style={styles.emptyText}>
            {vi ? 'Chưa có sự kiện nhận diện khuôn mặt nào.' : 'No live face recognition events yet.'}
          </Text>
        </View>
      ) : (
        faceEvents.map((ev) => {
          const isUnknown = ev.status === 'UNKNOWN';
          const isKnown = ev.status === 'KNOWN' || ev.status === 'VISITOR';
          const pillBg = isUnknown ? '#FEE2E2' : isKnown ? '#DCFCE7' : '#FEF3C7';
          const pillFg = isUnknown ? '#B91C1C' : isKnown ? '#15803D' : '#B45309';
          const statusLabel =
            ev.status === 'UNKNOWN'
              ? vi
                ? 'Người lạ'
                : 'Stranger'
              : ev.status === 'KNOWN'
              ? vi
                ? 'Người nhà'
                : 'Family'
              : ev.status === 'VISITOR'
              ? vi
                ? 'Khách'
                : 'Visitor'
              : vi
              ? 'Chưa rõ'
              : 'Unverified';
          return (
            <TouchableOpacity
              key={ev.eventId}
              activeOpacity={isUnknown ? 0.78 : 1}
              disabled={!isUnknown}
              onPress={() => {
                if (isUnknown) onOpenStrangerAlert?.(ev);
              }}
              style={styles.eventCard}
            >
              <View style={styles.eventRow}>
                <View style={[styles.eventIcon, { backgroundColor: pillBg }]}>
                  {isUnknown ? <ShieldAlert size={16} color={pillFg} /> : <UserCheck size={16} color={pillFg} />}
                </View>
                <View style={{ flex: 1 }}>
                  <View style={styles.eventTop}>
                    <Text style={styles.eventName}>
                      {ev.displayName || (isUnknown ? (vi ? 'Người lạ' : 'Unknown') : statusLabel)}
                    </Text>
                    <View style={[styles.statusPill, { backgroundColor: pillBg }]}>
                      <Text style={[styles.statusPillText, { color: pillFg }]}>{statusLabel}</Text>
                    </View>
                  </View>
                  <Text style={styles.eventMeta}>
                    {formatDateTime(ev.capturedAt, vi)}
                  </Text>
                </View>
              </View>
              {canViewEvidence && evidenceUris[ev.eventId] ? (
                <Image
                  source={{ uri: evidenceUris[ev.eventId] }}
                  style={styles.eventEvidenceImg}
                  resizeMode="cover"
                />
              ) : null}
            </TouchableOpacity>
          );
        })
      )}
        </>
      )}
    </ScrollView>

    <Modal
      visible={canViewLive && fullscreen}
      transparent={false}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}
      animationType="fade"
      onRequestClose={() => setFullscreen(false)}
    >
      <View style={styles.fullscreenBackdrop}>
        <View
          style={
            isPortrait
              ? {
                  width: winH,
                  height: winW,
                  transform: [{ rotate: '90deg' }],
                  backgroundColor: '#020617',
                  justifyContent: 'center',
                  alignItems: 'center',
                }
              : {
                  width: winW,
                  height: winH,
                  backgroundColor: '#020617',
                  justifyContent: 'center',
                  alignItems: 'center',
                }
          }
        >
          {renderVideoSurface(true)}
          {renderViewportHud(true)}
        </View>
      </View>
    </Modal>
    </>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 16, paddingBottom: 28, gap: 12 },
  viewport: {
    aspectRatio: 16 / 9,
    borderRadius: 22,
    backgroundColor: '#020617',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  streamImage: { width: '100%', height: '100%' },
  streamImageLayer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
  standbyOverlay: { alignItems: 'center', paddingHorizontal: 20, paddingBottom: 24, gap: 6 },
  standbyIconBox: {
    width: 54,
    height: 54,
    borderRadius: 18,
    backgroundColor: 'rgba(37, 99, 235, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  standbyTitle: { color: '#F8FAFC', fontSize: 14, fontWeight: '900', textAlign: 'center' },
  standbySub: { color: '#94A3B8', fontSize: 11, fontWeight: '600', textAlign: 'center' },
  hudTop: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    zIndex: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  hudBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  hudDot: { width: 7, height: 7, borderRadius: 4 },
  hudText: { color: '#FFFFFF', fontSize: 10, fontWeight: '800' },
  zoomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  hudBottom: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fullscreenBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullscreenBackdrop: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  poseRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  poseText: { color: '#E2E8F0', fontSize: 10, fontWeight: '700' },
  controlRow: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1,
    backgroundColor: '#2563EB',
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stopBtn: {
    flex: 1,
    backgroundColor: '#DC2626',
    borderRadius: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnDisabled: { opacity: 0.45 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '900' },
  refreshBtn: {
    width: 46,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    padding: 10,
  },
  errorText: { color: '#B91C1C', fontSize: 12, fontWeight: '700' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  sectionTitle: { fontSize: 11, fontWeight: '900', color: '#64748B', letterSpacing: 0.8 },
  faceFilterPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  faceFilterPillActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  faceFilterText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  faceFilterTextActive: { color: '#FFFFFF' },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  emptyText: { color: '#64748B', fontSize: 12, fontWeight: '600' },
  eventCard: {
    flexDirection: 'column',
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  eventEvidenceImg: {
    width: '100%',
    height: 180,
    borderRadius: 12,
    backgroundColor: '#0F172A',
  },
  eventIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  eventTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eventName: { fontSize: 13, fontWeight: '800', color: '#0F172A', flex: 1 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  statusPillText: { fontSize: 10, fontWeight: '900' },
  eventMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },
});
