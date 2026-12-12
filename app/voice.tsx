import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Button, Gem, Notice, Page } from '@/components/atelier';
import { Icon } from '@/components/shell';
import { useVoice } from '@/features/voice/useVoice';
import { useTheme } from '@/theme';

export default function VoiceScreen() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const { model, modelLoading, state, pick, stop, updateText, reset, startChat, saveNote } = useVoice();
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);
  const busy = state.status === 'picking' || state.status === 'transcribing';

  async function ask() {
    if (state.status !== 'ready') return;
    const chatId = await startChat(state.text);
    if (chatId) router.push(`/chat/${chatId}?mode=general&draft=${encodeURIComponent(state.text.trim())}`);
  }

  async function note() {
    if (state.status !== 'ready') return;
    const saved = await saveNote(state.text);
    setMessageError(!saved);
    setMessage(saved ? 'Transcript saved to Study → Notes.' : 'Could not save the transcript. Try again.');
  }

  const status = modelLoading ? 'Preparing model…'
    : !model ? 'Speech model required'
      : state.status === 'transcribing' ? 'Transcribing on this device…'
        : state.status === 'ready' ? 'Transcript ready'
          : 'Ready for a WAV file';

  return <Page scroll={false} hero contentStyle={styles.page}>
    <View style={styles.topBar}>
      <Pressable accessibilityRole="button" accessibilityLabel="Close voice mode" onPress={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} style={[styles.roundButton, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Icon name="close" size={20} color={colors.textVariant} />
      </Pressable>
      <View style={[styles.modePill, { borderColor: colors.outline, backgroundColor: colors.primaryContainer }]}>
        <Icon name="shield-check-outline" size={14} color={colors.sealed} />
        <Text style={[styles.pillLabel, { color: colors.sealed }]}>Offline voice · Sealed</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Voice settings" onPress={() => router.push('/voicesettings')} style={[styles.roundButton, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Icon name="tune-variant" size={20} color={colors.textVariant} />
      </Pressable>
    </View>

    <View style={styles.centerpiece}>
      <View style={[styles.ringOuter, { borderColor: colors.gold }]} />
      <View style={[styles.ringInner, { borderColor: colors.gold }]} />
      <View style={styles.gemWrap}><Gem size={96} /></View>
    </View>

    <Text style={[styles.status, { color: colors.accent }]}>{status}</Text>

    {!modelLoading && !model && <>
      <Notice message="Install the Whisper Tiny English speech model in Models to transcribe audio." />
      <Button quiet label="Open Models" onPress={() => router.push('/models')} />
    </>}

    {message && <Notice error={messageError} message={message} />}
    {state.status === 'error' && <Notice error message={state.message} />}
    {state.status === 'transcribing' && <Notice message={`Transcribing ${state.fileName} on this device…`} />}

    {state.status === 'ready' ? <View style={[styles.transcriptCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.eyebrow, { color: colors.textVariant }]}>{state.fileName}</Text>
      <TextInput value={state.text} onChangeText={updateText} multiline autoCapitalize="sentences"
        accessibilityLabel="Transcript" placeholder="Transcript" placeholderTextColor={colors.textMuted}
        style={[styles.transcript, { color: dark ? colors.text : colors.brandDepth }]} />
      <View style={styles.transcriptActions}>
        <Button label="Ask in chat" disabled={!state.text.trim()} onPress={() => void ask()} />
        <View style={styles.row}>
          <View style={styles.actionCell}><Button quiet label="Save as note" disabled={!state.text.trim()} onPress={() => void note()} /></View>
          <View style={styles.actionCell}><Button quiet label="Discard" onPress={() => { setMessage(null); reset(); }} /></View>
        </View>
      </View>
    </View> : <View style={[styles.transcriptCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.placeholder, { color: colors.textVariant }]}>
        {model ? 'Choose a 16 kHz mono WAV file. whisper.cpp runs locally and the audio is never uploaded.' : 'The speech model runs entirely on this device once installed.'}
      </Text>
    </View>}

    <View style={styles.footer}>
      <View style={styles.footerMain}>
        <Text style={[styles.footerLabel, { color: colors.textVariant }]}>{state.status === 'transcribing' ? 'Transcribing…' : 'On-device transcription'}</Text>
        <Text style={[styles.footerHint, { color: colors.textMuted }]}>16 kHz mono WAV · live microphone capture not included</Text>
      </View>
      {state.status === 'transcribing'
        ? <Pressable accessibilityRole="button" accessibilityLabel="Stop transcription" onPress={stop} style={styles.micButton}>
          <Icon name="stop" size={28} color="#1A1206" />
        </Pressable>
        : <Pressable accessibilityRole="button" accessibilityLabel={model ? 'Choose WAV audio' : 'Open Models'} disabled={busy || modelLoading}
          onPress={() => (model ? void pick() : router.push('/models'))} style={[styles.micButton, { opacity: busy || modelLoading ? 0.55 : 1 }]}>
          <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
            <Defs>
              <LinearGradient id="micGold" x1="0%" y1="0%" x2="100%" y2="100%">
                <Stop offset="0" stopColor="#E8C987" />
                <Stop offset="1" stopColor="#C79A3B" />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" rx={32} fill="url(#micGold)" />
          </Svg>
          <Icon name={model ? 'microphone' : 'download'} size={28} color="#1A1206" />
        </Pressable>}
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { flex: 1, padding: 20, gap: 16 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  roundButton: { width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  modePill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 9999, paddingHorizontal: 12, paddingVertical: 6 },
  pillLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  centerpiece: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 220 },
  ringOuter: { position: 'absolute', width: 220, height: 220, borderRadius: 110, borderWidth: 1, opacity: 0.25 },
  ringInner: { position: 'absolute', width: 172, height: 172, borderRadius: 86, borderWidth: 1, opacity: 0.45 },
  gemWrap: { alignItems: 'center', justifyContent: 'center' },
  gem: { width: 96, height: 96, alignItems: 'center', justifyContent: 'center' },
  status: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, textAlign: 'center' },
  transcriptCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  eyebrow: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, textAlign: 'center' },
  transcript: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 26, textAlign: 'center', minHeight: 80, textAlignVertical: 'top' },
  transcriptActions: { gap: 10 },
  placeholder: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20, textAlign: 'center', paddingVertical: 8 },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  footerMain: { flex: 1, minWidth: 0, gap: 2 },
  footerLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  footerHint: { fontFamily: 'Manrope_400Regular', fontSize: 11, lineHeight: 14 },
  micButton: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  row: { flexDirection: 'row', gap: 10 },
  actionCell: { flex: 1 },
});
