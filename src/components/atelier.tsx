import type { PropsWithChildren, ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Polygon, Stop } from 'react-native-svg';
import { useTheme } from '@/theme';

const type = {
  display: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28 },
  heading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 15, lineHeight: 23 },
  label: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 18 },
} as const;

function scaledType(variant: keyof typeof type, fontScale: number) {
  const base = type[variant];
  if (fontScale === 1) return base;
  return { ...base, fontSize: Math.round(base.fontSize * fontScale), lineHeight: Math.round(base.lineHeight * fontScale) };
}

export function Copy({ variant = 'body', muted = false, style, ...props }: TextProps & { variant?: keyof typeof type; muted?: boolean }) {
  const { colors, fontScale } = useTheme();
  return <Text {...props} style={[scaledType(variant, fontScale), { color: muted ? colors.muted : colors.text }, style]} />;
}

export function Page({ children, scroll = true, tabs = false }: PropsWithChildren<{ scroll?: boolean; tabs?: boolean }>) {
  const { colors } = useTheme();
  return <SafeAreaView edges={tabs ? ['top', 'left', 'right'] : undefined} style={[styles.safe, { backgroundColor: colors.background }]}>
    {scroll ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}>{children}</ScrollView> : <View style={[styles.page, styles.safe]}>{children}</View>}
  </SafeAreaView>;
}

export function Heading({ title, caption }: { title: string; caption?: string }) {
  return <View style={styles.group}>
    <Copy accessibilityRole="header" variant="display">{title}</Copy>
    {caption && <Copy muted>{caption}</Copy>}
  </View>;
}

export function Button({ label, onPress, quiet, disabled, danger }: { label: string; onPress: () => void; quiet?: boolean; disabled?: boolean; danger?: boolean }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, {
      backgroundColor: quiet ? colors.card : danger ? colors.error : colors.gold,
      borderColor: quiet ? colors.border : danger ? colors.error : colors.gold,
      opacity: disabled ? 0.6 : pressed ? 0.8 : 1,
    }]}>
    <Copy variant="label" style={{ color: quiet ? colors.text : '#1A1206', textAlign: 'center' }}>{label}</Copy>
  </Pressable>;
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  const { colors } = useTheme();
  return <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.card }, style]}>{children}</View>;
}

export function Notice({ message, error }: { message: string; error?: boolean }) {
  const { colors } = useTheme();
  return <Copy accessibilityLiveRegion="polite" accessibilityRole={error ? 'alert' : undefined} style={{ color: error ? colors.error : colors.muted }}>{message}</Copy>;
}

export function Chip({ label, muted, onPress, accessibilityLabel }: { label: string; muted?: boolean; onPress?: () => void; accessibilityLabel?: string }) {
  const { colors } = useTheme();
  return <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={accessibilityLabel}
    style={[styles.chip, { borderColor: colors.border, backgroundColor: muted ? colors.background : colors.tone }]}>
    <Copy variant="mono" muted={muted}>{label}</Copy>
  </Pressable>;
}

export function Progress({ value, total }: { value: number; total: number }) {
  const { colors } = useTheme();
  const ratio = total > 0 ? Math.min(1, value / total) : 0;
  return <View style={[styles.track, { backgroundColor: colors.border }]} accessibilityRole="progressbar">
    <View style={[styles.fill, { backgroundColor: colors.gold, width: `${Math.round(ratio * 100)}%` }]} />
  </View>;
}

export function Field({ label, value, onChangeText, placeholder, secure, accessibilityLabel, multiline, autoCapitalize = 'none' }: {
  label: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  secure?: boolean;
  accessibilityLabel?: string;
  multiline?: boolean;
  autoCapitalize?: 'none' | 'sentences';
}) {
  const { colors, fontScale } = useTheme();
  return <View style={styles.group}>
    <Copy variant="label" muted>{label}</Copy>
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.muted}
      accessibilityLabel={accessibilityLabel ?? label} secureTextEntry={secure} multiline={multiline} autoCapitalize={autoCapitalize}
      autoCorrect={false} style={[styles.field, multiline && styles.fieldMultiline,
        { color: colors.text, borderColor: colors.border, backgroundColor: colors.card, fontSize: Math.round(15 * fontScale), lineHeight: Math.round(22 * fontScale) }]} />
  </View>;
}

export function MenuRow({ label, description, onPress, danger }: { label: string; description?: string; onPress: () => void; danger?: boolean }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [styles.menuRow, { borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>
    <View style={styles.group}>
      <Copy variant="label" style={danger ? { color: colors.error } : undefined}>{label}</Copy>
      {description && <Copy muted>{description}</Copy>}
    </View>
  </Pressable>;
}

export function Dialog({ visible, title, children, onClose }: PropsWithChildren<{ visible: boolean; title: string; onClose: () => void }>) {
  const { colors, dark } = useTheme();
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
    <View style={styles.scrim}>
      <View style={[styles.sheet, { backgroundColor: dark ? colors.card : colors.card, borderColor: colors.border }]}>
        <Copy variant="heading">{title}</Copy>
        {children}
      </View>
    </View>
  </Modal>;
}

export function Gem() {
  return <Svg width={60} height={60} viewBox="0 0 28 28" accessible={false}>
    <Defs><LinearGradient id="aurum" x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0" stopColor="#E8C987" /><Stop offset="0.52" stopColor="#C79A3B" /><Stop offset="1" stopColor="#8A5C0E" /></LinearGradient></Defs>
    <Polygon points="14,2 24,9 21,24 14,27 7,24 4,9" fill="url(#aurum)" />
    <Polygon points="14,2 24,9 14,13 4,9" fill="#E8C987" opacity={0.45} />
    <Polygon points="14,13 24,9 21,24 14,27" fill="#1A1206" opacity={0.18} />
  </Svg>;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { padding: 20, gap: 20 },
  group: { gap: 4 },
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 12, borderRadius: 16, borderWidth: 1 },
  card: { padding: 16, borderRadius: 20, borderWidth: 1, gap: 8 },
  chip: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6, alignSelf: 'flex-start' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  field: { minHeight: 48, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, fontFamily: 'Manrope_400Regular', fontSize: 15 },
  fieldMultiline: { minHeight: 96, textAlignVertical: 'top', paddingTop: 12 },
  menuRow: { paddingVertical: 14, borderBottomWidth: 1 },
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(10, 8, 14, 0.55)' },
  sheet: { margin: 16, marginBottom: 32, padding: 20, borderRadius: 24, borderWidth: 1, gap: 16 },
});
