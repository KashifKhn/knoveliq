import { useEffect, useRef, useState, type PropsWithChildren, type ReactNode } from 'react';
import { Animated, Easing, KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type StyleProp, type TextProps, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { modeColor, radii, spacing, useTheme, type ExecutionTone } from '@/theme';

const LOGO = require('../../assets/images/logo.png');

const type = {
  display: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28 },
  heading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  bodyLarge: { fontFamily: 'Manrope_400Regular', fontSize: 16, lineHeight: 25 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 15, lineHeight: 23 },
  label: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
  labelSm: { fontFamily: 'Manrope_500Medium', fontSize: 12, lineHeight: 16 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 18 },
  monoSm: { fontFamily: 'JetBrainsMono_400Regular', fontSize: 11, lineHeight: 16 },
} as const;

type Variant = keyof typeof type;

function scaledType(variant: Variant, fontScale: number) {
  const base = type[variant];
  if (fontScale === 1) return base;
  return { ...base, fontSize: Math.round(base.fontSize * fontScale), lineHeight: Math.round(base.lineHeight * fontScale) };
}

export function Copy({ variant = 'body', muted = false, style, ...props }: TextProps & { variant?: Variant; muted?: boolean }) {
  const { colors, fontScale } = useTheme();
  return <Text {...props} style={[scaledType(variant, fontScale), { color: muted ? colors.muted : colors.text }, style]} />;
}

export function Page({ children, scroll = true, tabs = false, hero = false, contentStyle, overlay }: PropsWithChildren<{
  scroll?: boolean;
  tabs?: boolean;
  hero?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
  overlay?: ReactNode;
}>) {
  const { colors } = useTheme();
  return <SafeAreaView edges={tabs ? ['top', 'left', 'right'] : ['top', 'left', 'right', 'bottom']} style={[styles.safe, { backgroundColor: colors.background }]}>
    {hero && <View pointerEvents="none" style={styles.heroWash}>
      <Svg width="100%" height="100%"><Defs>
        <LinearGradient id="heroWash" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0" stopColor={colors.primaryContainer} stopOpacity={0.6} />
          <Stop offset="1" stopColor={colors.background} stopOpacity={0} />
        </LinearGradient>
      </Defs><Rect width="100%" height="100%" fill="url(#heroWash)" /></Svg>
    </View>}
    {scroll
      ? <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[styles.page, contentStyle]} showsVerticalScrollIndicator={false}>{children}</ScrollView>
      : <View style={[styles.page, styles.safe, contentStyle]}>{children}</View>}
    {overlay}
  </SafeAreaView>;
}

export function ScreenHeader({ title, subtitle, onBack, right }: { title: string; subtitle?: string; onBack?: () => void; right?: ReactNode }) {
  return <View style={styles.screenHeader}>
    <View style={styles.screenHeaderMain}>
      {onBack && <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} hitSlop={12} style={styles.backHit}>
        <Copy variant="label" muted>←</Copy>
      </Pressable>}
      <View style={styles.group}>
        <Copy accessibilityRole="header" variant="title" numberOfLines={1}>{title}</Copy>
        {subtitle && <Copy variant="labelSm" muted numberOfLines={2}>{subtitle}</Copy>}
      </View>
    </View>
    {right}
  </View>;
}

export function Heading({ title, caption }: { title: string; caption?: string }) {
  return <View style={styles.group}>
    <Copy accessibilityRole="header" variant="display">{title}</Copy>
    {caption && <Copy muted>{caption}</Copy>}
  </View>;
}

export function SectionHeader({ title, caption, action }: { title: string; caption?: string; action?: ReactNode }) {
  return <View style={styles.sectionHeader}>
    <View style={styles.group}>
      <Copy accessibilityRole="header" variant="heading">{title}</Copy>
      {caption && <Copy variant="labelSm" muted>{caption}</Copy>}
    </View>
    {action}
  </View>;
}

function SealGlyph({ tone }: { tone: ExecutionTone }) {
  const { colors } = useTheme();
  const color = modeColor(colors, tone);
  const d = tone === 'sealed'
    ? 'M12 3l7 3v5c0 4.2-2.8 7.6-7 9-4.2-1.4-7-4.8-7-9V6z'
    : tone === 'home'
      ? 'M4 11l8-7 8 7v9H4z'
      : 'M7 18h10a4 4 0 0 0 .6-7.9A6 6 0 0 0 6.3 9.4 4.3 4.3 0 0 0 7 18z';
  return <Svg width={14} height={14} viewBox="0 0 24 24" accessible={false}>
    <Path d={d} stroke={color} strokeWidth={1.8} fill="none" strokeLinejoin="round" />
  </Svg>;
}

export function ModeSeal({ mode, label, onPress }: { mode: ExecutionTone; label?: string; onPress?: () => void }) {
  const { colors } = useTheme();
  const color = modeColor(colors, mode);
  const text = label ?? (mode === 'open' ? 'Open · Cloud AI' : mode === 'home' ? 'Home network' : 'Sealed · Offline');
  const content = <>
    <SealGlyph tone={mode} />
    <Copy variant="labelSm" style={{ color }}>{text}</Copy>
    {onPress && <Copy variant="labelSm" style={{ color: colors.muted }}>▾</Copy>}
  </>;
  const base = [styles.seal, { borderColor: color, backgroundColor: colors.card }];
  if (!onPress) return <View style={base} accessibilityLabel={`Privacy mode: ${text}`}>{content}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={`Privacy mode: ${text}. Change mode`} onPress={onPress} hitSlop={10}
    style={({ pressed }) => [...base, { opacity: pressed ? 0.75 : 1 }]}>{content}</Pressable>;
}

export function Badge({ label, tone }: { label: string; tone?: 'gold' | 'muted' | 'error' | 'open' | 'home' }) {
  const { colors } = useTheme();
  const color = tone === 'error' ? colors.error : tone === 'open' ? colors.open : tone === 'home' ? colors.homeNetwork : tone === 'muted' ? colors.muted : colors.accent;
  return <View style={[styles.badge, { borderColor: color }]}>
    <Copy variant="monoSm" style={{ color }}>{label}</Copy>
  </View>;
}

export function Button({ label, onPress, quiet, disabled, danger }: { label: string; onPress: () => void; quiet?: boolean; disabled?: boolean; danger?: boolean }) {
  const { colors } = useTheme();
  const gradient = !quiet && !danger;
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, {
      backgroundColor: gradient ? 'transparent' : quiet ? colors.card : colors.error,
      borderColor: quiet ? colors.border : danger ? colors.error : colors.gold,
      opacity: disabled ? 0.55 : pressed ? 0.82 : 1,
    }]}>
    {gradient && <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%"><Defs>
        <LinearGradient id="btnAurum" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0" stopColor={colors.goldLight} /><Stop offset="0.55" stopColor={colors.goldMid} /><Stop offset="1" stopColor={colors.goldDark} />
        </LinearGradient>
      </Defs><Rect width="100%" height="100%" fill="url(#btnAurum)" rx={radii.button} /></Svg>
    </View>}
    <Copy variant="label" style={{ color: quiet ? (danger ? colors.error : colors.text) : colors.onGold, textAlign: 'center' }}>{label}</Copy>
  </Pressable>;
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  const { colors } = useTheme();
  return <View style={[styles.card, { borderColor: colors.border, backgroundColor: colors.card }, style]}>{children}</View>;
}

export function Divider() {
  const { colors } = useTheme();
  return <View style={[styles.divider, { backgroundColor: colors.border }]} />;
}

export function Notice({ message, error }: { message: string; error?: boolean }) {
  const { colors } = useTheme();
  return <View style={[styles.notice, { borderColor: error ? colors.error : colors.border, backgroundColor: error ? colors.card : colors.backgroundAlt }]}>
    <Copy accessibilityLiveRegion="polite" accessibilityRole={error ? 'alert' : undefined} variant="labelSm" style={{ color: error ? colors.error : colors.muted }}>{message}</Copy>
  </View>;
}

export function EmptyState({ title, body, actionLabel, onAction, icon }: { title: string; body: string; actionLabel?: string; onAction?: () => void; icon?: ReactNode }) {
  return <Card style={styles.empty}>
    {icon}
    <Copy variant="heading" style={{ textAlign: 'center' }}>{title}</Copy>
    <Copy muted style={{ textAlign: 'center' }}>{body}</Copy>
    {actionLabel && onAction && <View style={styles.emptyAction}><Button quiet label={actionLabel} onPress={onAction} /></View>}
  </Card>;
}

export function Chip({ label, muted, selected, onPress, accessibilityLabel }: { label: string; muted?: boolean; selected?: boolean; onPress?: () => void; accessibilityLabel?: string }) {
  const { colors } = useTheme();
  return <Pressable disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={accessibilityLabel}
    accessibilityState={onPress ? { selected } : undefined}
    style={[styles.chip, { borderColor: selected ? colors.gold : colors.border, backgroundColor: selected ? colors.primaryContainer : muted ? colors.background : colors.tone }]}>
    <Copy variant="monoSm" muted={muted} style={selected ? { color: colors.accent } : undefined}>{label}</Copy>
  </Pressable>;
}

export function Progress({ value, total }: { value: number; total: number }) {
  const { colors } = useTheme();
  const ratio = total > 0 ? Math.min(1, value / total) : 0;
  return <View style={[styles.track, { backgroundColor: colors.surfaceLow }]} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: value }}>
    <View style={[styles.fill, { backgroundColor: colors.gold, width: `${Math.round(ratio * 100)}%` }]} />
  </View>;
}

export function Stat({ label, value, caption }: { label: string; value: string; caption?: string }) {
  return <View style={styles.stat}>
    <Copy variant="title" style={{ fontFamily: 'Fraunces_500Medium' }}>{value}</Copy>
    <Copy variant="labelSm" muted numberOfLines={1}>{label}</Copy>
    {caption && <Copy variant="monoSm" muted numberOfLines={1}>{caption}</Copy>}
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
  const [focused, setFocused] = useState(false);
  return <View style={styles.group}>
    <Copy variant="label" muted>{label}</Copy>
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.muted}
      accessibilityLabel={accessibilityLabel ?? label} secureTextEntry={secure} multiline={multiline} autoCapitalize={autoCapitalize}
      autoCorrect={false} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
      style={[styles.field, multiline && styles.fieldMultiline,
        { color: colors.text, borderColor: focused ? colors.gold : colors.border, backgroundColor: colors.card, fontSize: Math.round(15 * fontScale), lineHeight: Math.round(22 * fontScale) }]} />
  </View>;
}

export function ListRow({ title, description, meta, onPress, danger, right }: { title: string; description?: string; meta?: string; onPress?: () => void; danger?: boolean; right?: ReactNode }) {
  const { colors } = useTheme();
  const content = <View style={styles.listRow}>
    <View style={styles.listRowMain}>
      <Copy variant="label" numberOfLines={2} style={danger ? { color: colors.error } : undefined}>{title}</Copy>
      {description && <Copy variant="labelSm" muted numberOfLines={3}>{description}</Copy>}
      {meta && <Copy variant="monoSm" muted numberOfLines={1}>{meta}</Copy>}
    </View>
    {right ?? (onPress && <Copy variant="label" muted>›</Copy>)}
  </View>;
  if (!onPress) return <View style={[styles.listRowWrap, { borderBottomColor: colors.border }]}>{content}</View>;
  return <Pressable accessibilityRole="button" onPress={onPress}
    style={({ pressed }) => [styles.listRowWrap, { borderBottomColor: colors.border, opacity: pressed ? 0.7 : 1 }]}>{content}</Pressable>;
}

export function MenuRow({ label, description, onPress, danger }: { label: string; description?: string; onPress: () => void; danger?: boolean }) {
  return <ListRow title={label} description={description} onPress={onPress} danger={danger} />;
}

export function Dialog({ visible, title, children, onClose }: PropsWithChildren<{ visible: boolean; title: string; onClose: () => void }>) {
  const { colors, reduceMotion } = useTheme();
  return <Modal visible={visible} transparent animationType={reduceMotion ? 'none' : 'slide'} onRequestClose={onClose} statusBarTranslucent>
    <Pressable style={[styles.scrim, { backgroundColor: colors.scrim }]} onPress={onClose} accessibilityLabel="Close dialog" />
    <KeyboardAvoidingView style={styles.sheetWrap} pointerEvents="box-none" behavior="padding">
      <View style={[styles.sheet, { backgroundColor: colors.surfaceHigh, borderColor: colors.border }]}>
        <View style={[styles.grabber, { backgroundColor: colors.border }]} />
        <View style={styles.sheetHeader}>
          <Copy variant="heading">{title}</Copy>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onClose} hitSlop={12} style={styles.dialogClose}>
            <Copy variant="label" muted>✕</Copy>
          </Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetBody}>{children}</ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

export function ConfirmDialog({ visible, title, message, confirmLabel = 'Delete', cancelLabel = 'Cancel', destructive = true, onConfirm, onCancel }: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return <Dialog visible={visible} title={title} onClose={onCancel}>
    <Copy muted>{message}</Copy>
    {destructive
      ? <Button quiet danger label={confirmLabel} onPress={onConfirm} />
      : <Button label={confirmLabel} onPress={onConfirm} />}
    <Button quiet label={cancelLabel} onPress={onCancel} />
  </Dialog>;
}

export function NoticeDialog({ visible, title, message, closeLabel = 'OK', onClose }: {
  visible: boolean;
  title: string;
  message: string;
  closeLabel?: string;
  onClose: () => void;
}) {
  return <Dialog visible={visible} title={title} onClose={onClose}>
    <Copy muted>{message}</Copy>
    <Button label={closeLabel} onPress={onClose} />
  </Dialog>;
}

export function ThinkingDots({ reduceMotion = false }: { reduceMotion?: boolean }) {
  const { colors } = useTheme();
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (reduceMotion) {
      dots.forEach((dot) => dot.setValue(0.55));
      return;
    }
    const loops = dots.map((dot, index) => Animated.loop(Animated.sequence([
      Animated.delay(index * 160),
      Animated.timing(dot, { toValue: 1, duration: 360, easing: Easing.out(Easing.quad), useNativeDriver: true }),
      Animated.timing(dot, { toValue: 0, duration: 360, easing: Easing.in(Easing.quad), useNativeDriver: true }),
      Animated.delay((2 - index) * 160),
    ])));
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [dots, reduceMotion]);
  return <View accessible={false} style={styles.thinkingDots}>
    {dots.map((dot, index) => <Animated.View key={index} style={[styles.thinkingDot, {
      backgroundColor: colors.accent,
      opacity: reduceMotion ? dot : dot.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }),
      transform: [{ translateY: reduceMotion ? 0 : dot.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) }],
    }]} />)}
  </View>;
}

export function Gem({ pulse = false, size = 60 }: { pulse?: boolean; size?: number }) {
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!pulse) { shimmer.setValue(0); return; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(shimmer, { toValue: 1, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(shimmer, { toValue: 0, duration: 1400, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [pulse, shimmer]);
  return <Animated.Image source={LOGO} resizeMode="contain" accessible={false}
    style={{
      width: size,
      height: size,
      opacity: pulse ? shimmer.interpolate({ inputRange: [0, 1], outputRange: [1, 0.82] }) : 1,
      transform: [{ scale: pulse ? shimmer.interpolate({ inputRange: [0, 1], outputRange: [1, 1.05] }) : 1 }],
    }} />;
}

export function Segmented({ options, value, onChange }: { options: readonly { value: string; label: string }[]; value: string; onChange: (value: string) => void }) {
  const { colors } = useTheme();
  return <View style={[styles.segmented, { borderColor: colors.border, backgroundColor: colors.surfaceLow }]}>
    {options.map((option) => {
      const selected = option.value === value;
      return <Pressable key={option.value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => onChange(option.value)}
        style={[styles.segment, selected && { backgroundColor: colors.card, borderColor: colors.gold }]}>
        <Copy variant={selected ? 'label' : 'labelSm'} muted={!selected} style={selected ? { color: colors.accent } : undefined} numberOfLines={1}>{option.label}</Copy>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  page: { padding: spacing.page, gap: spacing.lg },
  heroWash: { position: 'absolute', top: 0, left: 0, right: 0, height: 200 },
  group: { gap: spacing.xs },
  screenHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  screenHeaderMain: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1 },
  backHit: { minWidth: 48, minHeight: 48, justifyContent: 'center' },
  sectionHeader: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: spacing.md },
  button: { minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, borderRadius: radii.button, borderWidth: 1, overflow: 'hidden' },
  card: { padding: spacing.lg, borderRadius: radii.card, borderWidth: 1, gap: spacing.sm },
  divider: { height: StyleSheet.hairlineWidth, width: '100%' },
  notice: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm, borderRadius: radii.chip, borderWidth: 1 },
  empty: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing['2xl'] },
  emptyAction: { marginTop: spacing.sm, alignSelf: 'stretch' },
  chip: { borderRadius: radii.chip, borderWidth: 1, minHeight: 48, justifyContent: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 2, alignSelf: 'flex-start' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  stat: { flex: 1, gap: 2 },
  field: { minHeight: 48, borderWidth: 1, borderRadius: radii.input, paddingHorizontal: spacing.lg, fontFamily: 'Manrope_400Regular', fontSize: 15 },
  fieldMultiline: { minHeight: 96, textAlignVertical: 'top', paddingTop: spacing.md },
  listRowWrap: { borderBottomWidth: StyleSheet.hairlineWidth },
  listRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, paddingVertical: spacing.md, minHeight: 48 },
  listRowMain: { flex: 1, gap: 2 },
  seal: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 1, alignSelf: 'flex-start', borderWidth: 1, borderRadius: radii.full, paddingHorizontal: spacing.md, paddingVertical: spacing.xs + 1 },
  badge: { borderRadius: radii.full, borderWidth: 1, paddingHorizontal: spacing.sm, paddingVertical: 2, alignSelf: 'flex-start' },
  scrim: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '86%', marginHorizontal: spacing.md, marginBottom: spacing.sm, paddingHorizontal: spacing.page, paddingTop: spacing.sm, paddingBottom: spacing.xl, borderTopLeftRadius: radii.sheet, borderTopRightRadius: radii.sheet, borderWidth: 1, gap: spacing.md },
  grabber: { width: 40, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: spacing.xs },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  dialogClose: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  sheetBody: { gap: spacing.md, paddingBottom: spacing.lg },
  thinkingDots: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 16 },
  thinkingDot: { width: 6, height: 6, borderRadius: 3 },
  segmented: { flexDirection: 'row', borderWidth: 1, borderRadius: radii.button, padding: 3, gap: 3 },
  segment: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radii.chip, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: spacing.sm },
});
