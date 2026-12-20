import { useAppTheme } from '../../theme/ThemeProvider';
import { useKeyboardTop } from '../common/useKeyboardTop';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { authApi } from '../../services/authApi';

interface Props {
  vi: boolean;
  initialEmail: string;
  onClose: () => void;
  onSuccess: (email: string) => void;
}

export function PasswordRecovery({ vi, initialEmail, onClose, onSuccess }: Props) {
  const { themed, ink } = useAppTheme();
  const styles = themed(lightStyles);
  const keyboardTop = useKeyboardTop(true);
  const [email, setEmail] = useState(initialEmail);
  const [sent, setSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const address = email.trim().toLowerCase();
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(s => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const submit = async (reset: boolean) => {
    if (pending.current) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return setError(vi ? 'Hãy nhập địa chỉ email hợp lệ.' : 'Enter a valid email address.');
    if (reset) {
      if (!/^\d{6}$/.test(otp)) return setError(vi ? 'Hãy nhập đủ 6 chữ số.' : 'Enter all six digits.');
      if (Array.from(password).length < 8 || !password.trim()) return setError(vi ? 'Mật khẩu cần ít nhất 8 ký tự.' : 'Use at least 8 characters.');
      if (new TextEncoder().encode(password).length > 72) return setError(vi ? 'Mật khẩu quá dài. Hãy rút ngắn lại.' : 'Please choose a shorter password.');
      if (password !== repeat) return setError(vi ? 'Hai mật khẩu chưa khớp.' : 'The passwords do not match.');
    }
    pending.current = true;
    setBusy(true);
    setError('');
    try {
      await authApi.recoverPassword(address, reset ? {otp, newPassword: password} : undefined);
      if (reset) { onSuccess(address); return; }
      setOtp('');
      setCooldown(60);
      setSent(true);
    } catch (e: any) {
      if (e?.status === 429) setError(vi ? 'Bạn đã thử nhiều lần. Vui lòng thử lại sau.' : 'Too many attempts. Try again later.');
      else if (reset && e?.status === 400) setError(vi ? 'Mã không đúng hoặc đã hết hạn. Hãy kiểm tra lại hoặc yêu cầu mã mới.' : 'Invalid or expired code. Check it or request a new one.');
      else setError(vi ? 'Tạm thời chưa thể đặt lại mật khẩu. Vui lòng thử lại sau.' : 'Password recovery is temporarily unavailable. Try again later.');
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return <Modal transparent animationType="slide" onRequestClose={() => { if (!pending.current) onClose(); }}>
    <KeyboardAvoidingView style={[styles.overlay, keyboardTop != null && {maxHeight: keyboardTop, paddingTop: 20}]} enabled={Platform.OS === 'ios'} behavior="padding">
      <ScrollView style={styles.sheet} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.heading}>{vi ? 'Đặt lại mật khẩu' : 'Reset password'}</Text>
        <Text style={styles.explain}>{sent
          ? (vi ? `Nếu tài khoản có mật khẩu, bạn sẽ nhận được mã tại ${address}. Hãy kiểm tra cả thư rác.`
            : `If your account uses a password, check ${address} and your spam folder for the code.`)
          : (vi ? 'Nhập email bạn dùng để đăng nhập. Nếu bạn chỉ dùng Google, hãy chọn Tiếp tục với Google.' : 'Enter your sign-in email. If you only use Google, choose Continue with Google instead.')}</Text>
        {!sent ? <TextInput style={styles.field} value={email} onChangeText={setEmail} editable={!busy}
          keyboardType="email-address" autoCapitalize="none" autoCorrect={false} placeholder="Email" placeholderTextColor={ink("#64748B")} /> : <>
          <TextInput style={styles.field} keyboardType="number-pad" placeholder={vi ? 'Mã gồm 6 chữ số' : 'Six-digit code'} placeholderTextColor={ink("#64748B")}
            value={otp} editable={!busy} onChangeText={s => setOtp(s.replace(/\D/g, '').slice(0,6))} />
          <TextInput style={styles.field} secureTextEntry value={password} editable={!busy} onChangeText={setPassword}
            placeholder={vi ? 'Mật khẩu mới (từ 8 ký tự)' : 'New password (8+ characters)'} placeholderTextColor={ink("#64748B")} />
          <TextInput style={styles.field} secureTextEntry value={repeat} editable={!busy} onChangeText={setRepeat}
            placeholder={vi ? 'Nhập lại mật khẩu mới' : 'Repeat new password'} placeholderTextColor={ink("#64748B")} />
          <Pressable disabled={busy || !!cooldown} onPress={() => void submit(false)}><Text style={styles.link}>
            {vi ? 'Gửi lại mã' : 'Resend code'}{cooldown > 0 ? ` (${cooldown}s)` : ''}
          </Text></Pressable>
        </>}
        {!!error && <Text accessibilityLiveRegion="polite" style={{color:ink('#B91C1C')}}>{error}</Text>}
        <Pressable style={styles.primary} disabled={busy} onPress={() => void submit(sent)}>
          {busy ? <ActivityIndicator color="white"/> : <Text style={{color:'white',fontWeight:'700'}}>{sent ? (vi ? 'Đổi mật khẩu' : 'Reset password') : (vi ? 'Gửi mã xác nhận' : 'Send code')}</Text>}
        </Pressable>
        <Pressable disabled={busy} onPress={onClose}><Text style={styles.link}>{vi ? 'Quay lại đăng nhập' : 'Back to sign in'}</Text></Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  </Modal>;
}

const lightStyles = StyleSheet.create({
  overlay: {flex:1,justifyContent:'flex-end',backgroundColor:'rgba(15,23,42,0.5)'},
  sheet:{flexGrow:0,maxHeight:'95%',borderTopLeftRadius:24,borderTopRightRadius:24,backgroundColor:'white'},
  content:{padding:22,paddingBottom:32,gap:14},
  heading:{fontSize:20,fontWeight:'800',color:'#0F172A'},
  explain:{lineHeight:21,color:'#475569'},
  field:{padding:12,borderRadius:12,borderWidth:1,borderColor:'#CBD5E1',color:'#0F172A',minHeight:46},
  link:{textAlign:'center',color:'#1D4ED8',fontWeight:'600',padding:6},
  primary:{minHeight:48,borderRadius:14,backgroundColor:'#2563EB',alignItems:'center',justifyContent:'center'},
});
