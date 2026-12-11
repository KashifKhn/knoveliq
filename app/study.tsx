import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, PreviewRow, Tag, type IconName } from '@/components/shell';
import { workspace, type FlashcardRow, type NoteRow, type PromptRow, type QuizItemRow } from '@/database/workspace';
import { useTheme } from '@/theme';
import { useTapGuard } from '@/components/use-tap-guard';

const MODES: readonly { route: string; label: string; icon: IconName }[] = [
  { route: '/study-flashcards', label: 'Flashcards', icon: 'cards-outline' },
  { route: '/prompt-library', label: 'Prompt library', icon: 'text-box-outline' },
  { route: '/quiz-config', label: 'Practice quiz', icon: 'help-circle-outline' },
  { route: '/savednotes', label: 'Saved notes', icon: 'note-edit-outline' },
];

export default function Study() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const guard = useTapGuard();
  const [cards, setCards] = useState<FlashcardRow[]>([]);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [prompts, setPrompts] = useState<PromptRow[]>([]);
  const [quiz, setQuiz] = useState<QuizItemRow[]>([]);
  const [error, setError] = useState(false);

  const refresh = useCallback(() => {
    void Promise.all([
      workspace.flashcards.list().catch(() => []),
      workspace.notes.list().catch(() => []),
      workspace.prompts.list().catch(() => []),
      workspace.quizItems.list().catch(() => []),
    ]).then(([loadedCards, loadedNotes, loadedPrompts, loadedQuiz]) => {
      setCards(loadedCards);
      setNotes(loadedNotes);
      setPrompts(loadedPrompts);
      setQuiz(loadedQuiz);
      setError(false);
    }).catch(() => setError(true));
  }, []);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  const deck = cards[0]?.deck ?? 'General';
  const counts: Record<string, string> = {
    '/study-flashcards': `${cards.length} ${cards.length === 1 ? 'card' : 'cards'}`,
    '/prompt-library': `${prompts.length} saved`,
    '/quiz-config': `${quiz.length} ${quiz.length === 1 ? 'question' : 'questions'}`,
    '/savednotes': `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`,
  };

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Study Atelier" onBack={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      right={<Tag label="On-device" />} />

    {error && <Notice error message="Could not read your study items." />}

    <View style={[styles.focusCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.focusTop}>
        <Text style={[styles.mono, { color: colors.accent }]}>Active deck · {cards.length} {cards.length === 1 ? 'card' : 'cards'}</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{deck}</Text>
      </View>
      <Text style={[styles.focusTitle, { color: dark ? colors.text : colors.brandDepth }]}>{deck}</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>
        {cards.length > 0 ? 'Resume reviewing your flashcards, then self-grade each one.' : 'Add your first flashcard to start reviewing.'}
      </Text>
      <Button label={cards.length > 0 ? 'Resume flashcards' : 'Add a flashcard'} onPress={() => guard(() => router.push('/study-flashcards'))} />
    </View>

    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Study modes</Text>
      <View style={styles.modeGrid}>
        {MODES.map((mode) => <Pressable key={mode.route} accessibilityRole="button" onPress={() => guard(() => router.push(mode.route))}
          style={({ pressed }) => [styles.modeCard, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
          <Icon name={mode.icon} size={22} color={colors.accent} />
          <View style={styles.modeText}>
            <Text style={[styles.modeTitle, { color: colors.text }]}>{mode.label}</Text>
            <Text style={[styles.mono, { color: colors.textVariant }]}>{counts[mode.route]}</Text>
          </View>
        </Pressable>)}
      </View>
    </View>

    {(notes.length > 0 || prompts.length > 0) && <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Recent material</Text>
      {notes.slice(0, 2).map((note) => <PreviewRow key={`note-${note.id}`} icon="note-edit-outline" title={note.title}
        subtitle={note.body} onPress={() => router.push('/savednotes')} />)}
      {prompts.slice(0, 2).map((prompt) => <PreviewRow key={`prompt-${prompt.id}`} icon="text-box-outline" title={prompt.title}
        subtitle={prompt.body} onPress={() => router.push('/prompt-library')} />)}
    </View>}

    <Button quiet label="Settings" onPress={() => router.dismissTo('/settings')} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 20 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  focusCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  focusTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  focusTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  section: { gap: 12 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  modeCard: { flexGrow: 1, flexBasis: '45%', minHeight: 124, borderWidth: 1, borderRadius: 20, padding: 16, justifyContent: 'space-between', gap: 12 },
  modeText: { gap: 2 },
  modeTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
});
