import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { useModels } from '@/features/models/useModels';
import { useTheme } from '@/theme';

const GB = 1024 * 1024 * 1024;

export default function VoiceSettings() {
  const router = useRouter();
  const { colors } = useTheme();
  const { models } = useModels();
  const speech = models.find((row) => row.installed && row.entry.purpose === 'speech');

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Voice playback" onBack={() => router.canGoBack() ? router.back() : router.replace('/voice')}
      right={<Tag label="Planned" tone="warning" />} />

    <Notice message="Text-to-speech playback is not implemented in this build. Voice mode currently turns WAV audio into on-device text; it does not read replies aloud." />

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.top}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Speech model</Text>
        <Icon name={speech ? 'check-circle-outline' : 'alert-circle-outline'} size={20} color={speech ? colors.sealed : colors.warning} />
      </View>
      {speech
        ? <Text style={[styles.body, { color: colors.textVariant }]}>
          {speech.entry.name} is installed ({(speech.entry.size / GB).toFixed(2)} GB). It transcribes audio locally; playback would need a separate synthesis model.
        </Text>
        : <Text style={[styles.body, { color: colors.textVariant }]}>
          No speech model is installed. Install Whisper Tiny English from Models to transcribe WAV audio on this device.
        </Text>}
      <View style={styles.split}>
        <Button quiet label={speech ? 'Open Voice' : 'Open Models'} onPress={() => router.push(speech ? '/voice' : '/models')} />
        <Button quiet label="Open Models" onPress={() => router.push('/models')} />
      </View>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.cardTitle, { color: colors.text }]}>What works today</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Voice mode transcribes a 16 kHz mono WAV with whisper.cpp and keeps the audio on this device. Transcripts can be edited, saved as notes, or sent into a chat.
      </Text>
      <Pressable accessibilityRole="button" onPress={() => router.push('/voice')} style={styles.linkRow}>
        <Text style={[styles.link, { color: colors.accent }]}>Open voice transcription</Text>
        <Icon name="chevron-right" size={18} color={colors.textVariant} />
      </Pressable>
    </View>

    <Text style={[styles.mono, { color: colors.textMuted }]}>Playback voices, speaking pace and auto-read are not stored because playback itself is unavailable.</Text>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  split: { flexDirection: 'row', gap: 8 },
  linkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  link: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18 },
});
