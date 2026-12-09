import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Gem, Notice, Page } from '@/components/atelier';
import { useWorkspace } from '@/features/workspace/state';
import { useTheme } from '@/theme';

export default function Welcome() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const { finishOnboarding } = useWorkspace();
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle');

  async function finish(target: 'home' | 'library') {
    setStatus('saving');
    try {
      await finishOnboarding();
      router.replace(target === 'library' ? '/library' : '/');
    } catch {
      setStatus('error');
    }
  }

  return <Page scroll={false} contentStyle={styles.page}>
    <View style={styles.topBar}>
      <Text style={[styles.mono, { color: colors.textVariant }]}>1 / 1</Text>
      <Pressable accessibilityRole="button" onPress={() => { void finish('home'); }} disabled={status === 'saving'} hitSlop={8}>
        <Text style={[styles.skip, { color: colors.textVariant }]}>Skip</Text>
      </Pressable>
    </View>

    <View style={styles.hero}>
      <View style={styles.ringWrap}>
        <View style={[styles.ringOuter, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
          <View style={[styles.ringInner, { borderColor: colors.gold }]}>
            <Gem size={56} />
          </View>
        </View>
      </View>
      <View style={styles.copy}>
        <Text accessibilityRole="header" style={[styles.headline, { color: dark ? colors.text : colors.brandDepth }]}>Your knowledge, your device.</Text>
        <Text style={[styles.body, { color: colors.textVariant }]}>Chat with your PDFs, notes and text privately. No account is needed, and keyword search works without any AI model.</Text>
      </View>
    </View>

    <View style={styles.footer}>
      <View style={styles.dots}>
        <View style={[styles.dotActive, { backgroundColor: colors.gold }]} />
        <View style={[styles.dot, { backgroundColor: colors.outline }]} />
        <View style={[styles.dot, { backgroundColor: colors.outline }]} />
      </View>
      {status === 'error' && <Notice error message="Could not save setup. Try again." />}
      <Button label={status === 'saving' ? 'Opening workspace…' : 'Get started'} disabled={status === 'saving'} onPress={() => { void finish('home'); }} />
      <Button quiet label="Continue and import a document" disabled={status === 'saving'} onPress={() => { void finish('library'); }} />
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 20, justifyContent: 'space-between', gap: 24 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  skip: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, paddingVertical: 12 },
  hero: { alignItems: 'center', gap: 32 },
  ringWrap: { alignItems: 'center', justifyContent: 'center' },
  ringOuter: { width: 176, height: 176, borderRadius: 88, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  ringInner: { width: 120, height: 120, borderRadius: 60, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  copy: { alignItems: 'center', gap: 12, maxWidth: 320 },
  headline: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5, textAlign: 'center' },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 16, lineHeight: 25, textAlign: 'center' },
  footer: { gap: 16 },
  dots: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  dotActive: { width: 24, height: 6, borderRadius: 3 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
