import { useAppTheme } from '../../theme/ThemeProvider';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { Camera, Check, Image as ImageIcon, X } from 'lucide-react-native';
import { accountApi } from '../../services/accountApi';
import { BackendAccount } from '../../types';
import { colors, radius } from '../../theme/tokens';
import { toast } from '../common/ToastHost';

interface AvatarPickerModalProps {
  visible: boolean;
  currentAvatar: string;
  lang: 'vi' | 'en';
  onClose: () => void;
  onUpdated: (account: BackendAccount) => void;
}

const PICKER_HTML = (vi: boolean, background: string, color: string) => `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"/>
<style>
  * { box-sizing: border-box; font-family: system-ui, -apple-system, sans-serif; }
  html, body { margin: 0; padding: 0; background: transparent; }
  label {
    display: flex; align-items: center; justify-content: center; gap: 8px;
    width: 100%; height: 48px; border-radius: 14px;
    background: ${background}; border: 1.5px dashed #3B82F6; color: ${color};
    font-size: 14px; font-weight: 700; cursor: pointer;
  }
  input { display: none; }
</style>
</head>
<body>
  <label for="pick">${vi ? 'Chọn ảnh từ điện thoại' : 'Choose photo from phone'}</label>
  <input id="pick" type="file" accept="image/jpeg,image/png,image/*"/>
  <script>
    const input = document.getElementById('pick');
    input.addEventListener('change', function(e) {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(ev) {
        const img = new Image();
        img.onload = function() {
          const maxDim = 512;
          let w = img.width, h = img.height;
          if (Math.max(w, h) > maxDim) {
            const s = maxDim / Math.max(w, h);
            w = Math.round(w * s);
            h = Math.round(h * s);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ ok: true, dataUrl: dataUrl }));
        };
        img.onerror = function() {
          window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify({ ok: false, error: 'INVALID_IMAGE' }));
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  </script>
</body>
</html>`;

export const AvatarPickerModal: React.FC<AvatarPickerModalProps> = ({
  visible,
  currentAvatar,
  lang,
  onClose,
  onUpdated,
}) => {
  const { themed, ink, surface } = useAppTheme();
  const styles = themed(lightStyles);
  const vi = lang === 'vi';
  const [selectedDataUrl, setSelectedDataUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!visible) {
      setSelectedDataUrl(null);
      setErrorMsg('');
      setUploading(false);
    }
  }, [visible]);

  const pickerSource = useMemo(() => ({
    html: PICKER_HTML(vi, surface('#EFF6FF'), ink('#1D4ED8')),
  }), [vi, surface, ink]);

  const handleSave = async () => {
    if (!selectedDataUrl || uploading) return;
    setUploading(true);
    setErrorMsg('');
    try {
      const updated = await accountApi.uploadAvatarBase64(selectedDataUrl);
      onUpdated(updated);
      toast.success(
        vi ? 'Đã cập nhật ảnh đại diện mới.' : 'Avatar updated.',
        vi ? 'Thành công' : 'Success',
      );
      onClose();
    } catch (err: any) {
      const msg =
        err?.message || (vi ? 'Chưa thể tải ảnh lên. Vui lòng thử lại.' : 'Failed to upload avatar.');
      setErrorMsg(msg);
      toast.error(msg, vi ? 'Lỗi' : 'Error');
    } finally {
      setUploading(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={styles.headerIcon}>
                <Camera size={18} color={ink(colors.primary)} />
              </View>
              <Text style={styles.title}>
                {vi ? 'Đổi ảnh đại diện' : 'Change Profile Photo'}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} disabled={uploading} style={styles.closeBtn}>
              <X size={18} color={ink(colors.textMuted)} />
            </TouchableOpacity>
          </View>

          <View style={styles.previewArea}>
            <Image
              source={{ uri: selectedDataUrl || currentAvatar }}
              style={styles.avatarPreview}
            />
            <Text style={styles.previewHint}>
              {selectedDataUrl
                ? vi ? 'Ảnh mới đã sẵn sàng để lưu' : 'New photo ready to save'
                : vi ? 'Chọn ảnh JPG hoặc PNG từ thư viện máy' : 'Choose a JPG or PNG photo from your device'}
            </Text>
          </View>

          {Platform.OS === 'web' ? (
            <TouchableOpacity
              disabled={uploading}
              onPress={() => {
                if (typeof document === 'undefined') return;
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = 'image/jpeg,image/png';
                input.onchange = () => {
                  const file = input.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => {
                    if (typeof reader.result === 'string') {
                      setSelectedDataUrl(reader.result);
                      setErrorMsg('');
                    }
                  };
                  reader.readAsDataURL(file);
                };
                input.click();
              }}
              style={styles.webPickBtn}
            >
              <ImageIcon size={17} color={ink(colors.primaryDark)} />
              <Text style={styles.webPickText}>
                {vi ? 'Chọn ảnh từ thiết bị' : 'Choose photo from device'}
              </Text>
            </TouchableOpacity>
          ) : (
            <View style={styles.webviewBox}>
              <WebView
                originWhitelist={['*']}
                source={pickerSource}
                scrollEnabled={false}
                style={styles.webview}
                onMessage={(event) => {
                  try {
                    const payload = JSON.parse(event.nativeEvent.data || '{}');
                    if (payload.ok && typeof payload.dataUrl === 'string') {
                      setSelectedDataUrl(payload.dataUrl);
                      setErrorMsg('');
                    } else {
                      setErrorMsg(vi ? 'Không đọc được tệp ảnh này.' : 'Cannot read selected image.');
                    }
                  } catch {
                    setErrorMsg(vi ? 'Không đọc được tệp ảnh này.' : 'Cannot read selected image.');
                  }
                }}
              />
            </View>
          )}

          {!!errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

          <View style={styles.actionsRow}>
            <TouchableOpacity
              disabled={uploading}
              onPress={onClose}
              style={styles.cancelBtn}
            >
              <Text style={styles.cancelText}>{vi ? 'Hủy' : 'Cancel'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              disabled={!selectedDataUrl || uploading}
              onPress={() => void handleSave()}
              style={[
                styles.saveBtn,
                (!selectedDataUrl || uploading) && styles.disabledBtn,
              ]}
            >
              {uploading ? (
                <>
                  <ActivityIndicator size="small" color={colors.white} />
                  <Text style={styles.saveText}>{vi ? 'Đang tải...' : 'Uploading...'}</Text>
                </>
              ) : (
                <>
                  <Check size={16} color={colors.white} />
                  <Text style={styles.saveText}>{vi ? 'Lưu ảnh đại diện' : 'Save Photo'}</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const lightStyles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: 18,
    gap: 14,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  headerIcon: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 16, fontWeight: '800', color: colors.text },
  closeBtn: { padding: 6 },
  previewArea: { alignItems: 'center', gap: 8, paddingVertical: 6 },
  avatarPreview: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 2,
    borderColor: colors.primaryBorder,
  },
  previewHint: { fontSize: 12, color: colors.textMuted, textAlign: 'center' },
  webviewBox: { height: 52, width: '100%', overflow: 'hidden' },
  webview: { flex: 1, backgroundColor: 'transparent' },
  webPickBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.primarySoft,
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  webPickText: { fontSize: 13.5, fontWeight: '700', color: colors.primaryDark },
  errorText: { fontSize: 12, fontWeight: '600', color: colors.danger, textAlign: 'center' },
  actionsRow: { flexDirection: 'row', gap: 10, marginTop: 2 },
  cancelBtn: {
    flex: 1,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelText: { fontSize: 13.5, fontWeight: '700', color: colors.textSub },
  saveBtn: {
    flex: 1.4,
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  saveText: { fontSize: 13.5, fontWeight: '700', color: colors.white },
  disabledBtn: { opacity: 0.5 },
});
