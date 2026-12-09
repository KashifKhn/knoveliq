import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Page } from '@/components/atelier';
import { Icon, Tag } from '@/components/shell';
import { useTheme } from '@/theme';

type Props = {
  step: number;
  total: number;
  title: string;
  body?: string;
  badge?: string;
  onBack?: () => void;
  onSkip?: () => void;
  nextLabel?: string;
  onNext: () => void;
  nextDisabled?: boolean;
  children?: ReactNode;
};

export function OnboardingShell({ step, total, title, body, badge, onBack, onSkip, nextLabel = 'Continue', onNext, nextDisabled, children }: Props) {
  const { colors, dark } = useTheme();
  return <Page contentStyle={styles.page}
    overlay={<View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
      <Button label={nextLabel} onPress={onNext} disabled={nextDisabled} />
    </View>}>
    <View style={styles.topBar}>
      {onBack
        ? <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={styles.roundButton}>
          <Icon name="arrow-left" size={22} color={colors.textVariant} />
        </Pressable>
        : <View style={styles.roundButton} />}
      <Text style={[styles.mono, { color: colors.textVariant }]}>Step {step} of {total}</Text>
      {onSkip
        ? <Pressable accessibilityRole="button" accessibilityLabel="Skip step" onPress={onSkip} style={styles.skip}>
          <Text style={[styles.skipLabel, { color: colors.textVariant }]}>Skip</Text>
        </Pressable>
        : <View style={styles.skip} />}
    </View>

    <View style={styles.heading}>
      {badge && <Tag label={badge} />}
      <Text accessibilityRole="header" style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>{title}</Text>
      {body && <Text style={[styles.body, { color: colors.textVariant }]}>{body}</Text>}
    </View>

    {children}
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 120, gap: 20 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, minHeight: 48 },
  roundButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  skip: { minWidth: 48, minHeight: 48, alignItems: 'flex-end', justifyContent: 'center' },
  skipLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
  heading: { gap: 10 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 16, lineHeight: 25 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12 },
});
