import React from 'react';
import { ActivityIndicator, Image, Pressable, StyleProp, Text, TextInput, TextInputProps, TextProps, TextStyle, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { font } from '../theme';
import { usePrefs, useTheme } from '../prefs';
import { mediaUrl } from '../api/client';
import { User } from '../api/types';

export function Txt({ weight = 'regular', muted, size = 15, style, ...p }: TextProps & { weight?: keyof typeof font; muted?: boolean; size?: number }) {
  const c = useTheme();
  return <Text {...p} style={[{ fontFamily: font[weight], fontSize: size, color: muted ? c.muted : c.ink }, style]} />;
}

export function Btn({ title, onPress, variant = 'solid', loading, disabled, small, style }: {
  title: string; onPress: () => void; variant?: 'solid' | 'outline' | 'danger'; loading?: boolean; disabled?: boolean; small?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const c = useTheme();
  const bg = variant === 'solid' ? c.brand : variant === 'danger' ? c.danger : 'transparent';
  const fg = variant === 'outline' ? c.ink : variant === 'danger' ? '#fff' : c.onBrand;
  return (
    <Pressable onPress={onPress} disabled={disabled || loading} accessibilityRole="button"
      style={({ pressed }) => [{ backgroundColor: bg, borderColor: variant === 'outline' ? c.line : bg, borderWidth: 1, paddingVertical: small ? 6 : 12, paddingHorizontal: small ? 14 : 20,
        borderRadius: 12, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.5 : pressed ? 0.85 : 1 }, style]}>
      {loading ? <ActivityIndicator color={fg} /> : <Txt weight="semi" size={small ? 13 : 15} style={{ color: fg }}>{title}</Txt>}
    </Pressable>
  );
}

export function Field(p: TextInputProps & { label?: string }) {
  const c = useTheme();
  return (
    <View style={{ marginBottom: 12 }}>
      {p.label ? <Txt weight="semi" size={13} muted style={{ marginBottom: 4 }}>{p.label}</Txt> : null}
      <TextInput placeholderTextColor={c.muted} {...p}
        style={[{ fontFamily: font.regular, fontSize: 16, color: c.ink, backgroundColor: c.surface, borderColor: c.line, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11 }, p.style]} />
    </View>
  );
}

export function Avatar({ user, size = 40 }: { user?: Pick<User, 'displayName' | 'avatarUrl' | 'username'> | null; size?: number }) {
  const c = useTheme();
  const uri = mediaUrl(user?.avatarUrl);
  const initial = (user?.displayName || user?.username || '?').trim().charAt(0).toUpperCase();
  if (uri) return <Image source={{ uri }} style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.soft }} />;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c.soft, alignItems: 'center', justifyContent: 'center' }}>
      <Txt weight="bold" size={size * 0.42} style={{ color: c.brand }}>{initial}</Txt>
    </View>
  );
}

export function Wordmark({ size = 28 }: { size?: number }) {
  const c = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
      <Txt weight="bold" size={size} style={{ color: c.brand, letterSpacing: -0.5 }}>kiyam</Txt>
      <Txt weight="semi" size={size * 0.7} style={{ color: c.accent }}></Txt>
    </View>
  );
}

export function Empty({ icon = 'sparkles-outline', text, action }: { icon?: keyof typeof Ionicons.glyphMap; text: string; action?: { title: string; onPress: () => void } }) {
  const c = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: 32, gap: 12 }}>
      <Ionicons name={icon} size={36} color={c.muted} />
      <Txt muted style={{ textAlign: 'center' }}>{text}</Txt>
      {action ? <Btn small variant="outline" title={action.title} onPress={action.onPress} /> : null}
    </View>
  );
}

export function ErrorState({ onRetry }: { onRetry: () => void }) {
  const { t } = usePrefs();
  return <Empty icon="cloud-offline-outline" text={t('loadError')} action={{ title: t('retry'), onPress: onRetry }} />;
}

export function Divider() {
  const c = useTheme();
  return <View style={{ height: 1, backgroundColor: c.line }} />;
}

export function IconBtn({ name, onPress, badge, size = 24, color }: { name: keyof typeof Ionicons.glyphMap; onPress: () => void; badge?: number; size?: number; color?: string }) {
  const c = useTheme();
  return (
    <Pressable onPress={onPress} hitSlop={10} style={{ padding: 4 }}>
      <Ionicons name={name} size={size} color={color ?? c.ink} />
      {badge ? (
        <View style={{ position: 'absolute', top: -2, end: -2, minWidth: 16, height: 16, borderRadius: 8, backgroundColor: c.love, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 3 }}>
          <Txt weight="bold" size={10} style={{ color: '#fff' }}>{badge > 9 ? '9+' : badge}</Txt>
        </View>
      ) : null}
    </Pressable>
  );
}

export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' };
export type { TextStyle };
