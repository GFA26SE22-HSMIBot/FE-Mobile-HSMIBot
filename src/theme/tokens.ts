import { Platform, ViewStyle } from 'react-native';

export const colors = {
  bg: '#F4F6F9',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  surfaceSoft: '#F8FAFC',
  border: '#E6EBF2',
  borderStrong: '#CBD5E1',

  heroBg: '#0F172A',
  heroSurface: '#1E293B',
  heroAccent: '#2563EB',
  heroBorder: 'rgba(148, 163, 184, 0.22)',

  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  primarySoft: '#EFF6FF',
  primaryBorder: '#BFDBFE',

  success: '#059669',
  successDark: '#047857',
  successSoft: '#ECFDF5',
  successBorder: '#A7F3D0',

  warning: '#D97706',
  warningDark: '#B45309',
  warningSoft: '#FFFBEB',
  warningBorder: '#FDE68A',

  danger: '#DC2626',
  dangerDark: '#B91C1C',
  dangerSoft: '#FEF2F2',
  dangerBorder: '#FECACA',

  purple: '#7C3AED',
  purpleSoft: '#F5F3FF',

  text: '#0F172A',
  textSub: '#475569',
  textMuted: '#64748B',
  textLight: '#94A3B8',
  white: '#FFFFFF',
} as const;

export const radius = {
  xs: 8,
  sm: 12,
  md: 16,
  lg: 20,
  xl: 24,
  pill: 999,
} as const;

export const cardShadow: ViewStyle = Platform.select({
  ios: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
  },
  android: {
    elevation: 3,
  },
  default: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
  },
}) as ViewStyle;

export const softShadow: ViewStyle = Platform.select({
  ios: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
  },
  android: {
    elevation: 2,
  },
  default: {},
}) as ViewStyle;
