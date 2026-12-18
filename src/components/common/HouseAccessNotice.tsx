import { useAppTheme } from '../../theme/ThemeProvider';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Lock, WifiOff } from 'lucide-react-native';
import { accessMessage, type AccessNoticeState } from '../../services/houseAccess';

interface Props {
  state: AccessNoticeState;
  vi: boolean;
  message?: string;
  compact?: boolean;
  onRetry?: () => void;
}

export function HouseAccessNotice({ state, vi, message, compact, onRetry }: Props) {
  const { themed, ink } = useAppTheme();
  const styles = themed(lightStyles);
  const icon =
    state === 'checking' ? (
      <ActivityIndicator color={ink("#2563EB")} />
    ) : state === 'unavailable' ? (
      <WifiOff size={compact ? 16 : 22} color={ink("#D97706")} />
    ) : (
      <Lock size={compact ? 16 : 20} color={ink("#64748B")} />
    );

  return (
    <View
      style={[compact ? styles.compactNotice : styles.notice]}
      accessibilityRole={state === 'checking' ? undefined : 'alert'}
    >
      {icon}
      <Text style={[styles.message, compact && styles.compactMessage]}>{message ?? accessMessage(state, vi)}</Text>
      {state === 'unavailable' && onRetry && (
        <TouchableOpacity accessibilityRole="button" style={compact ? undefined : styles.retryBtn} onPress={onRetry}>
          <Text style={styles.retry}>{vi ? 'Thử lại' : 'Try again'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const lightStyles = StyleSheet.create({
  notice: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  message: { color: '#475569', fontSize: 14, textAlign: 'center', lineHeight: 20 },
  compactNotice: { flexDirection: 'row', alignItems: 'flex-start', padding: 12, borderRadius: 12, backgroundColor: '#F1F5F9', gap: 8 },
  compactMessage: { flex: 1, textAlign: 'left', lineHeight: 20 },
  retryBtn: {
    marginTop: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  retry: { color: '#2563EB', fontSize: 14, fontWeight: '700' },
});
