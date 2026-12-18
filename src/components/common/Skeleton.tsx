import { useAppTheme } from '../../theme/ThemeProvider';
import React, { useEffect, useRef } from 'react';
import { Animated, DimensionValue, StyleProp, StyleSheet, View, ViewStyle } from 'react-native';

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

/** Shared YouTube-style pulsing placeholder block. */
export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = 14,
  borderRadius = 8,
  style,
}) => {
  const { surface } = useAppTheme();
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.9, duration: 680, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 0.45, duration: 680, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: surface('#E2E8F0'),
          opacity,
        },
        style,
      ]}
    />
  );
};

export const OverviewSkeleton: React.FC = () => {
  const { themed } = useAppTheme();
  const styles = themed(lightStyles);
  return (
    <View style={styles.pagePad}>
      {/* Robot Hero Card */}
      <View style={styles.card}>
        <View style={styles.rowGap12}>
          <Skeleton width={46} height={46} borderRadius={14} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton width="55%" height={16} />
            <Skeleton width="38%" height={11} />
          </View>
          <Skeleton width={64} height={24} borderRadius={999} />
        </View>
        <View style={styles.rowGap8}>
          <Skeleton width="31%" height={56} borderRadius={12} />
          <Skeleton width="31%" height={56} borderRadius={12} />
          <Skeleton width="31%" height={56} borderRadius={12} />
        </View>
        <View style={styles.rowGap10}>
          <Skeleton width="48%" height={40} borderRadius={12} />
          <Skeleton width="48%" height={40} borderRadius={12} />
        </View>
      </View>

      <Skeleton width={140} height={12} />
      <View style={styles.grid2}>
        {[0, 1, 2, 3].map((k) => (
          <View key={k} style={styles.gridCard}>
            <View style={styles.rowBetween}>
              <Skeleton width={32} height={32} borderRadius={10} />
              <Skeleton width={42} height={18} borderRadius={999} />
            </View>
            <Skeleton width="55%" height={20} />
            <Skeleton width="45%" height={11} />
          </View>
        ))}
      </View>

      <Skeleton width={160} height={12} />
      {[0, 1, 2].map((k) => (
        <View key={k} style={styles.listCard}>
          <Skeleton width={36} height={36} borderRadius={12} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton width="70%" height={13} />
            <Skeleton width="45%" height={11} />
          </View>
        </View>
      ))}
    </View>
  );
};

export const StreamSkeleton: React.FC = () => {
  const { themed } = useAppTheme();
  const styles = themed(lightStyles);
  return (
    <View style={styles.pagePad}>
      <Skeleton width="100%" height={210} borderRadius={18} />
      <Skeleton width="100%" height={46} borderRadius={14} />
    </View>
  );
};

export const AlertsListSkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => {
  const { themed } = useAppTheme();
  const styles = themed(lightStyles);
  return (
    <View style={styles.pagePad}>
      {Array.from({ length: count }).map((_, k) => (
        <View key={k} style={[styles.card, { gap: 10 }]}>
          <View style={styles.rowGap12}>
            <Skeleton width={38} height={38} borderRadius={12} />
            <View style={{ flex: 1, gap: 6 }}>
              <View style={styles.rowBetween}>
                <Skeleton width="58%" height={14} />
                <Skeleton width={66} height={18} borderRadius={999} />
              </View>
              <Skeleton width="85%" height={11} />
              <Skeleton width="42%" height={10} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
};

export const WorkflowListSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => {
  const { themed } = useAppTheme();
  const styles = themed(lightStyles);
  return (
    <View style={{ gap: 10, paddingVertical: 6 }}>
      {Array.from({ length: count }).map((_, k) => (
        <View key={k} style={[styles.card, { gap: 8 }]}>
          <View style={styles.rowBetween}>
            <Skeleton width="60%" height={15} />
            <Skeleton width={70} height={20} borderRadius={999} />
          </View>
          <Skeleton width="45%" height={11} />
          <Skeleton width="32%" height={11} />
        </View>
      ))}
    </View>
  );
};

export const DetailSkeleton: React.FC = () => {
  const { themed } = useAppTheme();
  const styles = themed(lightStyles);
  return (
    <View style={styles.pagePad}>
      <View style={[styles.card, { gap: 10 }]}>
        <Skeleton width="65%" height={18} />
        <Skeleton width="40%" height={12} />
        <Skeleton width="90%" height={12} />
      </View>
      <View style={[styles.card, { gap: 10 }]}>
        <Skeleton width="45%" height={14} />
        <Skeleton width="100%" height={140} borderRadius={12} />
      </View>
    </View>
  );
};

export const RouteMapSkeleton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { themed } = useAppTheme();
  const styles = themed(lightStyles);
  return (
    <View style={compact ? styles.routeMapCompact : styles.routeMapWrap}>
      <Skeleton width="100%" height={210} borderRadius={14} />
      {!compact && (
        <View style={styles.routeMapRows}>
          <View style={styles.rowGap10}>
            <Skeleton width={22} height={22} borderRadius={11} />
            <Skeleton width="62%" height={13} />
          </View>
          <View style={styles.rowGap10}>
            <Skeleton width={22} height={22} borderRadius={11} />
            <Skeleton width="50%" height={13} />
          </View>
        </View>
      )}
    </View>
  );
};

export const MemberListSkeleton: React.FC<{ count?: number }> = ({ count = 3 }) => {
  const { themed } = useAppTheme();
  const styles = themed(lightStyles);
  return (
    <View style={{ gap: 10, paddingVertical: 8 }}>
      {Array.from({ length: count }).map((_, k) => (
        <View key={k} style={styles.listCard}>
          <Skeleton width={40} height={40} borderRadius={20} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton width="55%" height={14} />
            <Skeleton width="35%" height={11} />
          </View>
          <Skeleton width={64} height={22} borderRadius={999} />
        </View>
      ))}
    </View>
  );
};

export const AssistantMessagesSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => {
  const { themed } = useAppTheme();
  const styles = themed(lightStyles);
  return (
    <View style={styles.pagePad}>
      {Array.from({ length: rows }).map((_, k) => {
        const isUser = k % 2 === 1;
        return (
          <View
            key={k}
            style={[
              styles.rowGap10,
              {
                justifyContent: isUser ? 'flex-end' : 'flex-start',
                alignItems: 'flex-end',
              },
            ]}
          >
            {!isUser && <Skeleton width={28} height={28} borderRadius={10} />}
            <View style={[styles.card, { width: isUser ? '62%' : '76%', gap: 6, padding: 12 }]}>
              <Skeleton width="88%" height={13} />
              <Skeleton width={isUser ? '55%' : '68%'} height={13} />
            </View>
          </View>
        );
      })}
    </View>
  );
};

const lightStyles = StyleSheet.create({
  pagePad: { padding: 14, gap: 12 },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 12,
  },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  gridCard: {
    width: '48%',
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 8,
  },
  rowGap8: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  rowGap10: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  rowGap12: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  routeMapWrap: { gap: 10 },
  routeMapCompact: { width: '100%' },
  routeMapRows: { gap: 8, paddingTop: 4 },
});
