import { useAppTheme } from '../../theme/ThemeProvider';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react-native';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastOptions {
  replaceKey?: string;
  type?: ToastType;
  title?: string;
  message: string;
  duration?: number;
}

interface ToastItem {
  id: string;
  replaceKey?: string;
  type: ToastType;
  title?: string;
  message: string;
  duration: number;
}

interface ToastContextValue {
  showToast: (options: ToastOptions) => void;
}

const ToastContext = createContext<ToastContextValue>({
  showToast: () => {},
});

type ToastListener = (options: ToastOptions) => void;
const listeners = new Set<ToastListener>();

export const toast = {
  show: (options: ToastOptions) => {
    listeners.forEach((fn) => fn(options));
  },
  success: (message: string, title?: string) => {
    toast.show({ type: 'success', title, message });
  },
  error: (message: string, title?: string) => {
    toast.show({ type: 'error', title, message });
  },
  warning: (message: string, title?: string) => {
    toast.show({ type: 'warning', title, message });
  },
  info: (message: string, title?: string) => {
    toast.show({ type: 'info', title, message });
  },
};

export const useToast = () => useContext(ToastContext);

const PALETTE: Record<
  ToastType,
  { bg: string; border: string; accent: string; title: string; text: string; iconBg: string }
> = {
  success: {
    bg: '#FFFFFF',
    border: '#BBF7D0',
    accent: '#16A34A',
    title: '#14532D',
    text: '#166534',
    iconBg: '#DCFCE7',
  },
  error: {
    bg: '#FFFFFF',
    border: '#FECACA',
    accent: '#DC2626',
    title: '#7F1D1D',
    text: '#991B1B',
    iconBg: '#FEE2E2',
  },
  warning: {
    bg: '#FFFFFF',
    border: '#FDE68A',
    accent: '#D97706',
    title: '#78350F',
    text: '#92400E',
    iconBg: '#FEF3C7',
  },
  info: {
    bg: '#FFFFFF',
    border: '#BFDBFE',
    accent: '#2563EB',
    title: '#1E3A8A',
    text: '#1E40AF',
    iconBg: '#DBEAFE',
  },
};

const ToastCard: React.FC<{ item: ToastItem; onDismiss: (id: string) => void }> = ({
  item,
  onDismiss,
}) => {
  const { themed, surface, edge, ink } = useAppTheme();
  const styles = themed(lightStyles);
  const opacity = useRef(new Animated.Value(0)).current;
  const translateX = useRef(new Animated.Value(28)).current;
  const scale = useRef(new Animated.Value(0.95)).current;
  const dismissedRef = useRef(false);

  const dismiss = useCallback(() => {
    if (dismissedRef.current) return;
    dismissedRef.current = true;
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(translateX, {
        toValue: 24,
        duration: 180,
        easing: Easing.in(Easing.ease),
        useNativeDriver: true,
      }),
    ]).start(() => onDismiss(item.id));
  }, [item.id, onDismiss, opacity, translateX]);

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateX, {
        toValue: 0,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(scale, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    const timer = setTimeout(dismiss, item.duration);
    return () => clearTimeout(timer);
  }, [dismiss, item.duration, opacity, scale, translateX]);

  const theme = PALETTE[item.type];
  const Icon =
    item.type === 'success'
      ? CheckCircle2
      : item.type === 'error'
        ? XCircle
        : item.type === 'warning'
          ? AlertTriangle
          : Info;

  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      style={[
        styles.toast,
        {
          backgroundColor: surface(theme.bg),
          borderColor: edge(theme.border),
          borderLeftColor: edge(theme.accent),
          opacity,
          transform: [{ translateX }, { scale }],
        },
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: surface(theme.iconBg) }]}>
        <Icon size={16} color={ink(theme.accent)} />
      </View>
      <View style={styles.body}>
        {!!item.title && (
          <Text style={[styles.title, { color: ink(theme.title) }]} numberOfLines={1}>
            {item.title}
          </Text>
        )}
        <Text style={[styles.message, { color: ink(theme.text) }]} numberOfLines={3}>
          {item.message}
        </Text>
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        onPress={dismiss}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={styles.closeBtn}
      >
        <X size={14} color={ink("#64748B")} />
      </TouchableOpacity>
    </Animated.View>
  );
};

export const ToastProvider: React.FC<{
  children: React.ReactNode;
  bottomOffset?: number;
}> = ({ children, bottomOffset = 92 }) => {
  const { themed } = useAppTheme();
  const styles = themed(lightStyles);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback((options: ToastOptions) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const type: ToastType = options.type ?? 'info';
    const duration = options.duration ?? (type === 'error' ? 4200 : 3200);
    setToasts((prev) => {
      const remaining = options.replaceKey
        ? prev.filter(item => item.replaceKey !== options.replaceKey)
        : prev;
      return [...remaining.slice(-2), { ...options, id, type, duration }];
    });
  }, []);

  useEffect(() => {
    listeners.add(showToast);
    return () => {
      listeners.delete(showToast);
    };
  }, [showToast]);

  return (
    <ToastContext.Provider value={{ showToast }}>
      <View style={styles.root}>
        {children}
        {toasts.length > 0 && (
          <View pointerEvents="box-none" style={[styles.viewport, { bottom: bottomOffset }]}>
            {toasts.map((item) => (
              <ToastCard key={item.id} item={item} onDismiss={dismiss} />
            ))}
          </View>
        )}
      </View>
    </ToastContext.Provider>
  );
};

const lightStyles = StyleSheet.create({
  root: {
    flex: 1,
  },
  viewport: {
    position: 'absolute',
    right: 14,
    left: 48,
    alignItems: 'flex-end',
    gap: 8,
    zIndex: 9999,
    elevation: 20,
  },
  toast: {
    maxWidth: 320,
    minWidth: 220,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderLeftWidth: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 8,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    flex: 1,
  },
  title: {
    fontSize: 12,
    fontWeight: '800',
    marginBottom: 1,
  },
  message: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  closeBtn: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
