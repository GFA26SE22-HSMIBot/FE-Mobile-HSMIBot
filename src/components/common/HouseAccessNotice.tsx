import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Lock } from 'lucide-react-native';
import { accessMessage, type AccessNoticeState } from '../../services/houseAccess';

interface Props {
  state: AccessNoticeState;
  vi: boolean;
  onRetry?: () => void;
}

export function HouseAccessNotice({ state, vi, onRetry }: Props) {
  return (
    <View style={styles.notice} accessibilityRole={state === 'checking' ? undefined : 'alert'}>
      {state === 'checking' ? <ActivityIndicator color="#2563EB" /> : <Lock size={20} color="#64748B" />}
      <Text style={styles.message}>{accessMessage(state, vi)}</Text>
      {state === 'unavailable' && onRetry && (
        <TouchableOpacity accessibilityRole="button" onPress={onRetry}>
          <Text style={styles.retry}>{vi ? 'Thử lại' : 'Try again'}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { padding: 24, alignItems: 'center', justifyContent: 'center', gap: 8 },
  message: { color: '#475569', fontSize: 14, textAlign: 'center' },
  retry: { color: '#2563EB', fontSize: 14, fontWeight: '700', paddingVertical: 8 },
});
