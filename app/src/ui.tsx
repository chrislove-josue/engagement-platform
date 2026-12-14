import { useState, type ComponentProps, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius } from '@engagement/shared';

export type IconName = ComponentProps<typeof Ionicons>['name'];

export const typefaces = {
  display: 'Poppins_600SemiBold',
  displayBold: 'Poppins_700Bold',
  body: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

/* -------------------------------------------------------------------------- */
/* Texte                                                                       */
/* -------------------------------------------------------------------------- */

export type TextTone =
  | 'default'
  | 'muted'
  | 'primary'
  | 'gold'
  | 'white'
  | 'whiteMuted'
  | 'success'
  | 'danger'
  | 'pending';

const toneColors: Record<TextTone, string> = {
  default: colors.text,
  muted: colors.textMuted,
  primary: colors.primary,
  gold: '#8A6209',
  white: '#FFFFFF',
  whiteMuted: 'rgba(255,255,255,0.72)',
  success: colors.success,
  danger: colors.danger,
  pending: colors.pending,
};

export type TextVariant =
  | 'display'
  | 'title'
  | 'heading'
  | 'subtitle'
  | 'body'
  | 'label'
  | 'caption';

const textStyles = StyleSheet.create<Record<TextVariant, TextStyle>>({
  display: {
    fontFamily: typefaces.displayBold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -0.6,
  },
  title: {
    fontFamily: typefaces.display,
    fontSize: 24,
    lineHeight: 31,
    letterSpacing: -0.3,
  },
  heading: {
    fontFamily: typefaces.display,
    fontSize: 18,
    lineHeight: 24,
  },
  subtitle: {
    fontFamily: typefaces.semibold,
    fontSize: 16,
    lineHeight: 22,
  },
  body: {
    fontFamily: typefaces.body,
    fontSize: 15,
    lineHeight: 23,
  },
  label: {
    fontFamily: typefaces.semibold,
    fontSize: 13,
    lineHeight: 18,
  },
  caption: {
    fontFamily: typefaces.body,
    fontSize: 12,
    lineHeight: 17,
  },
});

export function AppText({
  children,
  variant = 'body',
  tone = 'default',
  style,
  numberOfLines,
  align,
}: {
  children: ReactNode;
  variant?: TextVariant;
  tone?: TextTone;
  style?: StyleProp<TextStyle>;
  numberOfLines?: number;
  align?: 'left' | 'center' | 'right';
}) {
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        textStyles[variant],
        { color: toneColors[tone] },
        align ? { textAlign: align } : null,
        style,
      ]}
    >
      {children}
    </Text>
  );
}

/* -------------------------------------------------------------------------- */
/* Mise en page                                                                */
/* -------------------------------------------------------------------------- */

export function Screen({
  children,
  safeTop = true,
  padded = true,
  maxWidth = 640,
  refreshControl,
}: {
  children: ReactNode;
  safeTop?: boolean;
  padded?: boolean;
  /** Largeur maximale du contenu, centré sur les écrans larges (tablette, web). */
  maxWidth?: number;
  refreshControl?: React.ReactElement;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.screen}>
      <ScrollView
        refreshControl={refreshControl}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{
          paddingTop: (safeTop ? insets.top : 0) + 8,
          paddingBottom: 40,
        }}
        keyboardShouldPersistTaps="handled"
      >
        <View
          style={{
            width: '100%',
            maxWidth,
            alignSelf: 'center',
            paddingHorizontal: padded ? 20 : 0,
            gap: 16,
          }}
        >
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

export function Card({
  children,
  style,
  tone = 'surface',
  padded = true,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'surface' | 'primary' | 'gold' | 'muted';
  padded?: boolean;
}) {
  return (
    <View
      style={[
        styles.card,
        tone === 'primary' && styles.cardPrimary,
        tone === 'gold' && styles.cardGold,
        tone === 'muted' && styles.cardMuted,
        padded && { padding: 18 },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Divider({ style }: { style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.divider, style]} />;
}

/* -------------------------------------------------------------------------- */
/* Boutons                                                                     */
/* -------------------------------------------------------------------------- */

type ButtonVariant = 'primary' | 'gold' | 'outline' | 'ghost' | 'danger' | 'success';

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  loading = false,
  disabled = false,
  fullWidth = true,
  size = 'md',
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}) {
  const palette: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
    primary: { bg: colors.primary, fg: '#FFFFFF' },
    gold: { bg: colors.accent, fg: colors.primary },
    outline: { bg: 'transparent', fg: colors.primary, border: colors.border },
    ghost: { bg: 'transparent', fg: colors.primary },
    danger: { bg: colors.danger, fg: '#FFFFFF' },
    success: { bg: colors.success, fg: '#FFFFFF' },
  };
  const tones = palette[variant];
  const isDisabled = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        size === 'sm' ? styles.buttonSm : styles.buttonMd,
        {
          backgroundColor: tones.bg,
          borderColor: tones.border ?? 'transparent',
          borderWidth: tones.border ? 1 : 0,
        },
        fullWidth && { alignSelf: 'stretch' },
        pressed && { opacity: 0.82 },
        isDisabled && { opacity: 0.5 },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={tones.fg} size="small" />
      ) : (
        <>
          {icon ? <Ionicons name={icon} size={size === 'sm' ? 16 : 18} color={tones.fg} /> : null}
          <Text
            style={{
              color: tones.fg,
              fontFamily: typefaces.semibold,
              fontSize: size === 'sm' ? 13 : 15,
            }}
          >
            {title}
          </Text>
        </>
      )}
    </Pressable>
  );
}

/* -------------------------------------------------------------------------- */
/* Badges, avatars, progression                                                */
/* -------------------------------------------------------------------------- */

export type BadgeTone = 'neutral' | 'success' | 'pending' | 'danger' | 'gold' | 'primary';

const badgePalette: Record<BadgeTone, { bg: string; fg: string }> = {
  neutral: { bg: 'rgba(91,98,117,0.10)', fg: colors.textMuted },
  success: { bg: 'rgba(46,139,87,0.12)', fg: '#1F6B41' },
  pending: { bg: 'rgba(217,119,6,0.12)', fg: '#9A5304' },
  danger: { bg: 'rgba(192,57,43,0.12)', fg: colors.danger },
  gold: { bg: 'rgba(224,165,38,0.18)', fg: '#7A5708' },
  primary: { bg: 'rgba(27,42,92,0.08)', fg: colors.primary },
};

export function Badge({
  label,
  tone = 'neutral',
  icon,
}: {
  label: string;
  tone?: BadgeTone;
  icon?: IconName;
}) {
  const palette = badgePalette[tone];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      {icon ? <Ionicons name={icon} size={12} color={palette.fg} /> : null}
      <Text style={{ color: palette.fg, fontFamily: typefaces.semibold, fontSize: 11 }}>
        {label}
      </Text>
    </View>
  );
}

export function Avatar({
  name,
  size = 44,
  tone = 'primary',
}: {
  name: string;
  size?: number;
  tone?: 'primary' | 'gold' | 'white';
}) {
  const initiales = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
  const palette = {
    primary: { bg: colors.primary, fg: '#FFFFFF' },
    gold: { bg: colors.accent, fg: colors.primary },
    white: { bg: 'rgba(255,255,255,0.16)', fg: '#FFFFFF' },
  }[tone];

  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: palette.bg,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <Text
        style={{
          color: palette.fg,
          fontFamily: typefaces.display,
          fontSize: size * 0.36,
        }}
      >
        {initiales || '?'}
      </Text>
    </View>
  );
}

export function ProgressBar({
  value,
  color = colors.accent,
  background = 'rgba(255,255,255,0.18)',
  height = 8,
}: {
  value: number;
  color?: string;
  background?: string;
  height?: number;
}) {
  const safe = Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0));
  return (
    <View style={{ height, borderRadius: height / 2, backgroundColor: background }}>
      <View
        style={{
          width: `${Math.round(safe * 100)}%`,
          height,
          borderRadius: height / 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Champs de formulaire                                                        */
/* -------------------------------------------------------------------------- */

export function Field({
  label,
  error,
  hint,
  multiline = false,
  style,
  ...inputProps
}: TextInputProps & {
  label: string;
  error?: string | null;
  hint?: string;
  multiline?: boolean;
  style?: StyleProp<TextStyle>;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ fontFamily: typefaces.semibold, fontSize: 13, color: colors.text }}>
        {label}
      </Text>
      <TextInput
        accessibilityLabel={label}
        multiline={multiline}
        onBlur={(event) => {
          setFocused(false);
          inputProps.onBlur?.(event);
        }}
        onFocus={(event) => {
          setFocused(true);
          inputProps.onFocus?.(event);
        }}
        placeholderTextColor="#9AA0AF"
        style={[
          styles.input,
          multiline && styles.inputMultiline,
          focused && { borderColor: colors.primaryLight },
          !!error && { borderColor: colors.danger },
          style,
        ]}
        {...inputProps}
      />
      {error ? (
        <Text style={{ fontFamily: typefaces.body, fontSize: 12, color: colors.danger }}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={{ fontFamily: typefaces.body, fontSize: 12, color: colors.textMuted }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* États et en-têtes                                                           */
/* -------------------------------------------------------------------------- */

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="heading" tone="primary">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="caption" tone="muted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {action}
    </View>
  );
}

export function EmptyState({
  icon = 'leaf-outline',
  title,
  text,
  action,
}: {
  icon?: IconName;
  title: string;
  text?: string;
  action?: ReactNode;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Ionicons name={icon} size={24} color={colors.primaryLight} />
      </View>
      <AppText variant="subtitle" align="center">
        {title}
      </AppText>
      {text ? (
        <AppText variant="caption" tone="muted" align="center" style={{ maxWidth: 280 }}>
          {text}
        </AppText>
      ) : null}
      {action}
    </View>
  );
}

export function Banner({
  icon = 'information-circle-outline',
  text,
  tone = 'info',
}: {
  icon?: IconName;
  text: string;
  tone?: 'info' | 'error' | 'success' | 'warning';
}) {
  const palette = {
    info: { bg: 'rgba(47,75,162,0.08)', fg: colors.primaryLight },
    error: { bg: 'rgba(192,57,43,0.08)', fg: colors.danger },
    success: { bg: 'rgba(46,139,87,0.10)', fg: '#1F6B41' },
    warning: { bg: 'rgba(217,119,6,0.10)', fg: '#8A5204' },
  }[tone];

  return (
    <View style={[styles.banner, { backgroundColor: palette.bg }]}>
      <Ionicons name={icon} size={18} color={palette.fg} />
      <Text
        style={{
          flex: 1,
          color: palette.fg,
          fontFamily: typefaces.body,
          fontSize: 13,
          lineHeight: 19,
        }}
      >
        {text}
      </Text>
    </View>
  );
}

export function LoadingScreen({ label = 'Chargement…' }: { label?: string }) {
  return (
    <View style={styles.loading}>
      <ActivityIndicator color={colors.primary} size="large" />
      <AppText tone="muted" variant="caption">
        {label}
      </AppText>
    </View>
  );
}

/* -------------------------------------------------------------------------- */
/* Styles                                                                      */
/* -------------------------------------------------------------------------- */

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardPrimary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  cardGold: {
    backgroundColor: '#FBF3DE',
    borderColor: '#EFD9A0',
  },
  cardMuted: {
    backgroundColor: '#F1EEE5',
    borderColor: colors.border,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  buttonMd: {
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: radius.card,
    minHeight: 50,
  },
  buttonSm: {
    paddingVertical: 9,
    paddingHorizontal: 14,
    borderRadius: 10,
    minHeight: 38,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    alignSelf: 'flex-start',
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: typefaces.body,
    fontSize: 15,
    color: colors.text,
    minHeight: 48,
  },
  inputMultiline: {
    minHeight: 130,
    textAlignVertical: 'top',
  },
  empty: {
    alignItems: 'center',
    gap: 10,
    paddingVertical: 28,
    paddingHorizontal: 20,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(47,75,162,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    flexDirection: 'row',
    gap: 10,
    borderRadius: radius.card,
    padding: 13,
    alignItems: 'flex-start',
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: colors.background,
  },
});
