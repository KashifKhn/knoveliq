import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Field, Notice, Page } from '@/components/atelier';
import { Icon } from '@/components/shell';
import { useOcr } from '@/features/ocr/useOcr';
import { useTheme } from '@/theme';

export default function OcrScreen() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const { state, pick, capture, updateText, importText, reset } = useOcr();
  const busy = state.status === 'picking' || state.status === 'recognizing' || state.status === 'importing';
  const ready = state.status === 'ready' || state.status === 'importing';

  return <Page contentStyle={styles.page}>
    <View style={[styles.header, { borderBottomColor: colors.outline }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back to Import" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/library'))} style={styles.headerIcon}>
        <Icon name="arrow-left" size={22} color={colors.textVariant} />
      </Pressable>
      <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>Scan &amp; OCR Review</Text>
      <View style={[styles.badge, { backgroundColor: colors.primaryContainer, borderColor: colors.outline }]}>
        <Text style={[styles.badgeLabel, { color: colors.sealed }]}>On-device</Text>
      </View>
    </View>

    {state.status === 'imported' ? <>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Icon name="check-circle-outline" size={28} color={colors.sealed} />
        <Text style={[styles.cardTitle, { color: colors.text }]}>{state.duplicate ? 'Already in your library' : 'Saved to your library'}</Text>
        <Text style={[styles.body, { color: colors.textVariant }]}>
          {state.duplicate ? 'This recognized text was imported before.' : 'The recognized text was imported and indexed on this device. The original image was not kept.'}
        </Text>
      </View>
      {state.documentId > 0 && <Button label="Open document" onPress={() => router.push({ pathname: '/document/[id]', params: { id: String(state.documentId) } })} />}
      <Button quiet label="Scan another image" onPress={reset} />
      <Button quiet label="Back to Library" onPress={() => router.replace('/library')} />
    </> : ready ? <>
      <View style={[styles.captureCard, { borderColor: colors.gold, backgroundColor: colors.container }]}>
        <View style={styles.captureMain}>
          <View style={[styles.thumbnail, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
            <Icon name="line-scan" size={24} color={colors.accent} />
          </View>
          <View style={styles.captureText}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>Page 1 captured</Text>
            <Text style={[styles.mono, { color: colors.textVariant }]}>{state.fileName || 'On-device OCR · Sealed'}</Text>
          </View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Retake photo" onPress={() => void capture()} disabled={busy}
          style={[styles.outlineButton, { borderColor: colors.outline }]}>
          <Text style={[styles.outlineLabel, { color: colors.text }]}>Retake</Text>
        </Pressable>
      </View>

      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.cardTop}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Extracted text</Text>
          <Text style={[styles.caption, { color: colors.textVariant }]}>Editable</Text>
        </View>
        <Field label="Review and fix before importing" value={state.text} onChangeText={updateText} multiline autoCapitalize="sentences" />
        {state.status === 'importing' && <Notice message="Importing and indexing on this device…" />}
      </View>

      <View style={styles.actions}>
        <View style={styles.actionCell}><Button quiet label="Discard" disabled={busy} onPress={reset} /></View>
        <View style={styles.actionCell}><Button label={state.status === 'importing' ? 'Saving…' : 'Save to Library'} disabled={busy || !state.text.trim()} onPress={() => void importText(false)} /></View>
      </View>
      <Button quiet label="Import as private" disabled={busy || !state.text.trim()} onPress={() => void importText(true)} />
    </> : <>
      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={[styles.scanner, { borderColor: colors.gold, backgroundColor: colors.container }]}>
          <Icon name="line-scan" size={40} color={colors.accent} />
        </View>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Read a page on this device</Text>
        <Text style={[styles.body, { color: colors.textVariant }]}>
          Take a photo or pick an image of a page, receipt or note. Only the recognized text is reviewed and stored; the image itself is not kept and nothing is uploaded.
        </Text>
      </View>
      {state.status === 'recognizing' && <Notice message="Recognizing text on this device…" />}
      {state.status === 'error' && <Notice error message={state.message} />}
      <Button label={state.status === 'picking' ? 'Opening camera…' : 'Take photo'} disabled={busy} onPress={() => void capture()} />
      <Button quiet label="Choose image" disabled={busy} onPress={() => void pick()} />
    </>}
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  headerIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  title: { flex: 1, fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  badge: { borderRadius: 9999, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 4 },
  badgeLabel: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  captureCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  captureMain: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  thumbnail: { width: 52, height: 68, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  captureText: { flex: 1, minWidth: 0, gap: 2 },
  cardTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  scanner: { height: 96, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  outlineButton: { minHeight: 40, paddingHorizontal: 12, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  outlineLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  actions: { flexDirection: 'row', gap: 12 },
  actionCell: { flex: 1 },
});
