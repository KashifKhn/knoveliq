import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Dialog, Field, Notice, Page } from '@/components/atelier';
import { DetailHeader, IconButton } from '@/components/shell';
import { workspace, type QuizItemRow } from '@/database/workspace';
import { formatCount } from '@/format';
import { useTheme } from '@/theme';

const COUNTS = [5, 10, 15, 25] as const;

export default function QuizConfig() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const [items, setItems] = useState<QuizItemRow[]>([]);
  const [deck, setDeck] = useState<string>('');
  const [count, setCount] = useState<number>(10);
  const [error, setError] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');

  const refresh = useCallback(() => {
    void workspace.quizItems.list().then((rows) => {
      setItems(rows);
      setDeck((current) => current || rows[0]?.deck || '');
      setError(false);
    }).catch(() => setError(true));
  }, []);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  const decks = useMemo(() => Array.from(new Set(items.map((item) => item.deck))), [items]);
  const available = items.filter((item) => item.deck === deck).length;
  const startCount = Math.min(count, available);

  async function addQuestion() {
    if (!question.trim() || !answer.trim()) return;
    await workspace.quizItems.create(deck || 'General', question.trim(), answer.trim()).catch(() => setError(true));
    setAddOpen(false);
    setQuestion('');
    setAnswer('');
    refresh();
  }

  return <Page contentStyle={styles.page}
    overlay={deck && available > 0 ? <View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
      <Button label={`Start quiz · ${startCount} ${startCount === 1 ? 'question' : 'questions'}`}
        onPress={() => router.push(`/study-quiz?deck=${encodeURIComponent(deck)}&count=${startCount}`)} />
    </View> : undefined}>
    <DetailHeader title="Configure quiz" onBack={() => router.canGoBack() ? router.back() : router.replace('/study')}
      right={<IconButton name="plus" label="Add question" onPress={() => setAddOpen(true)} />} />

    <Text style={[styles.mono, { color: colors.sealed }]}>Sealed · On-device recall</Text>
    {error && <Notice error message="Could not read your quiz questions." />}

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.eyebrow, { color: colors.textVariant }]}>SOURCE DECK</Text>
      <Text style={[styles.cardTitle, { color: dark ? colors.text : colors.brandDepth }]}>{deck || 'No deck yet'}</Text>
      <Text style={[styles.mono, { color: colors.textVariant }]}>{formatCount(available, 'question')} available</Text>
    </View>

    <View style={styles.section}>
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Deck</Text>
      {decks.length === 0
        ? <Text style={[styles.body, { color: colors.textVariant }]}>Add a question to create your first deck.</Text>
        : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {decks.map((option) => {
            const selected = deck === option;
            return <Pressable key={option} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setDeck(option)}
              style={[styles.chip, { borderColor: selected ? colors.gold : colors.outline, backgroundColor: selected ? colors.primaryContainer : colors.containerLow }]}>
              <Text style={[styles.chipLabel, { color: selected ? colors.sealed : colors.textVariant }]}>{option}</Text>
            </Pressable>;
          })}
        </ScrollView>}
    </View>

    <View style={styles.section}>
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Questions</Text>
      <View style={styles.counts}>
        {COUNTS.map((value) => {
          const selected = count === value;
          return <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setCount(value)}
            style={[styles.countChip, { borderColor: selected ? colors.gold : colors.outline, backgroundColor: selected ? colors.primaryContainer : colors.containerLow }]}>
            <Text style={[styles.mono, { color: selected ? colors.sealed : colors.textVariant }]}>{value}</Text>
          </Pressable>;
        })}
      </View>
      <Text style={[styles.body, { color: colors.textVariant }]}>Free recall: reveal each answer and mark whether you got it.</Text>
    </View>

    {decks.length === 0 && <Button quiet label="Add a question" onPress={() => setAddOpen(true)} />}

    <Dialog visible={addOpen} title="New quiz question" onClose={() => setAddOpen(false)}>
      <Field label="Deck" value={deck} onChangeText={setDeck} autoCapitalize="sentences" placeholder="e.g. Neurobiology" />
      <Field label="Question" value={question} onChangeText={setQuestion} multiline autoCapitalize="sentences" />
      <Field label="Answer" value={answer} onChangeText={setAnswer} multiline autoCapitalize="sentences" />
      <Button label="Save question" disabled={!question.trim() || !answer.trim()} onPress={() => void addQuestion()} />
      <Button quiet label="Cancel" onPress={() => setAddOpen(false)} />
    </Dialog>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 120, gap: 16 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 4 },
  eyebrow: { fontFamily: 'Manrope_500Medium', fontSize: 11, lineHeight: 14, letterSpacing: 0.2 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  chips: { gap: 8 },
  chip: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, minHeight: 40, justifyContent: 'center' },
  chipLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  counts: { flexDirection: 'row', gap: 8 },
  countChip: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12 },
});
