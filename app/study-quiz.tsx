import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Notice, Page, Progress } from '@/components/atelier';
import { DetailHeader, Tag } from '@/components/shell';
import { workspace, type QuizItemRow } from '@/database/workspace';
import { useTheme } from '@/theme';

export default function StudyQuiz() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const params = useLocalSearchParams<{ deck?: string; count?: string }>();
  const deck = typeof params.deck === 'string' ? params.deck : '';
  const count = Math.max(1, Math.min(50, Number(params.count ?? 10) || 10));
  const [questions, setQuestions] = useState<QuizItemRow[]>([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [score, setScore] = useState({ got: 0, missed: 0 });
  const [error, setError] = useState(false);

  useEffect(() => {
    void workspace.quizItems.list().then((rows) => {
      setQuestions(rows.filter((row) => row.deck === deck).slice(0, count));
      setError(false);
    }).catch(() => setError(true));
  }, [count, deck]);

  const total = questions.length;
  const question = questions[index];

  const grade = useCallback((correct: boolean) => {
    const nextGot = score.got + (correct ? 1 : 0);
    const nextMissed = score.missed + (correct ? 0 : 1);
    setScore({ got: nextGot, missed: nextMissed });
    if (index + 1 >= total) {
      router.replace(`/quiz-results?score=${nextGot}&total=${total}&deck=${encodeURIComponent(deck)}`);
    } else {
      setIndex(index + 1);
      setRevealed(false);
    }
  }, [deck, index, router, score.got, score.missed, total]);

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Practice quiz" onBack={() => router.canGoBack() ? router.back() : router.replace('/study')}
      right={<Text style={[styles.mono, { color: colors.textVariant }]}>{score.got}/{score.got + score.missed}</Text>} />

    <View style={styles.metaRow}>
      <Text style={[styles.mono, { color: colors.accent }]}>Question {Math.min(index + 1, total)} of {total} · {deck || 'All decks'}</Text>
    </View>
    <Progress value={index} total={Math.max(1, total)} />

    {error && <Notice error message="Could not read this deck." />}

    {total === 0 && <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.title, { color: colors.text }]}>No questions in this deck yet</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>Add questions in Configure quiz to practice.</Text>
      <Button quiet label="Configure quiz" onPress={() => router.replace('/quiz-config')} />
    </View>}

    {question && <>
      <Text style={[styles.question, { color: colors.text }]}>{question.question}</Text>
      {revealed
        ? <View style={[styles.answerCard, { borderColor: colors.gold, backgroundColor: colors.primaryContainer }]}>
          <Tag label="Answer" />
          <Text style={[styles.answer, { color: colors.text }]}>{question.answer}</Text>
        </View>
        : <Text style={[styles.body, { color: colors.textVariant }]}>Recall the answer, then reveal it to self-grade.</Text>}
    </>}

    <View style={styles.footer}>
      {revealed
        ? <>
          <View style={styles.footerCell}><Button quiet label="I missed it" onPress={() => grade(false)} /></View>
          <View style={styles.footerCell}><Button label="I was right" onPress={() => grade(true)} /></View>
        </>
        : <View style={styles.footerCell}><Button label="Reveal answer" disabled={!question} onPress={() => setRevealed(true)} /></View>}
    </View>

    {question && <Pressable accessibilityRole="button" onPress={() => (router.canGoBack() ? router.back() : router.replace('/study'))} style={styles.quit}>
      <Text style={[styles.body, { color: colors.textVariant }]}>Stop quiz</Text>
    </Pressable>}
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  metaRow: { gap: 2 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  question: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 30 },
  answerCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  answer: { fontFamily: 'Manrope_400Regular', fontSize: 16, lineHeight: 24 },
  footer: { flexDirection: 'row', gap: 12, marginTop: 'auto' },
  footerCell: { flex: 1 },
  quit: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
