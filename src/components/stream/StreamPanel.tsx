import { useAppTheme } from '../../theme/ThemeProvider';
import { CancelMissionButton } from '../missions/CancelMissionButton';
import { canManageMission, cancellable } from '../missions/missionGuards';
import type { Mission } from '../../services/runtimeClient';
import { authStorage } from '../../services/authStorage';
import { authApi } from '../../services/authApi';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Image,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import {
  ChevronRight,
  Maximize2,
  Minimize2,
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
import { describeMissionError } from '../missions/missionDisplay';
import { HouseAccessNotice } from '../common/HouseAccessNotice';
import { CompactTeleopPad } from '../control/CompactTeleopPad';
import { ZoomableImageModal } from '../common/ZoomableImageModal';
import { cardShadow, colors, radius } from '../../theme/tokens';

interface StreamPanelProps {
  house: HouseDetail | null;
  lang: 'vi' | 'en';
  onOpenStrangerAlert?: (event: LiveRecognitionEvent) => void;
  liveAccess: AccessState;
  historyAccess: AccessState;
  mediaAccess: AccessState;
  teleopAccess: AccessState;
  missionRunAccess: AccessState;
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
  house,
  lang,
  onOpenStrangerAlert,
  liveAccess,
  historyAccess,
  mediaAccess,
  teleopAccess,
  missionRunAccess,
  onRetryAccess,
}) => {
  const { themed, ink, surface } = useAppTheme();
  const styles = themed(lightStyles);
  const vi = lang === 'vi';
  const { t } = useAppTranslation('camera');
  const houseId = house?.house.houseId ?? null;
  const canViewLive = liveAccess === 'allowed';
  const canReadHistory = historyAccess === 'allowed';
  const canViewEvidence = canReadHistory && mediaAccess === 'allowed';

  const [activity, setActivity] = useState<Mission | null>(null);
  const [driveCheck, setDriveCheck] = useState<{robot: number; house: number; state: 'ready' | 'busy' | 'failed'}>();
  const [activityRevision, refreshActivity] = React.useReducer((n: number) => n + 1, 0);
  const retryStream = useRef(false);
  const [robotId, setRobotId] = useState<number | null>(null);
  const current = canReadHistory && activity?.robotId === robotId && activity?.houseId === houseId ? activity : null;
  const driveState = driveCheck?.robot === robotId && driveCheck?.house === houseId ? driveCheck.state : 'checking';
  const [robotStatus, setRobotStatus] = useState<RobotStatus | null>(null);
  const [streaming, setStreaming] = useState<boolean>(false);
  const [connecting, setConnecting] = useState<boolean>(false);
  const [nativeStreamConfig, setNativeStreamConfig] = useState<{ url: string; token: string } | null>(null);
  const [webFrameUri, setWebFrameUri] = useState<string | null>(null);
  const [streamError, setStreamError] = useState<string>('');
  const [zoom, setZoom] = useState<number>(1);
  const [fullscreen, setFullscreen] = useState<boolean>(false);
  const [faceEvents, setFaceEvents] = useState<LiveRecognitionEvent[] | 'unavailable' | null>(null);
  const [evidenceUris, setEvidenceUris] = useState<Record<number, string>>({});
  const [previewPhoto, setPreviewPhoto] = useState<{ uri: string; title: string } | null>(null);
  const [initialLoading, setInitialLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [foreground, setForeground] = useState<boolean>(AppState.currentState !== 'background');

  const { width: winW, height: winH } = useWindowDimensions();
  const streamingRobot = useRef<number | null>(null);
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
      ]),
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
    streamingRobot.current = null;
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
    if (!foreground) {
      stopStream();
    }
  }, [foreground, stopStream]);

  useEffect(() => {
    if (!canReadHistory) setFaceEvents(null);
    if (!canViewEvidence) { setPreviewPhoto(null); setEvidenceUris({}); }
  }, [canReadHistory, canViewEvidence]);

  const loadMetadata = useCallback(
    async (pull = false) => {
      const signal = metadataControllerRef.current?.signal;
      if (!houseId || !signal || signal.aborted) return;
      const loadedEvidence = loadedEvidenceRef.current;
      if (pull) setRefreshing(true);
      await Promise.allSettled([
        canViewLive &&
          Promise.allSettled([
            runtimeApi.robots(houseId, signal),
            runtimeApi.robotStatuses(houseId, signal),
          ]).then(([robotsRes, statusesRes]) => {
            if (signal.aborted) return;
            const robots = robotsRes.status === 'fulfilled' ? robotsRes.value : [];
            const statuses = statusesRes.status === 'fulfilled' ? statusesRes.value : [];
            const pinned = streamingRobot.current;
            if (pinned !== null) {
              setRobotStatus(statuses.find(s => s.robotId === pinned) ?? null);
              return;
            }
            const primaryStatus = statuses.find((status) => status.online) ?? statuses[0] ?? null;
            setRobotStatus(primaryStatus);
            setRobotId(primaryStatus?.robotId ?? robots[0]?.robotId ?? null);
            setInitialLoading(false);
          }),
        canReadHistory &&
          robotApi
            .listLiveRecognitionEvents(houseId, 5, signal)
            .then((events) => {
              if (signal.aborted) return;
              setFaceEvents(events.slice(0, 5));
              if (!canViewEvidence) return;
              for (const event of events.slice(0, 5)) {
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
            })
            .catch((err) => {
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

  useEffect(() => {
    setDriveCheck(undefined);
    if (!robotId || !houseId || !foreground || !canViewLive ||
        (teleopAccess !== 'allowed' && missionRunAccess !== 'allowed')) {
      setActivity(null);
      return;
    }
    const ctrl = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    const read = async () => {
      try {
        let active: Mission | null = null;
        if (teleopAccess === 'allowed') {
          const check = await runtimeApi.drivingMission(houseId, robotId, ctrl.signal);
          if (ctrl.signal.aborted) return;
          setDriveCheck({robot: robotId, house: houseId, state: check.busy ? 'busy' : 'ready'});
          active = canReadHistory ? check.mission : null;
        } else if (canReadHistory) {
          const list = await runtimeApi.missions(houseId, 0, ctrl.signal, {robotId, size: 50});
          active = list.content.find(m => ['RUNNING','PAUSED','CANCEL_REQUESTED','RECONCILING'].includes(m.status))
            ?? list.content.find(m => m.status === 'QUEUED') ?? null;
        }
        if (!ctrl.signal.aborted) setActivity(active);
      } catch (e) {
        if (ctrl.signal.aborted) return;
        setActivity(null);
        setDriveCheck({robot: robotId, house: houseId, state: 'failed'});
        if (isHousePolicyDenied(e)) onRetryAccess();
      }
      if (!ctrl.signal.aborted) timer = setTimeout(read, 4000);
    };
    void read();
    return () => { ctrl.abort(); clearTimeout(timer); };
  }, [robotId, houseId, foreground, canViewLive, canReadHistory, teleopAccess, missionRunAccess, activityRevision, onRetryAccess]);

  const startStream = async () => {
    retryStream.current = false;
    if (!canViewLive) return;
    if (!robotId) {
      setStreamError(vi ? 'Ngôi nhà chưa được kết nối Robot.' : 'No Robot assigned to this house.');
      return;
    }
    stopStream();
    setStreamError('');
    setConnecting(true);
    setStreaming(true);

    const controller = new AbortController();
    streamingRobot.current = robotId;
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
            (vi ? 'Camera trên Robot hiện chưa sẵn sàng.' : 'Robot camera is currently offline.'),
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
        throw new Error(vi ? 'Chưa mở được camera lúc này.' : 'Could not open camera right now.');
      }

      const reader = res.body.getReader();
      toast.success(
        vi ? 'Đã bật camera trực tiếp.' : 'Live camera connected.',
        vi ? 'Camera' : 'Camera',
      );

      let buffer = new Uint8Array(0);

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
        }
      }
    } catch (err: any) {
      if (!controller.signal.aborted) {
        const denied = isHousePolicyDenied(err);
        const rawMsg = err?.message ? describeMissionError(err.message, vi) : '';
        const msg = denied
          ? t('permissions.live.denied')
          : rawMsg || (vi ? 'Mất kết nối camera trực tiếp.' : 'Camera stream disconnected.');
        setStreamError(msg);
        streamingRobot.current = null;
        setStreaming(false);
        setConnecting(false);
        toast.error(msg, vi ? 'Camera' : 'Camera');
        if (denied) onRetryAccess();
      }
    }
  };

  const handleNativeLive = useCallback(() => {
    retryStream.current = false;
    setConnecting(false);
    if (!connectedToastRef.current) {
      connectedToastRef.current = true;
      toast.success(
        vi ? 'Đã kết nối camera trực tiếp.' : 'Live camera connected.',
        vi ? 'Camera' : 'Camera',
      );
    }
  }, [vi]);

  const handleNativeError = useCallback(
    async (msg: string, code?: string) => {
      if (code === 'UNAUTHORIZED' && !retryStream.current) {
        retryStream.current = true;
        const request = streamAbortRef.current;
        setConnecting(true);
        try {
          const latest = await authStorage.getAccessToken();
          const token = latest && latest !== nativeStreamConfig?.token ? latest : await authApi.refresh();
          if (request && !request.signal.aborted && request === streamAbortRef.current) {
            setNativeStreamConfig(current => current && { ...current, token });
          }
          return;
        } catch {
          if (!request || request.signal.aborted || request !== streamAbortRef.current) return;
          msg = vi ? 'Hãy mở lại camera để kết nối.' : 'Please reopen the camera.';
        }
      }
      const denied = code === 'HOUSE_POLICY_DENIED';
      const displayMsg = denied
        ? t('permissions.live.denied')
        : describeMissionError(msg, vi) || (vi ? 'Mất kết nối camera trực tiếp.' : 'Camera stream disconnected.');
      streamingRobot.current = null;
      setStreamError(displayMsg);
      setStreaming(false);
      setConnecting(false);
      setNativeStreamConfig(null);
      toast.error(displayMsg, vi ? 'Camera' : 'Camera');
      if (denied) onRetryAccess();
    },
    [onRetryAccess, t, vi, nativeStreamConfig?.token],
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
            lang={vi ? 'vi' : 'en'}
            onLive={handleNativeLive}
            onReconnecting={() => setConnecting(true)}
            onFps={() => {}}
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
              {connecting ? (
                <ActivityIndicator color={ink("#60A5FA")} />
              ) : (
                <Video size={26} color={ink("#60A5FA")} />
              )}
            </View>
            <Text style={styles.standbyTitle}>
              {connecting
                ? vi ? 'Đang mở camera...' : 'Connecting camera...'
                : vi ? 'Camera đang chờ' : 'Camera on standby'}
            </Text>
            <Text style={styles.standbySub}>
              {robotStatus?.online
                ? vi ? 'Nhấn "Mở camera" để quan sát ngôi nhà trực tiếp' : 'Tap "Open Camera" to watch live'
                : vi ? 'Robot hiện đang ngoại tuyến' : 'Robot is currently offline'}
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
              ? vi ? 'Trực tiếp' : 'Live'
              : connecting
              ? vi ? 'Đang kết nối' : 'Connecting'
              : vi ? 'Đang chờ' : 'Standby'}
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
          <Text style={styles.poseText}>
            {robotStatus?.online
              ? robotStatus.navigation?.armed
                ? vi ? 'Robot đang di chuyển' : 'Robot moving'
                : vi ? 'Robot đang sẵn sàng' : 'Robot ready'
              : vi ? 'Robot ngoại tuyến' : 'Robot offline'}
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
        refreshControl={
          canViewLive || canReadHistory ? (
            <RefreshControl refreshing={refreshing} onRefresh={() => void loadMetadata(true)} tintColor={ink(colors.primary)} />
          ) : undefined
        }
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
                    <Pressable
                      style={({ pressed }) => [
                        styles.primaryBtn,
                        pressed && !(!robotId || connecting) && styles.primaryBtnPressed,
                        (!robotId || connecting) && styles.btnDisabled,
                      ]}
                      disabled={!robotId || connecting}
                      onPress={() => void startStream()}
                    >
                      {connecting ? (
                        <ActivityIndicator size="small" color={colors.white} />
                      ) : (
                        <Play size={16} color={colors.white} />
                      )}
                      <Text style={styles.primaryBtnText}>
                        {connecting ? (vi ? 'Đang kết nối...' : 'Connecting...') : vi ? 'Mở camera' : 'Open Camera'}
                      </Text>
                    </Pressable>
                  ) : (
                    <Pressable
                      style={({ pressed }) => [styles.stopBtn, pressed && styles.stopBtnPressed]}
                      onPress={() => {
                        stopStream();
                        toast.info(vi ? 'Đã tắt camera trực tiếp.' : 'Live camera closed.', vi ? 'Camera' : 'Camera');
                      }}
                    >
                      <Square size={15} color={colors.white} />
                      <Text style={styles.primaryBtnText}>{vi ? 'Tắt camera' : 'Close Camera'}</Text>
                    </Pressable>
                  )}
                </View>

                {!!streamError && (
                  <View style={styles.errorBox}>
                    <Text style={styles.errorText}>{streamError}</Text>
                  </View>
                )}

                {current && house && canManageMission(house.membership, missionRunAccess === 'allowed', current) && (
                  cancellable(current) ? (
                    <CancelMissionButton key={current.id} mission={current} vi={vi} onDenied={onRetryAccess}
                      onUpdated={updated => { setActivity(updated); refreshActivity(); }} />
                  ) : ['CANCEL_REQUESTED', 'RECONCILING'].includes(current.status) ? (
                    <Text style={{color: ink('#475569'), textAlign: 'center'}}>{vi ? 'Đang chờ Robot xác nhận…' : 'Waiting for the robot…'}</Text>
                  ) : null
                )}
                {/* Compact Teleop right below Camera — Pattern 1: Hide when TELEOP is not allowed */}
                {teleopAccess === 'allowed' && (driveState !== 'ready' || robotStatus?.navigation?.armed || current ? (
                  <View style={{padding: 16, borderRadius: 16, backgroundColor: ink('#EFF6FF')}}>
                    <Text accessibilityLiveRegion="polite" style={{color: ink('#1E40AF'), textAlign: 'center', lineHeight: 20}}>
                      {driveState === 'failed'
                        ? (vi ? 'Chưa kiểm tra được trạng thái robot. Chức năng lái đang tạm khóa.' : 'Unable to check the robot. Driving is temporarily locked.')
                        : driveState === 'checking'
                          ? (vi ? 'Đang kiểm tra trạng thái robot…' : 'Checking the robot…')
                          : (vi ? 'Robot đang bận. Bạn có thể lái sau khi robot hoàn tất nhiệm vụ hoặc xác nhận đã dừng.' : 'Driving will be available when the robot finishes its task or confirms it has stopped.')}
                    </Text>
                    {driveState === 'failed' && <Pressable onPress={refreshActivity}>
                      <Text style={{color: ink('#2563EB'), textAlign: 'center', padding: 8}}>{vi ? 'Thử lại' : 'Retry'}</Text>
                    </Pressable>}
                  </View>
                ) : (
                  <CompactTeleopPad
                    houseId={houseId}
                    robotId={robotId}
                    robotOnline={foreground && !connecting && Boolean(robotStatus?.online)}
                    key={robotId}
                    robotBusy={false}
                    lang={lang}
                    onPolicyDenied={onRetryAccess}
                  />
                ))}
              </>
            )}

            {canReadHistory && (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>
                    {vi ? 'Sự kiện gần đây' : 'Recent Events'}
                  </Text>
                </View>

                {faceEvents === null ? (
                  <View style={styles.emptyCard}>
                    <ActivityIndicator color={ink(colors.primary)} />
                    <Text style={styles.emptyText}>{t('recognitionLoading')}</Text>
                  </View>
                ) : faceEvents === 'unavailable' ? (
                  <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>{t('recognitionUnavailable')}</Text>
                  </View>
                ) : faceEvents.length === 0 ? (
                  <View style={styles.emptyCard}>
                    <UserCheck size={24} color={ink(colors.textLight)} />
                    <Text style={styles.emptyText}>
                      {vi ? 'Chưa ghi nhận sự kiện nhận diện nào gần đây.' : 'No recent recognition events yet.'}
                    </Text>
                  </View>
                ) : (
                  faceEvents.map((ev) => {
                    const isUnknown = ev.status === 'UNKNOWN';
                    const isKnown = ev.status === 'KNOWN' || ev.status === 'VISITOR';
                    const pillBg = isUnknown ? colors.dangerSoft : isKnown ? colors.successSoft : colors.warningSoft;
                    const pillFg = isUnknown ? colors.dangerDark : isKnown ? colors.successDark : colors.warningDark;
                    const statusLabel =
                      ev.status === 'UNKNOWN'
                        ? vi ? 'Người lạ' : 'Stranger'
                        : ev.status === 'KNOWN'
                        ? vi ? 'Người nhà' : 'Family'
                        : ev.status === 'VISITOR'
                        ? vi ? 'Khách quen' : 'Visitor'
                        : vi ? 'Chưa rõ' : 'Unverified';
                    const photoUri = canViewEvidence ? evidenceUris[ev.eventId] : undefined;
                    const displayTitle = ev.displayName || (isUnknown ? (vi ? 'Người lạ' : 'Unknown') : statusLabel);

                    return (
                      <View key={ev.eventId} style={styles.eventCard}>
                        <Pressable
                          onPress={() => onOpenStrangerAlert?.(ev)}
                          style={({ pressed }) => [
                            styles.eventRow,
                            pressed && styles.eventRowPressed,
                          ]}
                          accessibilityRole="button"
                          accessibilityLabel={displayTitle}
                        >
                          <View style={[styles.eventIcon, { backgroundColor: surface(pillBg) }]}>
                            {isUnknown ? <ShieldAlert size={16} color={ink(pillFg)} /> : <UserCheck size={16} color={ink(pillFg)} />}
                          </View>
                          <View style={{ flex: 1 }}>
                            <View style={styles.eventTop}>
                              <Text style={styles.eventName}>
                                {displayTitle}
                              </Text>
                              <View style={[styles.statusPill, { backgroundColor: surface(pillBg) }]}>
                                <Text style={[styles.statusPillText, { color: ink(pillFg) }]}>{statusLabel}</Text>
                              </View>
                            </View>
                            <Text style={styles.eventMeta}>
                              {formatDateTime(ev.capturedAt, vi)}
                            </Text>
                          </View>
                          <ChevronRight size={16} color={ink(colors.textLight)} />
                        </Pressable>
                        {photoUri ? (
                          <Pressable
                            onPress={() => setPreviewPhoto({ uri: photoUri, title: displayTitle })}
                            style={({ pressed }) => [pressed && styles.photoThumbPressed]}
                          >
                            <Image
                              source={{ uri: photoUri }}
                              style={styles.eventEvidenceImg}
                              resizeMode="cover"
                            />
                          </Pressable>
                        ) : null}
                      </View>
                    );
                  })
                )}
              </>
            )}
          </>
        )}
      </ScrollView>

      {/* Fullscreen video */}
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

      {/* 2-Finger Pinch-to-Zoom Photo Lightbox Modal */}
      <ZoomableImageModal
        visible={canViewEvidence && Boolean(previewPhoto)}
        uri={canViewEvidence ? previewPhoto?.uri ?? null : null}
        title={previewPhoto?.title}
        lang={lang}
        onClose={() => setPreviewPhoto(null)}
      />
    </>
  );
};

const lightStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, paddingBottom: 28, gap: 12 },
  viewport: {
    aspectRatio: 16 / 9,
    borderRadius: radius.lg,
    backgroundColor: '#020617',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#1E293B',
    justifyContent: 'center',
    alignItems: 'center',
    ...cardShadow,
  },
  streamImage: { width: '100%', height: '100%' },
  standbyOverlay: { alignItems: 'center', paddingHorizontal: 20, paddingBottom: 18, gap: 6 },
  standbyIconBox: {
    width: 52,
    height: 52,
    borderRadius: 18,
    backgroundColor: 'rgba(37, 99, 235, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  standbyTitle: { color: '#F8FAFC', fontSize: 14, fontWeight: '800', textAlign: 'center' },
  standbySub: { color: '#94A3B8', fontSize: 11.5, fontWeight: '500', textAlign: 'center' },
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
    borderRadius: radius.pill,
  },
  hudDot: { width: 7, height: 7, borderRadius: 4 },
  hudText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  zoomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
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
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  poseText: { color: '#E2E8F0', fontSize: 11, fontWeight: '600' },
  controlRow: { flexDirection: 'row', gap: 10 },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnPressed: {
    backgroundColor: colors.primaryDark,
  },
  stopBtn: {
    flex: 1,
    backgroundColor: colors.danger,
    borderRadius: radius.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  stopBtnPressed: {
    backgroundColor: '#B91C1C',
  },
  btnDisabled: { opacity: 0.55 },
  primaryBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' },
  errorBox: {
    backgroundColor: colors.dangerSoft,
    borderWidth: 1,
    borderColor: colors.dangerBorder,
    borderRadius: radius.sm,
    padding: 10,
  },
  errorText: { color: colors.dangerDark, fontSize: 12, fontWeight: '600' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  sectionTitle: { fontSize: 14, fontWeight: '800', color: colors.text },
  emptyCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    gap: 6,
    ...cardShadow,
  },
  emptyText: { color: colors.textMuted, fontSize: 12.5, fontWeight: '600' },
  eventCard: {
    flexDirection: 'column',
    gap: 10,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    ...cardShadow,
  },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 6,
    margin: -6,
    borderRadius: 12,
  },
  eventRowPressed: {
    backgroundColor: '#E2E8F0',
  },
  photoThumbPressed: {
    opacity: 0.78,
  },
  eventEvidenceImg: {
    width: '100%',
    height: 170,
    borderRadius: 12,
    backgroundColor: '#0F172A',
  },
  eventIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  eventTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  eventName: { fontSize: 13.5, fontWeight: '800', color: colors.text, flex: 1 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  statusPillText: { fontSize: 10.5, fontWeight: '700' },
  eventMeta: { fontSize: 11.5, color: colors.textMuted, marginTop: 2 },
  photoOverlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.94)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  photoCloseBtn: {
    position: 'absolute',
    top: 44,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  photoFullImg: {
    width: '100%',
    height: '78%',
  },
});
