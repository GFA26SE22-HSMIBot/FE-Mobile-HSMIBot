import { useAppTheme } from '../../theme/ThemeProvider';
import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Bot, CloudOff, LogOut, RefreshCw, WifiOff } from 'lucide-react-native';
import type { MobileOutageReason } from '../../services/backendConnectivity';

export interface MobileOfflineBannerProps {
  phoneOffline: boolean;
  lang: 'vi' | 'en';
  reconnecting: boolean;
  onRetry: () => void;
}

/**
 * Level 1 slim connectivity banner shown above existing content during transient network drops.
 */
export const MobileOfflineBanner: React.FC<MobileOfflineBannerProps> = ({
  lang,
  phoneOffline,
  reconnecting,
  onRetry,
}) => {
  const { themed, ink } = useAppTheme();
  const styles = themed(lightStyles);
  const isVI = lang === 'vi';
  return (
    <View style={styles.bannerWrap}>
      <View style={styles.bannerLeft}>
        <WifiOff size={15} color={ink("#D97706")} />
        <Text style={styles.bannerText} numberOfLines={1}>
          {phoneOffline ? (isVI ? 'Điện thoại mất mạng' : 'Phone offline') : isVI ? 'Mất kết nối tạm thời' : 'Temporary connection issue'}
        </Text>
      </View>
      <TouchableOpacity
        onPress={onRetry}
        disabled={reconnecting}
        activeOpacity={0.85}
        style={[styles.bannerRetryBtn, reconnecting && { opacity: 0.65 }]}
      >
        {reconnecting ? (
          <ActivityIndicator size="small" color={ink("#B45309")} />
        ) : (
          <Text style={styles.bannerRetryText}>{isVI ? 'Thử lại' : 'Retry'}</Text>
        )}
      </TouchableOpacity>
    </View>
  );
};

export interface MobileServerUnavailableOverlayProps {
  reason: MobileOutageReason | null;
  phoneOffline: boolean;
  lang: 'vi' | 'en';
  reconnecting: boolean;
  countdownSeconds: number;
  onRetry: () => void;
  onLogout: () => void;
  onChangeLanguage: (lang: 'vi' | 'en') => void;
}

/**
 * Level 2 full-screen overlay covering mounted screens cleanly during sustained server outages.
 */
export const MobileServerUnavailableOverlay: React.FC<MobileServerUnavailableOverlayProps> = ({
  reason,
  lang,
  phoneOffline,
  reconnecting,
  countdownSeconds,
  onRetry,
  onLogout,
  onChangeLanguage,
}) => {
  const { themed, ink } = useAppTheme();
  const styles = themed(lightStyles);
  const isVI = lang === 'vi';
  const isServerOutage = !phoneOffline && reason !== 'network_error';
  const badgeText = phoneOffline ? (isVI ? 'Mất kết nối mạng' : 'No internet connection')
    : (isVI ? 'Tạm gián đoạn dịch vụ' : 'Service interrupted');
  const titleText = phoneOffline ? (isVI ? 'Điện thoại đang mất mạng' : 'Your phone is offline')
    : (isVI ? 'Chưa kết nối được với máy chủ' : 'Unable to reach the server');
  const descText = phoneOffline
    ? (isVI ? 'Hãy kiểm tra Wi-Fi hoặc dữ liệu di động. Ứng dụng sẽ tự kết nối lại khi có mạng.'
      : 'Check Wi-Fi or mobile data. The app will reconnect when you are online.')
    : (isVI ? 'Ứng dụng sẽ tự thử lại. Bạn cũng có thể thử kết nối lại ngay bây giờ.'
      : 'The app will retry automatically. You can also try again now.');

  const statusText = reconnecting
    ? isVI
      ? 'Đang kiểm tra lại kết nối...'
      : 'Checking connection...'
    : isVI
      ? `Đang tự động kiểm tra kết nối lại sau ${countdownSeconds} giây...`
      : `Automatically retrying in ${countdownSeconds}s...`;

  return (
    <View style={styles.overlayRoot}>
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          <View style={styles.brandIcon}>
            <Bot size={18} color="#FFFFFF" />
          </View>
          <View>
            <Text style={styles.brandTitle}>HSMIBot</Text>
            <Text style={styles.brandSub}>
              {isVI ? 'Robot Quản Gia Thông Minh' : 'Smart Butler Robot'}
            </Text>
          </View>
        </View>

        <View style={styles.langPill}>
          <TouchableOpacity
            onPress={() => onChangeLanguage('vi')}
            style={[styles.langBtn, isVI && styles.langBtnActive]}
            activeOpacity={0.85}
          >
            <Text style={[styles.langBtnText, isVI && styles.langBtnTextActive]}>VI</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => onChangeLanguage('en')}
            style={[styles.langBtn, !isVI && styles.langBtnActive]}
            activeOpacity={0.85}
          >
            <Text style={[styles.langBtnText, !isVI && styles.langBtnTextActive]}>EN</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.centerWrap}>
        <View style={styles.card}>
          <View style={styles.iconBox}>
            {isServerOutage ? (
              <CloudOff size={30} color={ink("#D97706")} />
            ) : (
              <WifiOff size={30} color={ink("#D97706")} />
            )}
          </View>

          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badgeText}</Text>
          </View>

          <Text style={styles.title}>{titleText}</Text>
          <Text style={styles.desc}>{descText}</Text>

          <View style={styles.retryStrip}>
            <View style={styles.pulseDot} />
            <Text style={styles.retryStripText}>{statusText}</Text>
          </View>

          <TouchableOpacity
            onPress={onRetry}
            disabled={reconnecting}
            activeOpacity={0.85}
            style={[styles.primaryBtn, reconnecting && { opacity: 0.7 }]}
          >
            {reconnecting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <RefreshCw size={16} color="#FFFFFF" />
            )}
            <Text style={styles.primaryBtnText}>
              {reconnecting
                ? isVI
                  ? 'Đang thử lại...'
                  : 'Reconnecting...'
                : isVI
                  ? 'Thử kết nối lại'
                  : 'Reconnect'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={onLogout}
            activeOpacity={0.85}
            style={styles.secondaryBtn}
          >
            <LogOut size={16} color={ink("#475569")} />
            <Text style={styles.secondaryBtnText}>
              {isVI ? 'Đăng xuất' : 'Sign out'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
};

const lightStyles = StyleSheet.create({
  bannerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FFFBEB',
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
    paddingHorizontal: 14,
    paddingVertical: 8,
    gap: 10,
  },
  bannerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bannerText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: '600',
    color: '#92400E',
  },
  bannerRetryBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FCD34D',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
    minWidth: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerRetryText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B45309',
  },
  overlayRoot: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 90,
    elevation: 20,
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#2563EB',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#0F172A',
  },
  brandSub: {
    fontSize: 10.5,
    color: '#64748B',
  },
  langPill: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 3,
  },
  langBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 7,
  },
  langBtnActive: {
    backgroundColor: '#0F172A',
  },
  langBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  langBtnTextActive: {
    color: '#FFFFFF',
  },
  centerWrap: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: 'center',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.08,
    shadowRadius: 20,
    elevation: 4,
  },
  iconBox: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  badge: {
    backgroundColor: '#FEF3C7',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 12,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#92400E',
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    lineHeight: 26,
  },
  desc: {
    marginTop: 10,
    fontSize: 13.5,
    lineHeight: 21,
    color: '#475569',
    textAlign: 'center',
  },
  retryStrip: {
    marginTop: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 999,
    backgroundColor: '#F59E0B',
  },
  retryStripText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#475569',
  },
  primaryBtn: {
    marginTop: 20,
    width: '100%',
    height: 44,
    borderRadius: 12,
    backgroundColor: '#0284C7',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    marginTop: 10,
    width: '100%',
    height: 44,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#475569',
  },
});
