import { StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Gem } from '@/components/atelier';

export function BootSplash() {
  const dark = useColorScheme() === 'dark';
  const background = dark ? '#0D0A12' : '#FAF6EF';
  const text = dark ? '#F4EFE7' : '#3B2252';
  const muted = dark ? '#B3ACBF' : '#5E5669';
  const gold = dark ? '#D8B36A' : '#C79A3B';

  return <SafeAreaView style={[styles.safe, { backgroundColor: background }]}>
    <View style={styles.center}>
      <Gem size={76} />
      <Text style={[styles.wordmark, { color: text }]}>Knoveliq</Text>
      <Text style={[styles.tagline, { color: muted }]}>Your knowledge. Your device. Your choice.</Text>
    </View>
    <View style={styles.footer}>
      <View style={[styles.badge, { borderColor: gold }]}>
        <Text style={[styles.badgeText, { color: gold }]}>Sealed · offline-first</Text>
      </View>
    </View>
  </SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 32 },
  wordmark: { fontSize: 34, lineHeight: 42, letterSpacing: -0.5, fontWeight: '600' },
  tagline: { fontSize: 14, lineHeight: 20, textAlign: 'center' },
  footer: { alignItems: 'center', paddingBottom: 32 },
  badge: { borderWidth: 1, borderRadius: 9999, paddingHorizontal: 14, paddingVertical: 6 },
  badgeText: { fontSize: 11, lineHeight: 14, letterSpacing: 0.4, fontWeight: '600' },
});
