import { useAppTheme } from '../../theme/ThemeProvider';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Info, X } from 'lucide-react-native';
import Svg, {
  Circle,
  G,
  Line,
  Polygon,
  Polyline,
  Text as SvgText,
} from 'react-native-svg';
import { mappingApi, type MapView } from '../../services/mappingApi';
import type { RoutePlan, RouteTarget, RouteView } from '../../services/runtimeClient';
import { Skeleton } from '../common/Skeleton';
import {
  buildRouteSegments,
  getRouteMapLegendCopy,
  isRotatedMap,
  routeFrame,
  RULE_COLORS,
  segmentArrowPoints,
  TARGET_STATUS_COLORS,
  toSvg,
  type RouteMapLegendKind,
} from './routeMapGeometry';

interface MissionRouteMapProps {
  plan: RoutePlan;
  view?: RouteView | null;
  vi: boolean;
}

const MAX_MAP_HEIGHT = 320;
const MIN_MAP_HEIGHT = 180;

export const MissionRouteMap: React.FC<MissionRouteMapProps> = ({ plan, view, vi }) => {
  const { themed, ink } = useAppTheme();
  const styles = themed(lightStyles);
  const cachedMeta = plan.mapId ? mappingApi.getCachedMapById(plan.mapId) : null;
  const cachedUri = plan.mapId ? mappingApi.getCachedMapImageDataUri(plan.mapId) : null;

  const [mapMeta, setMapMeta] = useState<MapView | null>(cachedMeta);
  const [mapImageUri, setMapImageUri] = useState<string | null>(cachedUri);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'fallback'>(() => {
    if (!plan.mapId) return 'fallback';
    if (cachedMeta) {
      return isRotatedMap(cachedMeta) || cachedUri ? 'ready' : 'loading';
    }
    return 'loading';
  });
  const [imageReady, setImageReady] = useState<boolean>(false);
  const [containerWidth, setContainerWidth] = useState<number>(300);
  const [showLegendModal, setShowLegendModal] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const syncMeta = plan.mapId ? mappingApi.getCachedMapById(plan.mapId) : null;
    const syncUri = plan.mapId ? mappingApi.getCachedMapImageDataUri(plan.mapId) : null;

    if (!plan.mapId) {
      setMapMeta(null);
      setMapImageUri(null);
      setImageReady(true);
      setLoadState('fallback');
      return;
    }

    if (syncMeta && (isRotatedMap(syncMeta) || syncUri)) {
      setMapMeta(syncMeta);
      setMapImageUri(isRotatedMap(syncMeta) ? null : syncUri);
      setImageReady(isRotatedMap(syncMeta) || !syncUri);
      setLoadState('ready');
      return;
    }

    const controller = new AbortController();
    let alive = true;
    setMapMeta(null);
    setMapImageUri(null);
    setImageReady(false);
    setLoadState('loading');

    mappingApi
      .getMapById(plan.mapId, controller.signal)
      .then(async (meta) => {
        if (!alive || controller.signal.aborted) return;
        if (isRotatedMap(meta)) {
          setMapMeta(meta);
          setMapImageUri(null);
          setImageReady(true);
          setLoadState('ready');
          return;
        }
        const uri = await mappingApi.getMapImageDataUri(plan.mapId, controller.signal);
        if (!alive || controller.signal.aborted) return;
        setMapMeta(meta);
        setMapImageUri(uri);
        if (!uri) {
          setImageReady(true);
          setLoadState('fallback');
        } else {
          setLoadState('ready');
        }
      })
      .catch(() => {
        if (alive && !controller.signal.aborted) {
          setMapMeta(null);
          setMapImageUri(null);
          setImageReady(true);
          setLoadState('fallback');
        }
      });

    return () => {
      alive = false;
      controller.abort();
    };
  }, [plan.mapId]);

  const usableMap = mapMeta && !isRotatedMap(mapMeta) ? mapMeta : null;
  const live = view?.live ?? null;
  const trajectory = view?.observedTrajectory?.points ?? [];
  const navPlan = useMemo(
    () => (live?.navigationPlan?.points ?? []).map((p) => [p.x, p.y]),
    [live],
  );
  const frame = useMemo(
    () =>
      routeFrame(plan, usableMap, [
        ...trajectory,
        ...navPlan,
        ...(live ? [[live.pose.x, live.pose.y]] : []),
      ]),
    [plan, usableMap, trajectory, navPlan, live],
  );

  const expectImage = Boolean(mapImageUri && frame.fromMap);
  const isFullyReady = loadState !== 'loading' && (!expectImage || imageReady);

  // Safety guard so a slow/skipped Image onLoad on cached base64 URIs never traps shimmer.
  useEffect(() => {
    if (!expectImage || imageReady) return;
    const timer = setTimeout(() => setImageReady(true), 1200);
    return () => clearTimeout(timer);
  }, [expectImage, imageReady]);

  useEffect(() => {
    if (isFullyReady) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }).start();
    } else {
      fadeAnim.setValue(0);
    }
  }, [isFullyReady, fadeAnim]);

  const targetStatusMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const t of view?.progress?.targets ?? []) {
      map.set(t.seq, t.status);
    }
    return map;
  }, [view]);

  const policyById = useMemo(
    () => new Map(plan.policies.map((p) => [p.policyId, p])),
    [plan.policies],
  );
  const activePolicies = useMemo(
    () => new Set(live?.activePolicyIds ?? []),
    [live?.activePolicyIds],
  );
  const targetBySeq = useMemo(
    () => new Map<number, RouteTarget>(plan.targets.map((t) => [t.seq, t])),
    [plan.targets],
  );
  const segments = useMemo(() => buildRouteSegments(plan), [plan]);
  const legend = useMemo(() => getRouteMapLegendCopy(vi), [vi]);

  const renderLegendSwatch = (kind: RouteMapLegendKind) => {
    switch (kind) {
      case 'stop_reached':
        return (
          <View style={[styles.dotSample, { backgroundColor: TARGET_STATUS_COLORS.REACHED }]}>
            <Text style={styles.dotSampleNum}>1</Text>
          </View>
        );
      case 'stop_active':
        return (
          <View style={[styles.dotSample, { backgroundColor: TARGET_STATUS_COLORS.PLANNED }]}>
            <Text style={styles.dotSampleNum}>2</Text>
          </View>
        );
      case 'stop_pending':
        return (
          <View style={[styles.dotSample, { backgroundColor: TARGET_STATUS_COLORS.PENDING }]}>
            <Text style={styles.dotSampleNum}>3</Text>
          </View>
        );
      case 'stop_failed':
        return (
          <View style={[styles.dotSample, { backgroundColor: TARGET_STATUS_COLORS.FAILED }]}>
            <Text style={styles.dotSampleNum}>4</Text>
          </View>
        );
      case 'route_planned':
        return (
          <Svg width={28} height={14} viewBox="0 0 28 14">
            <Line
              x1={1}
              y1={7}
              x2={27}
              y2={7}
              stroke="#0369A1"
              strokeWidth={2.2}
              strokeDasharray="4,3"
            />
            <Polygon points="18,7 11,3 11,11" fill="#0369A1" />
          </Svg>
        );
      case 'route_live':
        return <View style={[styles.solidLineSample, { backgroundColor: '#0EA5E9' }]} />;
      case 'route_traveled':
        return <View style={[styles.solidLineSample, { backgroundColor: '#334155' }]} />;
      case 'robot_pose':
        return (
          <View style={styles.robotMarkerSample}>
            <View style={styles.robotMarkerTriangle} />
          </View>
        );
      case 'zone_normal':
        return (
          <View
            style={[
              styles.zoneSwatch,
              { backgroundColor: 'rgba(2, 132, 199, 0.2)', borderColor: RULE_COLORS.FREE_SPEED },
            ]}
          />
        );
      case 'zone_slow':
        return (
          <View
            style={[
              styles.zoneSwatch,
              { backgroundColor: 'rgba(217, 119, 6, 0.2)', borderColor: RULE_COLORS.SPEED_LIMIT },
            ]}
          />
        );
      case 'zone_restricted':
        return (
          <View
            style={[
              styles.zoneSwatch,
              { backgroundColor: 'rgba(225, 29, 72, 0.2)', borderColor: RULE_COLORS.KEEP_OUT },
            ]}
          />
        );
    }
  };

  const aspect = Math.max(0.45, Math.min(2.4, frame.width / Math.max(frame.height, 0.001)));
  const rawHeight = containerWidth / aspect;
  const drawHeight = Math.max(MIN_MAP_HEIGHT, Math.min(MAX_MAP_HEIGHT, rawHeight));
  const drawWidth = Math.min(containerWidth, drawHeight * aspect);
  // Render SVG in CSS-pixel units rather than raw metre units so Android Skia/SVG
  // text glyphs never fall below 1px fontSize and drift out of their marker circles.
  const scaleX = drawWidth / Math.max(frame.width, 0.001);
  const scaleY = drawHeight / Math.max(frame.height, 0.001);
  const toPx = (x: number, y: number) => {
    const p = toSvg(frame, x, y);
    return { x: p.x * scaleX, y: p.y * scaleY };
  };
  const toPxPoints = (pts: number[][]) =>
    pts
      .filter(
        (pt) =>
          Array.isArray(pt) &&
          pt.length >= 2 &&
          Number.isFinite(pt[0]) &&
          Number.isFinite(pt[1]),
      )
      .map(([x, y]) => {
        const p = toPx(x, y);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

  return (
    <>
      <View
        style={styles.outerBox}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (w > 20 && Math.abs(w - containerWidth) > 2) {
            setContainerWidth(w);
          }
        }}
      >
        {/* Preserve the base map and route colors even where the raster is transparent. */}
        <View style={[lightStyles.canvasWrap, { width: drawWidth, height: drawHeight }]}>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: fadeAnim }]}>
            {expectImage && mapImageUri ? (
              <Image
                source={{ uri: mapImageUri }}
                style={StyleSheet.absoluteFill}
                resizeMode="stretch"
                onLoad={() => setImageReady(true)}
                onError={() => setImageReady(true)}
              />
            ) : null}

            <Svg
              width={drawWidth}
              height={drawHeight}
              viewBox={`0 0 ${drawWidth.toFixed(1)} ${drawHeight.toFixed(1)}`}
              preserveAspectRatio="none"
              style={StyleSheet.absoluteFill}
            >
              {plan.policies.map((policy) => {
                if (!Array.isArray(policy.polygon) || policy.polygon.length < 3) return null;
                const color = RULE_COLORS[policy.ruleType] ?? '#475569';
                const active = activePolicies.has(policy.policyId);
                return (
                  <G key={policy.policyId}>
                    <Polygon
                      points={toPxPoints(policy.polygon)}
                      fill={color}
                      fillOpacity={active ? 0.3 : 0.14}
                      stroke={color}
                      strokeWidth={active ? 2.5 : 1.4}
                    />
                    {Array.isArray(policy.enforcedPolygon) &&
                    policy.enforcedPolygon.length >= 3 &&
                    policy.enforcement === 'ROBOT_SPEED_ZONE' ? (
                      <Polygon
                        points={toPxPoints(policy.enforcedPolygon)}
                        fill="none"
                        stroke={color}
                        strokeWidth={1.1}
                        strokeDasharray="4,3"
                      />
                    ) : null}
                  </G>
                );
              })}

              {trajectory.length > 1 ? (
                <Polyline
                  points={toPxPoints(trajectory)}
                  fill="none"
                  stroke="#334155"
                  strokeWidth={2}
                  strokeOpacity={0.75}
                />
              ) : null}

              {segments.map((segment) => {
                const from = segment.fromSeq != null ? targetBySeq.get(segment.fromSeq) : undefined;
                const to = targetBySeq.get(segment.toSeq);
                if (!from || !to) return null;
                const a = toPx(from.x, from.y);
                const b = toPx(to.x, to.y);
                const crossesKeepOut = (segment.crossesPolicyIds ?? []).some(
                  (id) => policyById.get(id)?.ruleType === 'KEEP_OUT',
                );
                const segColor = crossesKeepOut ? RULE_COLORS.KEEP_OUT : '#0369A1';
                const arrowPts = segmentArrowPoints(a.x, a.y, b.x, b.y, 7.5);
                return (
                  <G key={`${segment.fromSeq}-${segment.toSeq}`}>
                    <Line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={segColor}
                      strokeWidth={2}
                      strokeDasharray="6,4"
                    />
                    {arrowPts ? (
                      <Polygon points={arrowPts} fill={segColor} fillOpacity={0.92} />
                    ) : null}
                  </G>
                );
              })}

              {navPlan.length > 1 ? (
                <Polyline
                  points={toPxPoints(navPlan)}
                  fill="none"
                  stroke="#0EA5E9"
                  strokeWidth={2.5}
                />
              ) : null}

              {plan.targets.map((target) => {
                const p = toPx(target.x, target.y);
                const status = targetStatusMap.get(target.seq) ?? 'PLANNED';
                const fillColor = TARGET_STATUS_COLORS[status] ?? TARGET_STATUS_COLORS.PLANNED;
                const radius = status === 'ACTIVE' ? 12 : 10.5;
                return (
                  <G key={target.seq}>
                    <Circle
                      cx={p.x}
                      cy={p.y}
                      r={radius}
                      fill={fillColor}
                      fillOpacity={target.conditional ? 0.6 : 0.96}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                    <SvgText
                      x={p.x}
                      y={p.y + 3.8}
                      fontSize={11}
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontWeight="700"
                    >
                      {String(target.seq)}
                    </SvgText>
                  </G>
                );
              })}

              {live
                ? (() => {
                    const p = toPx(live.pose.x, live.pose.y);
                    const deg = (-live.pose.yaw * 180) / Math.PI;
                    const r = 11;
                    return (
                      <G transform={`translate(${p.x} ${p.y}) rotate(${deg})`}>
                        <Circle r={r} fill="#0F172A" fillOpacity={0.88} />
                        <Polygon
                          points={`${r * 1.45},0 ${-r * 0.55},${r * 0.72} ${-r * 0.55},${-r * 0.72}`}
                          fill="#FACC15"
                        />
                      </G>
                    );
                  })()
                : null}
            </Svg>
          </Animated.View>

          {!isFullyReady && (
            <View style={styles.shimmerOverlay} pointerEvents="none">
              <Skeleton width="100%" height={drawHeight} borderRadius={12} />
              <View style={styles.shimmerLabelPill}>
                <Text style={styles.shimmerLabelText}>{legend.loadingLabel}</Text>
              </View>
            </View>
          )}

          {isFullyReady && (
            <Pressable
              onPress={() => setShowLegendModal(true)}
              accessibilityRole="button"
              accessibilityLabel={legend.triggerAccessibilityLabel}
              style={({ pressed }) => [
                styles.legendTriggerBtn,
                pressed && styles.legendTriggerBtnPressed,
              ]}
            >
              <Info size={14} color={ink("#1D4ED8")} />
              <Text style={styles.legendTriggerText}>{legend.triggerLabel}</Text>
            </Pressable>
          )}
        </View>
      </View>

      <Modal
        visible={showLegendModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowLegendModal(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setShowLegendModal(false)}>
          <Pressable style={styles.modalCard} onPress={() => {}}>
            <View style={styles.modalHeader}>
              <View style={styles.modalTitleRow}>
                <View style={styles.modalIconBox}>
                  <Info size={17} color={ink("#1D4ED8")} />
                </View>
                <Text style={styles.modalTitle}>{legend.title}</Text>
              </View>
              <Pressable
                onPress={() => setShowLegendModal(false)}
                style={({ pressed }) => [styles.closeBtn, pressed && styles.closeBtnPressed]}
                accessibilityLabel={legend.closeAccessibilityLabel}
              >
                <X size={18} color={ink("#475569")} />
              </Pressable>
            </View>

            <Text style={styles.modalSubtitle}>{legend.subtitle}</Text>

            <ScrollView style={{ maxHeight: 540 }} contentContainerStyle={styles.legendList}>
              {legend.sections.map((section, idx) => (
                <View key={section.id} style={styles.sectionBlock}>
                  {idx > 0 ? <View style={styles.legendDivider} /> : null}
                  <Text style={styles.sectionTitle}>{section.title}</Text>
                  {section.items.map((item) => (
                    <View key={item.kind} style={styles.legendItem}>
                      <View style={styles.swatchSlot}>{renderLegendSwatch(item.kind)}</View>
                      <Text style={styles.legendLabel}>{item.label}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
};

const lightStyles = StyleSheet.create({
  outerBox: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  canvasWrap: {
    position: 'relative',
    backgroundColor: '#F1F5F9',
    overflow: 'hidden',
  },
  shimmerOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F8FAFC',
  },
  shimmerLabelPill: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  shimmerLabelText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  legendTriggerBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 3,
    elevation: 2,
  },
  legendTriggerBtnPressed: {
    backgroundColor: '#CBD5E1',
    borderColor: '#94A3B8',
  },
  legendTriggerText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#1E293B',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    padding: 16,
    paddingBottom: 20,
    gap: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  modalTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  modalIconBox: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '900',
    color: '#0F172A',
  },
  modalSubtitle: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtnPressed: {
    backgroundColor: '#CBD5E1',
  },
  legendList: {
    gap: 8,
    paddingBottom: 6,
  },
  sectionBlock: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#475569',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  swatchSlot: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotSample: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 2,
    elevation: 1,
  },
  dotSampleNum: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  solidLineSample: {
    width: 26,
    height: 3,
    borderRadius: 2,
  },
  robotMarkerSample: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  robotMarkerTriangle: {
    width: 0,
    height: 0,
    borderTopWidth: 5,
    borderBottomWidth: 5,
    borderLeftWidth: 9,
    borderTopColor: 'transparent',
    borderBottomColor: 'transparent',
    borderLeftColor: '#FACC15',
    marginLeft: 2,
  },
  legendDivider: {
    height: 1,
    backgroundColor: '#E2E8F0',
    marginTop: 0,
    marginBottom: 2,
  },
  zoneSwatch: {
    width: 26,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  legendLabel: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
});
