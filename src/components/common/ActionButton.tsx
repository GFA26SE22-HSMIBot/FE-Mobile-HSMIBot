import { useAppTheme } from '../../theme/ThemeProvider';
import React from 'react';
import {
  ActivityIndicator,
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  TouchableOpacity,
  ViewStyle,
} from 'react-native';
import { colors, radius } from '../../theme/tokens';

export type ActionButtonVariant = 'primary' | 'secondary' | 'danger' | 'success' | 'ghost';

interface ActionButtonProps {
  label: string;
  loadingLabel?: string;
  loading?: boolean;
  disabled?: boolean;
  variant?: ActionButtonVariant;
  icon?: React.ReactNode;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  compact?: boolean;
  accessibilityLabel?: string;
}

const VARIANT_STYLES: Record<ActionButtonVariant, { bg: string; fg: string; border?: string }> = {
  primary: { bg: colors.primary, fg: colors.white },
  secondary: { bg: colors.surfaceMuted, fg: colors.text, border: colors.border },
  danger: { bg: colors.danger, fg: colors.white },
  success: { bg: colors.success, fg: colors.white },
  ghost: { bg: colors.primarySoft, fg: colors.primaryDark, border: colors.primaryBorder },
};

export const ActionButton: React.FC<ActionButtonProps> = ({
  label,
  loadingLabel,
  loading = false,
  disabled = false,
  variant = 'primary',
  icon,
  onPress,
  style,
  textStyle,
  compact = false,
  accessibilityLabel,
}) => {
  const { themed, surface, edge, ink } = useAppTheme();
  const styles = themed(lightStyles);
  const palette = VARIANT_STYLES[variant];
  const isBlocked = disabled || loading;

  return (
    <TouchableOpacity
      activeOpacity={0.84}
      disabled={isBlocked}
      onPress={onPress}
      accessibilityLabel={accessibilityLabel || label}
      style={[
        styles.base,
        compact ? styles.compact : styles.regular,
        {
          backgroundColor: surface(palette.bg),
          borderColor: edge(palette.border ?? 'transparent'),
          borderWidth: palette.border ? 1 : 0,
        },
        isBlocked && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={ink(palette.fg)} />
      ) : (
        icon ?? null
      )}
      <Text
        numberOfLines={1}
        style={[
          compact ? styles.labelCompact : styles.label,
          { color: ink(palette.fg) },
          textStyle,
        ]}
      >
        {loading && loadingLabel ? loadingLabel : label}
      </Text>
    </TouchableOpacity>
  );
};

const lightStyles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderRadius: radius.md,
  },
  regular: {
    minHeight: 46,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  compact: {
    minHeight: 38,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.sm,
  },
  disabled: {
    opacity: 0.65,
  },
  label: {
    fontSize: 14,
    fontWeight: '700',
  },
  labelCompact: {
    fontSize: 12.5,
    fontWeight: '700',
  },
});
