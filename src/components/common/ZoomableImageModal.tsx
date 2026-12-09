import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Dimensions,
  Image,
  Modal,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react-native';

interface ZoomableImageModalProps {
  visible: boolean;
  uri: string | null;
  title?: string;
  lang: 'vi' | 'en';
  onClose: () => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;

export const ZoomableImageModal: React.FC<ZoomableImageModalProps> = ({
  visible,
  uri,
  title,
  lang,
  onClose,
}) => {
  const vi = lang === 'vi';
  const [scaleBadge, setScaleBadge] = useState<number>(1);

  const scaleAnim = useRef(new Animated.Value(1)).current;
  const panXAnim = useRef(new Animated.Value(0)).current;
  const panYAnim = useRef(new Animated.Value(0)).current;

  const scaleRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const modeRef = useRef<'none' | 'pinch' | 'pan'>('none');
  const pinchStartDistRef = useRef(0);
  const pinchStartScaleRef = useRef(1);
  const panStartRef = useRef({ x: 0, y: 0 });
  const lastTapRef = useRef(0);

  const clampPan = useCallback((x: number, y: number, currentScale: number) => {
    const { width, height } = Dimensions.get('window');
    if (currentScale <= 1.01) return { x: 0, y: 0 };
    const maxOffsetX = (width * (currentScale - 1)) / 2;
    const maxOffsetY = (height * 0.72 * (currentScale - 1)) / 2;
    return {
      x: Math.max(-maxOffsetX, Math.min(maxOffsetX, x)),
      y: Math.max(-maxOffsetY, Math.min(maxOffsetY, y)),
    };
  }, []);

  const resetZoom = useCallback(
    (animate = true) => {
      scaleRef.current = 1;
      panRef.current = { x: 0, y: 0 };
      setScaleBadge(1);
      if (animate) {
        Animated.parallel([
          Animated.spring(scaleAnim, { toValue: 1, useNativeDriver: true, friction: 7 }),
          Animated.spring(panXAnim, { toValue: 0, useNativeDriver: true, friction: 7 }),
          Animated.spring(panYAnim, { toValue: 0, useNativeDriver: true, friction: 7 }),
        ]).start();
      } else {
        scaleAnim.setValue(1);
        panXAnim.setValue(0);
        panYAnim.setValue(0);
      }
    },
    [panXAnim, panYAnim, scaleAnim],
  );

  useEffect(() => {
    if (!visible || !uri) {
      resetZoom(false);
    }
  }, [resetZoom, uri, visible]);

  const applyScale = useCallback(
    (nextScale: number, animate = false) => {
      const clamped = Math.max(MIN_SCALE, Math.min(MAX_SCALE, nextScale));
      const boundedPan = clampPan(panRef.current.x, panRef.current.y, clamped);
      scaleRef.current = clamped;
      panRef.current = boundedPan;
      setScaleBadge(Number(clamped.toFixed(1)));
      if (animate) {
        Animated.parallel([
          Animated.spring(scaleAnim, { toValue: clamped, useNativeDriver: true, friction: 7 }),
          Animated.spring(panXAnim, { toValue: boundedPan.x, useNativeDriver: true, friction: 7 }),
          Animated.spring(panYAnim, { toValue: boundedPan.y, useNativeDriver: true, friction: 7 }),
        ]).start();
      } else {
        scaleAnim.setValue(clamped);
        panXAnim.setValue(boundedPan.x);
        panYAnim.setValue(boundedPan.y);
      }
    },
    [clampPan, panXAnim, panYAnim, scaleAnim],
  );

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (evt) => {
          const touches = evt.nativeEvent.touches;
          if (touches.length >= 2) {
            modeRef.current = 'pinch';
            pinchStartDistRef.current = Math.hypot(
              touches[1].pageX - touches[0].pageX,
              touches[1].pageY - touches[0].pageY,
            );
            pinchStartScaleRef.current = scaleRef.current;
          } else {
            const now = Date.now();
            if (now - lastTapRef.current < 260) {
              lastTapRef.current = 0;
              if (scaleRef.current > 1.2) {
                resetZoom(true);
              } else {
                applyScale(2.5, true);
              }
              modeRef.current = 'none';
              return;
            }
            lastTapRef.current = now;
            modeRef.current = 'pan';
            panStartRef.current = { ...panRef.current };
          }
        },
        onPanResponderMove: (evt, gestureState) => {
          const touches = evt.nativeEvent.touches;
          if (touches.length >= 2) {
            const dist = Math.hypot(
              touches[1].pageX - touches[0].pageX,
              touches[1].pageY - touches[0].pageY,
            );
            if (modeRef.current !== 'pinch' || pinchStartDistRef.current <= 0) {
              modeRef.current = 'pinch';
              pinchStartDistRef.current = Math.max(dist, 1);
              pinchStartScaleRef.current = scaleRef.current;
              return;
            }
            const nextScale = pinchStartScaleRef.current * (dist / pinchStartDistRef.current);
            applyScale(nextScale, false);
            return;
          }

          if (modeRef.current === 'pinch') {
            modeRef.current = 'pan';
            panStartRef.current = { ...panRef.current };
            return;
          }

          if (scaleRef.current > 1.02) {
            const nextPan = clampPan(
              panStartRef.current.x + gestureState.dx,
              panStartRef.current.y + gestureState.dy,
              scaleRef.current,
            );
            panRef.current = nextPan;
            panXAnim.setValue(nextPan.x);
            panYAnim.setValue(nextPan.y);
          }
        },
        onPanResponderRelease: () => {
          modeRef.current = 'none';
          if (scaleRef.current <= 1.05) {
            resetZoom(true);
          }
        },
        onPanResponderTerminate: () => {
          modeRef.current = 'none';
        },
      }),
    [applyScale, clampPan, panXAnim, panYAnim, resetZoom],
  );

  const stepZoom = (delta: number) => {
    applyScale(scaleRef.current + delta, true);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.topBar}>
          <View style={styles.topLeft}>
            {!!title && (
              <Text style={styles.titleText} numberOfLines={1}>
                {title}
              </Text>
            )}
            <View style={styles.zoomPill}>
              <Text style={styles.zoomText}>{scaleBadge.toFixed(1)}x</Text>
            </View>
          </View>

          <View style={styles.topActions}>
            <Pressable
              onPress={() => stepZoom(-0.5)}
              disabled={scaleBadge <= 1}
              style={({ pressed }) => [
                styles.iconBtn,
                pressed && styles.iconBtnPressed,
                scaleBadge <= 1 && styles.iconBtnDisabled,
              ]}
              accessibilityLabel={vi ? 'Thu nhỏ' : 'Zoom out'}
            >
              <ZoomOut size={18} color="#FFFFFF" />
            </Pressable>
            <Pressable
              onPress={() => stepZoom(0.5)}
              disabled={scaleBadge >= MAX_SCALE}
              style={({ pressed }) => [
                styles.iconBtn,
                pressed && styles.iconBtnPressed,
                scaleBadge >= MAX_SCALE && styles.iconBtnDisabled,
              ]}
              accessibilityLabel={vi ? 'Phóng to' : 'Zoom in'}
            >
              <ZoomIn size={18} color="#FFFFFF" />
            </Pressable>
            {scaleBadge > 1.05 && (
              <Pressable
                onPress={() => resetZoom(true)}
                style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
                accessibilityLabel={vi ? 'Đặt lại kích thước' : 'Reset zoom'}
              >
                <RotateCcw size={17} color="#FFFFFF" />
              </Pressable>
            )}
            <Pressable
              onPress={onClose}
              style={({ pressed }) => [styles.iconBtn, styles.closeBtn, pressed && styles.iconBtnPressed]}
              accessibilityLabel={vi ? 'Đóng ảnh' : 'Close photo'}
            >
              <X size={20} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        <View style={styles.stage} {...panResponder.panHandlers}>
          {uri ? (
            <Animated.View
              style={[
                styles.imgWrap,
                {
                  transform: [
                    { translateX: panXAnim },
                    { translateY: panYAnim },
                    { scale: scaleAnim },
                  ],
                },
              ]}
            >
              <Image source={{ uri }} style={styles.fullImg} resizeMode="contain" />
            </Animated.View>
          ) : null}
        </View>

        <View style={styles.bottomHintWrap} pointerEvents="none">
          <Text style={styles.bottomHintText}>
            {vi
              ? 'Dùng 2 ngón tay để phóng to / thu nhỏ · Chạm đúp để đặt lại'
              : 'Pinch with 2 fingers to zoom · Double-tap to reset'}
          </Text>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 23, 0.96)',
  },
  topBar: {
    paddingTop: 46,
    paddingHorizontal: 16,
    paddingBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    zIndex: 20,
  },
  topLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  titleText: {
    color: '#F8FAFC',
    fontSize: 13.5,
    fontWeight: '700',
    flexShrink: 1,
  },
  zoomPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  zoomText: {
    color: '#E2E8F0',
    fontSize: 11.5,
    fontWeight: '800',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconBtnPressed: {
    backgroundColor: 'rgba(148, 163, 184, 0.45)',
    transform: [{ scale: 0.95 }],
  },
  iconBtnDisabled: {
    opacity: 0.35,
  },
  closeBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  imgWrap: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullImg: {
    width: '100%',
    height: '82%',
  },
  bottomHintWrap: {
    paddingBottom: 28,
    paddingTop: 8,
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  bottomHintText: {
    color: '#94A3B8',
    fontSize: 11.5,
    fontWeight: '600',
    textAlign: 'center',
  },
});
