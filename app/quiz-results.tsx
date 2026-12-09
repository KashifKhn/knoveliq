import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Page, Progress } from '@/components/atelier';
import { DetailHeader } from '@/components/shell';
import { useTheme } from '@/theme';

export default function QuizResults() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const params = useLocalSearchParams<{ score?: string; total?: string; deck?: string }>();
  const total = Math.max(0, Number(params.total ?? 0) || 0);
  const score = Math.max(0, Math.min(total, Number(params.score ?? 0) || 0));
  const deck = typeof params.deck === 'string' ? params.deck : '';
  const percent = total > 0 ? Math.round((score / total) * 100) : 0;

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Quiz results" onBack={() => router.replace('/study')} />
    <Text style={[styles.mono, { color: colors.sealed }]}>Sealed · {deck || 'Practice quiz'}</Text>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.top}>
        <Text style={[styles.caption, { color: colors.textVariant }]}>Score</Text>
        <Text style={[styles.mono, { color: colors.accent }]}>{score} / {total} correct</Text>
      </View>
      <Text style={[styles.big, { color: dark ? colors.text : colors.brandDepth }]}>{percent}%</Text>
      <Progress value={score} total={Math.max(1, total)} />
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.cardTitle, { color: colors.text }]}>Review</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        {total - score > 0
          ? `${total - score} ${total - score === 1 ? 'question' : 'questions'} to revisit. Practice the deck again to reinforce them.`
          : 'Every question was marked correct. Run the deck again to keep it fresh.'}
      </Text>
      <Button label="Practice again" onPress={() => router.replace('/quiz-config')} />
      <Button quiet label="Done" onPress={() => router.replace('/study')} />
    </View>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  caption: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
  big: { fontFamily: 'Fraunces_500Medium', fontSize: 32, lineHeight: 40, letterSpacing: -0.5 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
});
