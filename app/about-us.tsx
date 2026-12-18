import { useRouter } from 'expo-router';
import { Linking, StyleSheet, Text, View } from 'react-native';
import { Gem, Page } from '@/components/atelier';
import { DetailHeader, Icon, SettingsRow, type IconName } from '@/components/shell';
import { useTheme } from '@/theme';
import { SUPPORT_EMAIL, WEBSITE_URL } from '@/support';

const PRINCIPLES: readonly { icon: IconName; title: string; body: string }[] = [
  { icon: 'shield-check-outline', title: 'Local-first by default', body: 'Your library stays encrypted on your phone. Cloud models are strictly opt-in, never required.' },
  { icon: 'book-open-page-variant-outline', title: 'Grounded in citations', body: 'Every claim links back to the exact page and paragraph in your personal archive.' },
];

export default function AboutUs() {
  const router = useRouter();
  const { colors } = useTheme();

  function support() {
    void Linking.openURL(`mailto:${SUPPORT_EMAIL}`).catch(() => undefined);
  }

  function website() {
    void Linking.openURL(WEBSITE_URL).catch(() => undefined);
  }

  return <Page contentStyle={styles.page}>
    <DetailHeader title="About Us" onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />

    <View style={[styles.hero, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Gem size={44} />
      <Text accessibilityRole="header" style={[styles.heroTitle, { color: colors.text }]}>A quiet study for your mind</Text>
      <Text style={[styles.heroBody, { color: colors.textVariant }]}>
        Knoveliq is crafted by an independent studio of engineers, typographers, and privacy researchers who believe personal intelligence should run on the device in your hand.
      </Text>
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Our principles</Text>
      {PRINCIPLES.map((item) => <View key={item.title} style={[styles.card, styles.principle, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Icon name={item.icon} size={20} color={colors.accent} />
        <View style={styles.principleText}>
          <Text style={[styles.principleTitle, { color: colors.text }]}>{item.title}</Text>
          <Text style={[styles.body, { color: colors.textVariant }]}>{item.body}</Text>
        </View>
      </View>)}
    </View>

    <View style={[styles.card, styles.list, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <SettingsRow label="Website" onPress={website}
        accessory={<Text style={[styles.mono, { color: colors.accent }]}>{WEBSITE_URL.replace(/^https?:\/\//, '')}</Text>} />
      <SettingsRow label="Studio support" onPress={support}
        accessory={<Text style={[styles.mono, { color: colors.accent }]}>{SUPPORT_EMAIL}</Text>} />
      <SettingsRow label="Version & open-source licenses" onPress={() => router.push('/about')} />
      <SettingsRow label="Privacy Policy" onPress={() => router.push('/privacy-policy')} />
      <SettingsRow label="Terms & Conditions" onPress={() => router.push('/terms')} last />
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 20 },
  hero: { borderWidth: 1, borderRadius: 20, padding: 20, alignItems: 'center', gap: 12 },
  heroTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 24, lineHeight: 30, textAlign: 'center' },
  heroBody: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16 },
  principle: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  principleText: { flex: 1, minWidth: 0, gap: 4 },
  principleTitle: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  list: { padding: 0, overflow: 'hidden' },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
});
