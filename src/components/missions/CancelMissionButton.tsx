import { useAppTheme } from '../../theme/ThemeProvider';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { CircleStop } from 'lucide-react-native';
import { runtimeApi } from '../../services/runtimeApi';
import type { Mission } from '../../services/runtimeClient';
import { toast } from '../common/ToastHost';
import { cancellable, cancelOutcome } from './missionGuards';

interface Props {
  mission: Mission;
  vi: boolean;
  disabled?: boolean;
  onUpdated: (mission: Mission) => void;
  onDenied: () => void;
}

// Key the component by mission so a confirmation never transfers to a new mission.
export function CancelMissionButton({ mission, vi, disabled, onUpdated, onDenied }: Props) {
  const { themed, ink } = useAppTheme();
  const styles = themed(lightStyles);
  const [open, setOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  if (!cancellable(mission)) return null;
  const confirm = async () => {
    if (pending.current || disabled || !open) return;
    pending.current = true;
    setSending(true);
    setError('');
    try {
      const result = await runtimeApi.cancel(mission.id);
      if (!mounted.current) return;
      const outcome = cancelOutcome(mission, result);
      if (outcome === 'unknown') throw new Error();
      setOpen(false);
      onUpdated(result);
      if (outcome === 'cancelled') toast.success(vi ? 'Đã hủy nhiệm vụ.' : 'Mission cancelled.');
      else toast.info(vi ? 'Đã gửi yêu cầu. Đang chờ Robot xác nhận.' : 'Request sent. Waiting for the robot to confirm.');
    } catch (e: any) {
      if (!mounted.current) return;
      if (e?.status === 403) {
        setOpen(false);
        onDenied();
        toast.warning(vi ? 'Bạn không có quyền hủy nhiệm vụ này.' : 'You cannot cancel this mission.');
      } else {
        setError(vi ? 'Chưa xác nhận được yêu cầu hủy. Hãy kiểm tra trạng thái nhiệm vụ và thử lại.'
          : 'Cancellation could not be confirmed. Check the mission and try again.');
      }
    } finally {
      pending.current = false;
      if (mounted.current) setSending(false);
    }
  };
  const label = vi ? 'Hủy nhiệm vụ' : 'Cancel mission';
  const progress = vi ? 'Đang gửi…' : 'Sending…';
  return <View style={{flexGrow: 1}}>
    <Pressable accessibilityRole="button" disabled={sending || disabled} onPress={() => { setError(''); setOpen(true); }}
      style={[styles.action, styles.secondary, disabled && { opacity: 0.5 }]}>
      <CircleStop size={17} color={ink("#B91C1C")} />
      <Text style={styles.label}>{sending ? progress : label}</Text>
    </Pressable>
    <Modal transparent animationType="fade" visible={open} onRequestClose={() => { if (!pending.current) setOpen(false); }}>
      <View style={styles.overlay}>
        <View style={styles.dialog}>
          <Text style={styles.title}>{vi ? 'Hủy nhiệm vụ này?' : 'Cancel this mission?'}</Text>
          <Text style={styles.body} numberOfLines={4}>{mission.name}</Text>
          <Text style={styles.body}>{vi ? 'Nếu muốn thực hiện lại, bạn sẽ cần tạo nhiệm vụ mới.' : 'To run it again, you will need to create a new mission.'}</Text>
          {!!error && <Text accessibilityLiveRegion="polite" style={styles.label}>{error}</Text>}
          <Pressable accessibilityRole="button" disabled={sending} onPress={() => void confirm()} style={[styles.action, styles.confirm]}>
            {sending && <ActivityIndicator color="white" />}
            <Text style={[styles.label, {color: 'white'}]}>{sending ? progress : vi ? 'Xác nhận hủy' : 'Confirm cancellation'}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" disabled={sending} onPress={() => setOpen(false)} style={styles.action}>
            <Text style={[styles.label, {color: ink('#334155')}]}>{vi ? 'Giữ nhiệm vụ' : 'Keep mission'}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  </View>;
}

const lightStyles = StyleSheet.create({
  overlay: { flex: 1, padding: 20, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(15,23,42,0.55)' },
  dialog: { width: '100%', maxWidth: 420, borderRadius: 22, backgroundColor: 'white', padding: 20, gap: 12 },
  title: { fontSize: 19, fontWeight: '800', color: '#0F172A' },
  body: { color: '#475569', lineHeight: 21, fontSize: 15 },
  action: { minHeight: 44, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, padding: 9, borderRadius: 12 },
  secondary: { backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA' },
  confirm: { backgroundColor: '#B91C1C', marginTop: 6 },
  label: { color: '#B91C1C', fontSize: 14, fontWeight: '700', textAlign: 'center', flexShrink: 1 },
});
