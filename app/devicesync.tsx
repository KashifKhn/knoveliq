import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { useTheme } from '@/theme';

export default function DeviceSync() {
  const router = useRouter();
  const { colors } = useTheme();

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Device sync" onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')}
      right={<Tag label="Planned" tone="warning" />} />

    <Notice message="Two-device sync is not available in this build. Nothing leaves this device until paired-device sync ships." />

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.top}>
        <Icon name="shield-lock-outline" size={20} color={colors.sealed} />
        <Text style={[styles.cardTitle, { color: colors.text }]}>Designed to stay zero-knowledge</Text>
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        The planned design encrypts data on-device before transfer, keeps recovery keys only on paired devices, and always excludes local-only documents and collections.
      </Text>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.row}>
        <View style={styles.rowMain}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>This device</Text>
          <Text style={[styles.mono, { color: colors.sealed }]}>Active · Only device</Text>
        </View>
        <Icon name="check-circle-outline" size={18} color={colors.sealed} />
      </View>
      <View style={[styles.row, { borderTopColor: colors.outline, borderTopWidth: StyleSheet.hairlineWidth }]}>
        <View style={styles.rowMain}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>Paired devices</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]}>Pairing is not enabled</Text>
        </View>
      </View>
      <View style={[styles.row, { borderTopColor: colors.outline, borderTopWidth: StyleSheet.hairlineWidth }]}>
        <View style={styles.rowMain}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>Local-only items</Text>
          <Text style={[styles.mono, { color: colors.sealed }]}>Always excluded</Text>
        </View>
        <Icon name="lock-outline" size={18} color={colors.sealed} />
      </View>
    </View>

    <View style={styles.actions}>
      <Button quiet label="Local-only rules" onPress={() => router.push('/localonly')} />
      <Button quiet label="Privacy Center" onPress={() => router.push('/privacy')} />
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 52, paddingVertical: 8 },
  rowMain: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  actions: { gap: 8 },
});
