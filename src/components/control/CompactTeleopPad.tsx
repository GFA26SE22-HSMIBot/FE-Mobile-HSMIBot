import { useAppTheme } from '../../theme/ThemeProvider';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  Vibration,
  View,
} from 'react-native';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Gamepad2,
  Gauge,

  X,
} from 'lucide-react-native';
import { teleopApi } from '../../services/teleopApi';
import {
  ANGULAR_FALLBACK_MAX,
  ANGULAR_MIN,
  ANGULAR_STEP,
  DEFAULT_ANGULAR_SPEED,
  DEFAULT_LINEAR_SPEED,
  SPEED_FALLBACK_MAX,
  SPEED_MIN,
  SPEED_STEP,
  radToDegPerSec,
  ratioFromSpeed,
  speedFromRatio,
} from '../../services/teleopSpeed';
import { cardShadow, colors, radius } from '../../theme/tokens';
import { toast } from '../common/ToastHost';
import { featureAccessMessage, isHousePolicyDenied } from '../../services/houseAccess';

interface CompactTeleopPadProps {
  houseId: number | null;
  robotId: number | null;
  robotOnline: boolean;
  robotBusy?: boolean;
  lang: 'vi' | 'en';
  onPolicyDenied?: () => void;
}

type Direction = 'forward' | 'backward' | 'left' | 'right';

function createSessionId(): string {
  return `mob-${Math.random().toString(36).slice(2, 10)}`;
}

interface SpeedSliderProps {
  label: string;
  valueText: string;
  minLabel: string;
  maxLabel: string;
  value: number;
  min: number;
  max: number;
  step: number;
  accentColor: string;
  onChange: (next: number) => void;
}

const SpeedSlider: React.FC<SpeedSliderProps> = ({
  label,
  valueText,
  minLabel,
  maxLabel,
  value,
  min,
  max,
  step,
  accentColor,
  onChange,
}) => {
  const { themed, ink, edge } = useAppTheme();
  const sliderStyles = themed(lightSliderStyles);
  const trackWidthRef = useRef(1);
  const startRatioRef = useRef(0);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const boundsRef = useRef({ min, max, step, value });
  boundsRef.current = { min, max, step, value };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          const width = Math.max(trackWidthRef.current, 1);
          const ratio = evt.nativeEvent.locationX / width;
          startRatioRef.current = Math.min(Math.max(ratio, 0), 1);
          const { min: bMin, max: bMax, step: bStep } = boundsRef.current;
          onChangeRef.current(speedFromRatio(startRatioRef.current, bMin, bMax, bStep));
        },
        onPanResponderMove: (_evt, gestureState) => {
          const width = Math.max(trackWidthRef.current, 1);
          const nextRatio = startRatioRef.current + gestureState.dx / width;
          const { min: bMin, max: bMax, step: bStep } = boundsRef.current;
          onChangeRef.current(speedFromRatio(nextRatio, bMin, bMax, bStep));
        },
      }),
    [],
  );

  const ratio = ratioFromSpeed(value, min, max);
  const pct = Math.round(ratio * 100);

  return (
    <View style={sliderStyles.wrap}>
      <View style={sliderStyles.labelRow}>
        <Text style={sliderStyles.label}>{label}</Text>
        <Text style={[sliderStyles.valText, { color: ink(accentColor) }]}>{valueText}</Text>
      </View>

      <View
        style={sliderStyles.touchArea}
        onLayout={(e) => {
          trackWidthRef.current = Math.max(e.nativeEvent.layout.width, 1);
        }}
        {...panResponder.panHandlers}
      >
        <View style={sliderStyles.track}>
          <View style={[sliderStyles.fill, { width: `${pct}%`, backgroundColor: accentColor }]} />
        </View>
        <View
          pointerEvents="none"
          style={[
            sliderStyles.thumb,
            {
              left: `${pct}%`,
              borderColor: edge(accentColor),
            },
          ]}
        />
      </View>

      <View style={sliderStyles.boundsRow}>
        <Text style={sliderStyles.boundText}>{minLabel}</Text>
        <Text style={sliderStyles.boundText}>{maxLabel}</Text>
      </View>
    </View>
  );
};

export const CompactTeleopPad: React.FC<CompactTeleopPadProps> = ({
  houseId,
  robotId,
  robotOnline,
  robotBusy = false,
  lang,
  onPolicyDenied,
}) => {
  const { themed, ink } = useAppTheme();
  const styles = themed(lightStyles);
  const vi = lang === 'vi';
  const [linearSpeed, setLinearSpeed] = useState<number>(DEFAULT_LINEAR_SPEED);
  const [angularSpeed, setAngularSpeed] = useState<number>(DEFAULT_ANGULAR_SPEED);
  const [showSpeedModal, setShowSpeedModal] = useState(false);
  const [draftLinear, setDraftLinear] = useState<number>(DEFAULT_LINEAR_SPEED);
  const [draftAngular, setDraftAngular] = useState<number>(DEFAULT_ANGULAR_SPEED);

  const [activeDir, setActiveDir] = useState<Direction | null>(null);
  const [pressedDir, setPressedDir] = useState<Direction | null>(null);
  const [sendingMove, setSendingMove] = useState(false);
  const [statusNote, setStatusNote] = useState<string>('');

  const activeDirRef = useRef<Direction | null>(null);
  const lastOfflineToastRef = useRef<number>(0);
  const sessionIdRef = useRef<string>(createSessionId());
  const seqRef = useRef<number>(1);
  const holdRef = useRef(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const vectorFor = useCallback(
    (dir: Direction): { linearX: number; angularZ: number } => {
      switch (dir) {
        case 'forward':
          return { linearX: linearSpeed, angularZ: 0 };
        case 'backward':
          return { linearX: -linearSpeed, angularZ: 0 };
        case 'left':
          return { linearX: 0, angularZ: angularSpeed };
        case 'right':
          return { linearX: 0, angularZ: -angularSpeed };
      }
    },
    [angularSpeed, linearSpeed],
  );

  const dispatchVector = useCallback(
    async (linearX: number, angularZ: number, isStop = false) => {
      if (!houseId || !robotId) return;
      const hold = holdRef.current;
      const sequence = seqRef.current++;
      try {
        const response = await teleopApi.sendCommand(houseId, {
          robotId,
          sessionId: sessionIdRef.current,
          sequence,
          linearX,
          angularZ,
        });
        if (!response?.queued || response.robotId !== robotId || response.sequence !== sequence) throw new Error();
        if (mountedRef.current && sequence === seqRef.current - 1) setStatusNote('');
      } catch (err: any) {
        if (!mountedRef.current || hold !== holdRef.current) return;
        holdRef.current++;
        const denied = isHousePolicyDenied(err);
        const msg = denied
          ? featureAccessMessage('teleop', 'denied', vi)
          : isStop ? (vi ? 'Chưa xác nhận được lệnh dừng. Hãy kiểm tra robot.' : 'Stop not confirmed. Check the robot.')
          : err?.status === 409 ? (vi ? 'Robot đang bận. Vui lòng thử lại sau.' : 'The robot is busy. Try again later.')
          : (vi ? 'Không gửi được lệnh lái. Hãy kiểm tra kết nối.' : 'Drive command failed. Check your connection.');
        setStatusNote(msg);
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        activeDirRef.current = null;
        setActiveDir(null);
        setPressedDir(null);
        if (!isStop && !denied && err?.status !== 409) {
          // A previous frame may already be in motion. Send a final zero vector.
          void teleopApi.sendCommand(houseId, {robotId, sessionId: sessionIdRef.current,
            sequence: seqRef.current++, linearX: 0, angularZ: 0}).catch(() => {});
        }
        if (denied) {
          toast.warning(msg, vi ? 'Điều khiển' : 'Control');
          onPolicyDenied?.();
        } else if (isStop || err?.status === 409) {
          toast.warning(msg, vi ? 'Điều khiển' : 'Control');
        }
      }
    },
    [houseId, onPolicyDenied, robotId, vi],
  );

  const startHold = (dir: Direction) => {
    setPressedDir(dir);
    if (robotBusy) {
      toast.info(vi ? 'Hãy chờ nhiệm vụ kết thúc trước khi lái.' : 'Wait for the mission to finish before driving.');
      return;
    }
    if (!houseId || !robotId || !robotOnline || AppState.currentState !== 'active') {
      const now = Date.now();
      if (now - lastOfflineToastRef.current > 2000) {
        lastOfflineToastRef.current = now;
        toast.info(
          vi ? 'Robot hiện chưa sẵn sàng để điều khiển.' : 'Robot is currently offline.',
          vi ? 'Điều khiển' : 'Control',
        );
      }
      return;
    }
    if (activeDirRef.current) return;
    Vibration.vibrate(15);
    holdRef.current++;
    activeDirRef.current = dir;
    setActiveDir(dir);
    setSendingMove(true);
    const vec = vectorFor(dir);
    void dispatchVector(vec.linearX, vec.angularZ).finally(() => {
      if (mountedRef.current) setSendingMove(false);
    });
    timerRef.current = setInterval(() => {
      void dispatchVector(vec.linearX, vec.angularZ);
    }, 240);
  };

  const endHold = () => {
    setPressedDir(null);
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (activeDirRef.current) {
      activeDirRef.current = null;
      setActiveDir(null);
      holdRef.current++;
      void dispatchVector(0, 0, true);
    }
  };

  // End a manual hold even if Android drops the touch release event.
  useEffect(() => {
    sessionIdRef.current = createSessionId();
    seqRef.current = 1;
    const stop = () => { if (activeDirRef.current) endHold(); };
    const sub = AppState.addEventListener('change', state => { if (state !== 'active') stop(); });
    const blur = AppState.addEventListener('blur', stop);
    return () => { sub.remove(); blur.remove(); stop(); };
  }, [houseId, robotId]);

  useEffect(() => {
    if ((!robotOnline || robotBusy) && activeDirRef.current) endHold();
  }, [robotOnline, robotBusy]);

  const openSpeedModal = () => {
    setDraftLinear(linearSpeed);
    setDraftAngular(angularSpeed);
    setShowSpeedModal(true);
  };

  const confirmSpeedModal = () => {
    setLinearSpeed(draftLinear);
    setAngularSpeed(draftAngular);
    setShowSpeedModal(false);
    toast.success(
      vi
        ? `Đã đặt tốc độ ${draftLinear.toFixed(2)} m/s · Xoay ${radToDegPerSec(draftAngular)}°/giây`
        : `Speed set to ${draftLinear.toFixed(2)} m/s · Turn ${radToDegPerSec(draftAngular)}°/s`,
      vi ? 'Tốc độ' : 'Speed',
    );
  };

  const disabledDrive = !houseId || !robotId || !robotOnline || robotBusy;

  const renderDirButton = (
    dir: Direction,
    label: string,
    IconComponent: typeof ArrowUp,
    extraStyle?: object,
  ) => (
    <Pressable
      disabled={disabledDrive}
      onPressIn={() => startHold(dir)}
      onPressOut={() => { if (activeDirRef.current === dir) endHold(); }}
      android_ripple={{ color: ink('#64748B'), borderless: false }}
      style={({ pressed }) => {
        const isHeld = pressedDir === dir || activeDir === dir || pressed;
        return [
          styles.dirBtn,
          extraStyle,
          disabledDrive && !isHeld && styles.dirBtnDisabled,
          isHeld && styles.dirBtnPressed,
        ];
      }}
      accessibilityLabel={label}
    >
      {({ pressed }) => {
        const isHeld = pressedDir === dir || activeDir === dir || pressed;
        return <IconComponent size={19} color={ink(isHeld ? '#0F172A' : colors.text)} />;
      }}
    </Pressable>
  );

  return (
    <>
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <View style={styles.titleWrap}>
            <View style={styles.iconBadge}>
              <Gamepad2 size={15} color={ink(colors.primary)} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{vi ? 'Điều khiển di chuyển' : 'Manual Drive'}</Text>
              <Text style={styles.subtitle}>
                {!robotOnline
                  ? vi
                    ? 'Robot đang ngoại tuyến'
                    : 'Robot offline'
                  : robotBusy
                  ? vi
                    ? 'Đang chạy lịch tuần tra'
                    : 'Busy patrolling'
                  : activeDir
                  ? vi
                    ? 'Đang di chuyển...'
                    : 'Moving...'
                  : vi
                  ? 'Nhấn giữ mũi tên để lái, thả tay để dừng'
                  : 'Press and hold to steer, release to stop'}
              </Text>
            </View>
          </View>

          <Pressable
            onPress={openSpeedModal}
            style={({ pressed }) => [
              styles.speedIconBtn,
              pressed && styles.speedIconBtnPressed,
            ]}
            accessibilityLabel={vi ? 'Điều chỉnh tốc độ' : 'Adjust speed'}
          >
            <Gauge size={17} color={ink(colors.primaryDark)} />
            <Text style={styles.speedBadgeText}>{linearSpeed.toFixed(2)}</Text>
          </Pressable>
        </View>

        <View style={styles.controlsBody}>
          {/* Compact Horizontal D-Pad */}
          <View style={styles.dpadCluster}>
            {renderDirButton('left', vi ? 'Xoay trái' : 'Turn left', ArrowLeft)}

            <View style={styles.verticalPair}>
              {renderDirButton('forward', vi ? 'Đi thẳng' : 'Forward', ArrowUp, styles.dirBtnVertical)}
              {renderDirButton('backward', vi ? 'Lùi lại' : 'Backward', ArrowDown, styles.dirBtnVertical)}
            </View>

            {renderDirButton('right', vi ? 'Xoay phải' : 'Turn right', ArrowRight)}
          </View>

          {/* Right Side: Live state + Prominent Stop Button */}
          <View style={styles.rightColumn}>
            <View style={styles.hintBox}>
              {sendingMove ? (
                <View style={styles.sendingRow}>
                  <ActivityIndicator size="small" color={ink(colors.primary)} />
                  <Text style={styles.hintText}>{vi ? 'Đang gửi lệnh...' : 'Sending...'}</Text>
                </View>
              ) : (
                <Text style={styles.hintText} numberOfLines={2}>
                  {statusNote ||
                    (vi
                      ? `Tốc độ ${linearSpeed.toFixed(2)} m/s • Xoay ${radToDegPerSec(angularSpeed)}°/giây`
                      : `Move ${linearSpeed.toFixed(2)} m/s • Turn ${radToDegPerSec(angularSpeed)}°/s`)}
                </Text>
              )}
            </View>
          </View>
        </View>
      </View>

      {/* Speed Slider Modal matching Web */}
      <Modal
        visible={showSpeedModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowSpeedModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleGroup}>
                <View style={styles.modalIconBox}>
                  <Gauge size={18} color={ink(colors.primary)} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.modalTitle}>
                    {vi ? 'Điều chỉnh tốc độ' : 'Speed Settings'}
                  </Text>
                  <Text style={styles.modalSub}>
                    {vi
                      ? 'Kéo thanh trượt để chọn tốc độ di chuyển phù hợp'
                      : 'Drag sliders to adjust move and turn speeds'}
                  </Text>
                </View>
              </View>
              <Pressable
                onPress={() => setShowSpeedModal(false)}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
                accessibilityLabel={vi ? 'Đóng' : 'Close'}
              >
                <X size={18} color={ink(colors.textSub)} />
              </Pressable>
            </View>

            <View style={styles.slidersGroup}>
              <SpeedSlider
                label={vi ? 'Tốc độ di chuyển' : 'Move Speed'}
                valueText={`${draftLinear.toFixed(2)} m/s`}
                minLabel={`${SPEED_MIN.toFixed(2)} m/s`}
                maxLabel={`${SPEED_FALLBACK_MAX.toFixed(2)} m/s ${vi ? '(tối đa)' : '(max)'}`}
                value={draftLinear}
                min={SPEED_MIN}
                max={SPEED_FALLBACK_MAX}
                step={SPEED_STEP}
                accentColor="#2563EB"
                onChange={setDraftLinear}
              />

              <SpeedSlider
                label={vi ? 'Tốc độ quay' : 'Turn Speed'}
                valueText={
                  vi ? `${radToDegPerSec(draftAngular)}°/giây` : `${radToDegPerSec(draftAngular)}°/s`
                }
                minLabel={vi ? `${radToDegPerSec(ANGULAR_MIN)}°/giây` : `${radToDegPerSec(ANGULAR_MIN)}°/s`}
                maxLabel={
                  vi
                    ? `${radToDegPerSec(ANGULAR_FALLBACK_MAX)}°/giây`
                    : `${radToDegPerSec(ANGULAR_FALLBACK_MAX)}°/s`
                }
                value={draftAngular}
                min={ANGULAR_MIN}
                max={ANGULAR_FALLBACK_MAX}
                step={ANGULAR_STEP}
                accentColor="#4F46E5"
                onChange={setDraftAngular}
              />
            </View>

            <View style={styles.modalFooter}>
              <Pressable
                onPress={() => setShowSpeedModal(false)}
                style={({ pressed }) => [
                  styles.cancelBtn,
                  pressed && styles.cancelBtnPressed,
                ]}
              >
                <Text style={styles.cancelBtnText}>{vi ? 'Hủy' : 'Cancel'}</Text>
              </Pressable>
              <Pressable
                onPress={confirmSpeedModal}
                style={({ pressed }) => [
                  styles.confirmBtn,
                  pressed && styles.confirmBtnPressed,
                ]}
              >
                <Text style={styles.confirmBtnText}>{vi ? 'Xác nhận' : 'Confirm'}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
};

const lightSliderStyles = StyleSheet.create({
  wrap: {
    gap: 8,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  label: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.text,
  },
  valText: {
    fontSize: 13.5,
    fontWeight: '800',
  },
  touchArea: {
    height: 32,
    justifyContent: 'center',
    position: 'relative',
  },
  track: {
    height: 7,
    borderRadius: 999,
    backgroundColor: '#E2E8F0',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 999,
  },
  thumb: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderRadius: 11,
    marginLeft: -11,
    backgroundColor: '#FFFFFF',
    borderWidth: 3,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.16,
    shadowRadius: 4,
    elevation: 3,
  },
  boundsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  boundText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textLight,
  },
});

const lightStyles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 12,
    ...cardShadow,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleWrap: { flexDirection: 'row', alignItems: 'center', gap: 9, flex: 1 },
  iconBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 13.5, fontWeight: '800', color: colors.text },
  subtitle: { fontSize: 11, fontWeight: '600', color: colors.textMuted, marginTop: 1 },
  speedIconBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  speedIconBtnPressed: {
    backgroundColor: '#94A3B8',
    borderColor: '#475569',
    transform: [{ scale: 0.96 }],
  },
  speedBadgeText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: colors.text,
  },
  controlsBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dpadCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  verticalPair: {
    gap: 6,
  },
  dirBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#CBD5E1',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  dirBtnVertical: {
    height: 40,
  },
  dirBtnPressed: {
    backgroundColor: '#94A3B8',
    borderColor: '#475569',
    opacity: 1,
    transform: [{ scale: 0.94 }],
  },
  dirBtnDisabled: {
    opacity: 0.62,
  },
  rightColumn: {
    flex: 1,
    gap: 8,
  },
  hintBox: {
    backgroundColor: colors.surfaceSoft,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: colors.border,
    minHeight: 36,
    justifyContent: 'center',
  },
  sendingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  hintText: { fontSize: 10.5, fontWeight: '600', color: colors.textMuted, lineHeight: 14 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: 18,
    gap: 18,
    borderWidth: 1,
    borderColor: colors.border,
    ...cardShadow,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  modalTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  modalIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  modalSub: {
    fontSize: 11.5,
    fontWeight: '500',
    color: colors.textMuted,
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    backgroundColor: '#CBD5E1',
  },
  slidersGroup: {
    gap: 18,
    paddingVertical: 4,
  },
  modalFooter: {
    flexDirection: 'row',
    gap: 10,
  },
  cancelBtn: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnPressed: {
    backgroundColor: '#CBD5E1',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.textSub,
  },
  confirmBtn: {
    flex: 1,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  confirmBtnPressed: {
    backgroundColor: colors.primaryDark,
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.white,
  },
});
