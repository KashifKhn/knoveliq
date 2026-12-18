import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { BottomTabBarProps } from 'expo-router/build/layouts/Tabs';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { modeColor, radii, spacing, useTheme, type ExecutionTone } from '@/theme';
import type { ReactNode } from 'react';
import { useTapGuard } from './use-tap-guard';

export type IconName = keyof typeof MaterialCommunityIcons.glyphMap;

export function Icon({ name, size = 22, color }: { name: IconName; size?: number; color?: string }) {
  const { colors } = useTheme();
  return <MaterialCommunityIcons name={name} size={size} color={color ?? colors.text} />;
}

export function IconButton({ name, label, onPress, size = 48, tone }: {
  name: IconName;
  label: string;
  onPress?: () => void;
  size?: number;
  tone?: string;
}) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={!onPress}
    style={({ pressed }) => [styles.iconButton, {
      width: size,
      height: size,
      borderRadius: size / 2,
      borderColor: colors.outline,
      backgroundColor: colors.containerLow,
      opacity: pressed ? 0.7 : 1,
    }]}>
    <Icon name={name} size={20} color={tone ?? colors.textVariant} />
  </Pressable>;
}

export function DetailHeader({ title, subtitle, onBack, right, danger }: { title: string; subtitle?: string; onBack: () => void; right?: ReactNode; danger?: boolean }) {
  const { colors } = useTheme();
  return <View style={[styles.detailHeader, { borderBottomColor: colors.outline }]}>
    <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={onBack} style={styles.detailBack}>
      <Icon name="arrow-left" size={22} color={colors.textVariant} />
    </Pressable>
    <View style={styles.detailTitleWrap}>
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.detailTitle, { color: danger ? colors.error : colors.text }]}>{title}</Text>
      {subtitle && <Text numberOfLines={1} style={[styles.detailSubtitle, { color: colors.textVariant }]}>{subtitle}</Text>}
    </View>
    {right}
  </View>;
}

export function SettingsRow({ label, value, description, onPress, danger, last, accessory }: {
  label: string;
  value?: string;
  description?: string;
  onPress?: () => void;
  danger?: boolean;
  last?: boolean;
  accessory?: ReactNode;
}) {
  const { colors } = useTheme();
  const guard = useTapGuard();
  const handlePress = onPress ? () => guard(onPress) : undefined;
  const content = <>
    <View style={styles.settingsMain}>
      <Text numberOfLines={1} style={[styles.settingsLabel, { color: danger ? colors.error : colors.text }]}>{label}</Text>
      {value && <Text numberOfLines={2} style={[styles.settingsValue, { color: colors.textMuted }]}>{value}</Text>}
      {description && <Text numberOfLines={2} style={[styles.settingsDescription, { color: colors.textVariant }]}>{description}</Text>}
    </View>
    {accessory ?? (onPress && <Icon name="chevron-right" size={20} color={colors.textVariant} />)}
  </>;
  const base = [styles.settingsRow, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.outline }];
  if (!onPress) return <View style={base}>{content}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={value ? `${label}, ${value}` : label} onPress={handlePress}
    style={({ pressed }) => [...base, { opacity: pressed ? 0.65 : 1 }]}>{content}</Pressable>;
}

export function Toggle({ value, onChange, label, disabled }: { value: boolean; onChange: (value: boolean) => void; label: string; disabled?: boolean }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{ checked: value, disabled }} disabled={disabled}
    onPress={() => onChange(!value)} hitSlop={8} style={styles.toggleHit}>
    <View style={[styles.toggleTrack, { backgroundColor: value ? colors.gold : colors.container, borderColor: value ? colors.gold : colors.outline, opacity: disabled ? 0.5 : 1 }]}>
      <View style={[styles.toggleKnob, { backgroundColor: value ? colors.onGold : colors.textVariant, alignSelf: value ? 'flex-end' : 'flex-start' }]} />
    </View>
  </Pressable>;
}

export function WorkspaceHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: ReactNode }) {
  const { colors, dark } = useTheme();
  return <View style={styles.header}>
    <View style={styles.headerMain}>
      <Text accessibilityRole="header" numberOfLines={1}
        style={[styles.display, { color: dark ? colors.text : colors.brandDepth }]}>{title}</Text>
      {subtitle && <Text numberOfLines={1} style={[styles.mono, { color: colors.textVariant }]}>{subtitle}</Text>}
    </View>
    {right}
  </View>;
}

const SEAL: Record<ExecutionTone, { icon: IconName; text: string }> = {
  sealed: { icon: 'shield-check-outline', text: 'Sealed · local-only' },
  open: { icon: 'cloud-outline', text: 'Open · cloud AI' },
  home: { icon: 'home-assistant', text: 'Home network' },
};

export function ModePill({ mode, onPress }: { mode: ExecutionTone; onPress?: () => void }) {
  const { colors } = useTheme();
  const color = modeColor(colors, mode);
  return <Pressable accessibilityRole="button" accessibilityLabel={`Privacy mode: ${SEAL[mode].text}. Change mode`} onPress={onPress} disabled={!onPress}
    hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
    style={({ pressed }) => [styles.modePill, { borderColor: color, backgroundColor: colors.primaryContainer, opacity: pressed ? 0.75 : 1 }]}>
    <Icon name={SEAL[mode].icon} size={14} color={color} />
    <Text style={[styles.pillLabel, { color }]}>{SEAL[mode].text}</Text>
  </Pressable>;
}

export function SectionRow({ title, actionLabel, onAction }: { title: string; actionLabel?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return <View style={styles.sectionRow}>
    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.text }]}>{title}</Text>
    {actionLabel && <Pressable accessibilityRole="button" onPress={onAction} style={styles.sectionAction}>
      <Text style={[styles.link, { color: colors.accent }]}>{actionLabel}</Text>
    </Pressable>}
  </View>;
}

export function SearchField({ value, onChangeText, placeholder, trailing }: {
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  trailing?: ReactNode;
}) {
  const { colors, fontScale } = useTheme();
  return <View style={[styles.searchField, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
    <Icon name="magnify" size={20} color={colors.textVariant} />
    <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} placeholderTextColor={colors.textMuted}
      accessibilityLabel={placeholder} autoCorrect={false} returnKeyType="search"
      style={[styles.searchInput, { color: colors.text, fontSize: Math.round(14 * fontScale) }]} />
    {trailing}
  </View>
}

export function AskBar({ value, onChangeText, onSubmit, onAttach, onMic }: {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  onAttach: () => void;
  onMic: () => void;
}) {
  const { colors, fontScale } = useTheme();
  return <View style={[styles.askBar, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
    <TextInput value={value} onChangeText={onChangeText} onSubmitEditing={onSubmit} placeholder="Ask anything"
      placeholderTextColor={colors.textMuted} accessibilityLabel="Ask anything about your knowledge" returnKeyType="send"
      style={[styles.askInput, { color: colors.text, fontSize: Math.round(14 * fontScale) }]} />
    <Pressable accessibilityRole="button" accessibilityLabel="Attach document" onPress={onAttach} style={styles.askAction}>
      <Icon name="paperclip" size={20} color={colors.textVariant} />
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Voice input" onPress={onMic} style={styles.askAction}>
      <Icon name="microphone-outline" size={20} color={colors.accent} />
    </Pressable>
  </View>;
}

export function SoftChip({ label }: { label: string }) {
  const { colors } = useTheme();
  return <View style={[styles.softChip, { backgroundColor: colors.container, borderColor: colors.outline }]}>
    <Text style={[styles.pillLabel, { color: colors.textVariant }]}>{label}</Text>
  </View>;
}

export function QuickCard({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const { colors } = useTheme();
  const guard = useTapGuard();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => guard(onPress)}
    style={({ pressed }) => [styles.quickCard, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
    <Icon name={icon} size={20} color={colors.accent} />
    <Text style={[styles.quickLabel, { color: colors.text }]}>{label}</Text>
  </Pressable>;
}

export function PreviewRow({ dot, icon, title, subtitle, trailing, trailingNode, onPress, onLongPress }: {
  dot?: string;
  icon?: IconName;
  title: string;
  subtitle?: string;
  trailing?: string;
  trailingNode?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  const { colors } = useTheme();
  const guard = useTapGuard();
  const handlePress = onPress ? () => guard(onPress) : undefined;
  const lead = dot
    ? <View style={[styles.dot, { backgroundColor: dot }]} />
    : icon
      ? <Icon name={icon} size={20} color={colors.accent} />
      : null;
  const content = <>
    {lead}
    <View style={styles.rowMain}>
      <Text numberOfLines={1} style={[styles.rowTitle, { color: colors.text }]}>{title}</Text>
      {subtitle && <Text numberOfLines={1} style={[styles.rowSubtitle, { color: colors.textVariant }]}>{subtitle}</Text>}
    </View>
    {trailingNode ?? (trailing && <Text numberOfLines={1} style={[styles.mono, styles.trailing, { color: colors.textVariant }]}>{trailing}</Text>)}
  </>;
  const style = [styles.previewRow, { borderColor: colors.outline, backgroundColor: colors.containerLow }];
  if (!onPress && !onLongPress) return <View style={style}>{content}</View>;
  return <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={handlePress} onLongPress={onLongPress} delayLongPress={400}
    style={({ pressed }) => [...style, { opacity: pressed ? 0.75 : 1 }]}>{content}</Pressable>;
}

export function CollectionTile({ icon, name, meta, localOnly, width, onPress }: {
  icon: IconName;
  name: string;
  meta: string;
  localOnly?: boolean;
  width?: number;
  onPress?: () => void;
}) {
  const { colors } = useTheme();
  const guard = useTapGuard();
  return <Pressable accessibilityRole="button" accessibilityLabel={`${name}, ${meta}`} onPress={onPress ? () => guard(onPress) : undefined}
    style={({ pressed }) => [styles.collectionTile, {
      width,
      borderColor: colors.outline,
      backgroundColor: colors.containerLow,
      opacity: pressed ? 0.75 : 1,
    }]}>
    <View style={styles.collectionTop}>
      <Icon name={icon} size={22} color={colors.accent} />
      {localOnly && <View style={[styles.localPill, { backgroundColor: colors.primaryContainer }]}>
        <Icon name="lock-outline" size={12} color={colors.sealed} />
        <Text style={[styles.pillLabel, { color: colors.sealed }]}>Local</Text>
      </View>}
    </View>
    <View style={styles.collectionBottom}>
      <Text numberOfLines={2} style={[styles.collectionName, { color: colors.text }]}>{name}</Text>
      <Text style={[styles.mono, { color: colors.textVariant }]}>{meta}</Text>
    </View>
  </Pressable>;
}

export function StatusStrip({ icon = 'check-circle-outline', label, value }: { icon?: IconName; label: string; value: string }) {
  const { colors } = useTheme();
  return <View style={[styles.statusStrip, { backgroundColor: colors.container, borderColor: colors.outline }]}>
    <View style={styles.statusMain}>
      <Icon name={icon} size={18} color={colors.sealed} />
      <Text numberOfLines={1} style={[styles.statusLabel, { color: colors.text }]}>{label}</Text>
    </View>
    <Text style={[styles.mono, { color: colors.textVariant }]}>{value}</Text>
  </View>;
}

export function FloatingAction({ label, icon = 'plus', onPress, disabled, iconOnly, bottomOffset = 20 }: {
  label: string;
  icon?: IconName;
  onPress: () => void;
  disabled?: boolean;
  iconOnly?: boolean;
  bottomOffset?: number;
}) {
  return <View pointerEvents="box-none" style={[styles.fabWrap, { bottom: bottomOffset }]}>
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} disabled={disabled}
      style={({ pressed }) => [styles.fab, iconOnly && styles.fabIconOnly, { opacity: disabled ? 0.55 : pressed ? 0.85 : 1 }]}>
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="fabGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0" stopColor="#E8C987" />
            <Stop offset="1" stopColor="#C79A3B" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" rx={iconOnly ? 28 : 26} fill="url(#fabGold)" />
      </Svg>
      <Icon name={icon} size={iconOnly ? 24 : 20} color="#1A1206" />
      {!iconOnly && <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.fabLabel, { color: '#1A1206' }]}>{label}</Text>}
    </Pressable>
  </View>;
}

export function TabsPill({ options, value, onChange }: {
  options: readonly { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { colors } = useTheme();
  return <View style={[styles.tabsPill, { borderColor: colors.outline, backgroundColor: colors.container }]}>
    {options.map((option) => {
      const selected = option.value === value;
      return <Pressable key={option.value} accessibilityRole="tab" accessibilityState={{ selected }} onPress={() => onChange(option.value)}
        style={[styles.tabItem, selected && { backgroundColor: colors.containerLow }]}>
        <Text numberOfLines={1} style={[styles.pillLabel, { color: selected ? colors.accent : colors.textVariant }]}>{option.label}</Text>
      </Pressable>;
    })}
  </View>;
}

export function Tag({ label, tone = 'sealed' }: { label: string; tone?: 'sealed' | 'warning' | 'error' }) {
  const { colors } = useTheme();
  const color = tone === 'warning' ? colors.warning : tone === 'error' ? colors.error : colors.sealed;
  return <View style={[styles.tag, { borderColor: colors.outline, backgroundColor: tone === 'sealed' ? colors.primaryContainer : colors.containerLow }]}>
    <Text style={[styles.pillLabel, { color }]}>{label}</Text>
  </View>;
}

const TAB_ICONS: Record<string, { active: IconName; idle: IconName }> = {
  index: { active: 'home', idle: 'home-outline' },
  chats: { active: 'message-text', idle: 'message-text-outline' },
  library: { active: 'folder', idle: 'folder-outline' },
  models: { active: 'memory', idle: 'memory' },
};

export function FloatingTabBar({ state, navigateToTab, insets }: BottomTabBarProps) {
  const { colors } = useTheme();
  return <View style={[styles.tabBar, {
    backgroundColor: colors.containerHigh,
    borderTopColor: colors.outline,
    paddingBottom: Math.max(insets.bottom, spacing.sm),
  }]}>
    {state.routes.map((route, index) => {
      const focused = state.index === index;
      const icons = TAB_ICONS[route.name] ?? { active: 'circle', idle: 'circle-outline' };
      const label = route.name === 'index' ? 'Home' : route.name.charAt(0).toUpperCase() + route.name.slice(1);
      const color = focused ? colors.accent : colors.textVariant;
      const onPress = () => {
        if (!focused) navigateToTab(route.key);
      };
      return <Pressable key={route.key} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={label} onPress={onPress}
        style={styles.tabButton}>
        <Icon name={focused ? icons.active : icons.idle} size={22} color={color} />
        <Text style={[styles.tabLabel, { color }]}>{label}</Text>
      </Pressable>;
    })}
  </View>;
}

export function Carousel({ children }: { children: ReactNode }) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.carousel}>{children}</ScrollView>;
}

const styles = StyleSheet.create({
  iconButton: { alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  detailHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingBottom: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  detailBack: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  detailTitleWrap: { flex: 1, minWidth: 0, gap: 1 },
  detailTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  detailSubtitle: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 11, lineHeight: 16 },
  settingsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, minHeight: 56, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  settingsMain: { flex: 1, minWidth: 0, gap: 2 },
  settingsLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  settingsValue: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  settingsDescription: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  toggleHit: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  toggleTrack: { width: 44, height: 24, borderRadius: 12, borderWidth: 1, justifyContent: 'center', paddingHorizontal: 2 },
  toggleKnob: { width: 18, height: 18, borderRadius: 9 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  headerMain: { flex: 1, gap: spacing.xs },
  display: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  modePill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, alignSelf: 'flex-start', borderRadius: radii.full, borderWidth: 1, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  pillLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  sectionRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: spacing.md },
  sectionAction: { minHeight: 48, justifyContent: 'center' },
  sectionTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  link: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  searchField: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 56, borderWidth: 1, borderRadius: radii.input, paddingHorizontal: spacing.lg },
  askBar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 56, borderWidth: 1, borderRadius: radii.input, paddingLeft: spacing.lg, paddingRight: spacing.sm },
  askInput: { flex: 1, minWidth: 0, fontFamily: 'Manrope_400Regular', paddingVertical: 14 },
  askAction: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  searchInput: { flex: 1, minWidth: 0, fontFamily: 'Manrope_400Regular', paddingVertical: 14 },
  softChip: { borderRadius: radii.chip, borderWidth: 1, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  quickCard: { flexGrow: 1, flexBasis: '45%', minHeight: 108, borderRadius: radii.card, borderWidth: 1, padding: spacing.lg, justifyContent: 'space-between', gap: spacing.md },
  quickLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  previewRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64, borderWidth: 1, borderRadius: radii.card, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  dot: { width: 8, height: 8, borderRadius: 4 },
  rowMain: { flex: 1, minWidth: 0, gap: 2 },
  rowTitle: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  rowSubtitle: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  trailing: { flexShrink: 0 },
  collectionTile: { flexShrink: 0, minHeight: 124, borderRadius: radii.card, borderWidth: 1, padding: spacing.lg, justifyContent: 'space-between', gap: spacing.lg },
  collectionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  collectionBottom: { gap: spacing.xs },
  collectionName: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  localPill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radii.full, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  statusStrip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, borderRadius: radii.card, borderWidth: 1, paddingHorizontal: spacing.lg, paddingVertical: spacing.md },
  statusMain: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flex: 1, minWidth: 0 },
  statusLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, flexShrink: 1 },
  fabWrap: { position: 'absolute', left: 0, right: 0, alignItems: 'flex-end', paddingHorizontal: spacing.page },
  fab: { minHeight: 52, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.xl, borderRadius: radii.full, overflow: 'hidden', elevation: 6, shadowColor: '#000', shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  fabIconOnly: { width: 56, height: 56, minHeight: 56, paddingHorizontal: 0, justifyContent: 'center', borderRadius: 28 },
  fabLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1, flexShrink: 1 },
  tabsPill: { flexDirection: 'row', borderWidth: 1, borderRadius: radii.button, padding: spacing.xs, gap: spacing.xs },
  tabItem: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: radii.chip, paddingHorizontal: spacing.sm },
  tag: { alignSelf: 'flex-start', borderRadius: radii.full, borderWidth: 1, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  tabBar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm, paddingHorizontal: spacing.md },
  tabButton: { flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: spacing.xs },
  tabLabel: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  carousel: { gap: spacing.md, paddingBottom: spacing.xs },
});
