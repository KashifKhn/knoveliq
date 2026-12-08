import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Chip, Copy, Dialog, Field, Notice, Page, Progress } from '@/components/atelier';
import { Icon, PreviewRow, SectionRow, Tag, type IconName } from '@/components/shell';
import { workspace, type FlashcardRow, type NoteRow, type PromptRow, type QuizItemRow } from '@/database/workspace';
import { useTheme } from '@/theme';

type Tab = 'notes' | 'prompts' | 'cards' | 'quiz';
type Editor = { kind: 'note' | 'prompt'; id?: number };

const MODES: readonly { value: Tab; label: string; icon: IconName }[] = [
  { value: 'cards', label: 'Flashcards', icon: 'cards-outline' },
  { value: 'prompts', label: 'Prompts', icon: 'text-box-outline' },
  { value: 'quiz', label: 'Practice quiz', icon: 'help-circle-outline' },
  { value: 'notes', label: 'Saved notes', icon: 'note-edit-outline' },
];

export default function Study() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const [tab, setTab] = useState<Tab>('cards');
  const [prompts, setPrompts] = useState<PromptRow[]>([]);
  const [notes, setNotes] = useState<NoteRow[]>([]);
  const [cards, setCards] = useState<FlashcardRow[]>([]);
  const [quiz, setQuiz] = useState<QuizItemRow[]>([]);
  const [error, setError] = useState(false);

  const [editor, setEditor] = useState<Editor | null>(null);
  const [titleDraft, setTitleDraft] = useState('');
  const [bodyDraft, setBodyDraft] = useState('');
  const [cardOpen, setCardOpen] = useState(false);
  const [deck, setDeck] = useState('General');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [quizOpen, setQuizOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');

  const [reviewing, setReviewing] = useState(false);
  const [reviewIndex, setReviewIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [reviewDone, setReviewDone] = useState(false);
  const [score, setScore] = useState({ got: 0, missed: 0 });

  const refresh = useCallback(async () => {
    try {
      const [loadedPrompts, loadedNotes, loadedCards, loadedQuiz] = await Promise.all([
        workspace.prompts.list(),
        workspace.notes.list(),
        workspace.flashcards.list(),
        workspace.quizItems.list(),
      ]);
      setPrompts(loadedPrompts);
      setNotes(loadedNotes);
      setCards(loadedCards);
      setQuiz(loadedQuiz);
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  function openEditor(kind: Editor['kind'], existing?: { id: number; title: string; body: string }) {
    setTitleDraft(existing?.title ?? '');
    setBodyDraft(existing?.body ?? '');
    setEditor({ kind, id: existing?.id });
  }

  async function saveEditor() {
    const title = titleDraft.trim();
    const body = bodyDraft.trim();
    if (!editor || !title || !body) return;
    if (editor.kind === 'note') {
      if (editor.id) await workspace.notes.update(editor.id, title, body).catch(() => undefined);
      else await workspace.notes.create(title, body).catch(() => undefined);
    } else if (editor.id) {
      await workspace.prompts.update(editor.id, title, body).catch(() => undefined);
    } else {
      await workspace.prompts.create(title, body).catch(() => undefined);
    }
    setEditor(null);
    await refresh();
  }

  async function saveCard() {
    if (!front.trim() || !back.trim()) return;
    await workspace.flashcards.create(deck.trim() || 'General', front.trim(), back.trim()).catch(() => undefined);
    setCardOpen(false);
    setFront('');
    setBack('');
    await refresh();
  }

  async function saveQuiz() {
    if (!question.trim() || !answer.trim()) return;
    await workspace.quizItems.create(deck.trim() || 'General', question.trim(), answer.trim()).catch(() => undefined);
    setQuizOpen(false);
    setQuestion('');
    setAnswer('');
    await refresh();
  }

  function startReview() {
    setReviewIndex(0);
    setRevealed(false);
    setReviewDone(false);
    setScore({ got: 0, missed: 0 });
    setReviewing(true);
  }

  function grade(correct: boolean, total: number) {
    setScore((current) => ({ got: current.got + (correct ? 1 : 0), missed: current.missed + (correct ? 0 : 1) }));
    if (reviewIndex + 1 >= total) {
      setReviewDone(true);
    } else {
      setReviewIndex((index) => index + 1);
      setRevealed(false);
    }
  }

  async function usePrompt(prompt: PromptRow) {
    const chatId = await workspace.chats.create({ title: prompt.title.slice(0, 48), mode: 'general' }).catch(() => null);
    if (chatId) router.push(`/chat/${chatId}?mode=general&draft=${encodeURIComponent(prompt.body)}`);
  }

  function selectMode(next: Tab) {
    setTab(next);
    setReviewing(false);
    setRevealed(false);
  }

  const activeDeck = cards[0]?.deck ?? 'General';
  const reviewed = score.got + score.missed;
  const mastery = reviewed > 0 ? Math.round((score.got / reviewed) * 100) : 0;
  const reviewingCards = tab === 'cards' && reviewing;
  const reviewingQuiz = tab === 'quiz' && reviewing;
  const activeItems = tab === 'cards' ? cards : tab === 'quiz' ? quiz : [];

  return <Page contentStyle={styles.page}>
    <View style={[styles.header, { borderBottomColor: colors.outline }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} style={styles.headerIcon}>
        <Icon name="arrow-left" size={22} color={colors.textVariant} />
      </Pressable>
      <View style={styles.headerMain}>
        <Text accessibilityRole="header" style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>Study Atelier</Text>
        <Text style={[styles.mono, { color: colors.sealed }]}>Sealed · On-device</Text>
      </View>
      <View style={[styles.contextChip, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Icon name="school-outline" size={16} color={colors.accent} />
        <Text style={[styles.chipLabel, { color: colors.text }]}>Local</Text>
      </View>
    </View>

    {error && <Notice error message="Could not read your study items." />}

    <View style={[styles.focusCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.focusTop}>
        <Text style={[styles.mono, { color: colors.accent }]}>Active deck · {cards.length} {cards.length === 1 ? 'card' : 'cards'}</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{reviewed > 0 ? `${mastery}% mastery` : 'Not started'}</Text>
      </View>
      <Text style={[styles.focusTitle, { color: colors.text }]}>{activeDeck}</Text>
      <Progress value={mastery} total={100} />
      <Button label={reviewingCards ? 'Stop review' : cards.length === 0 ? 'Add a flashcard' : 'Resume flashcards'}
        onPress={() => {
          if (reviewingCards) { setReviewing(false); return; }
          if (cards.length === 0) { setCardOpen(true); return; }
          setTab('cards');
          startReview();
        }} />
    </View>

    <View style={styles.section}>
      <Text style={[styles.sectionHeading, { color: colors.text }]}>Study modes</Text>
      <View style={styles.modeGrid}>
        {MODES.map((mode) => {
          const selected = tab === mode.value;
          const meta = mode.value === 'cards' ? `${cards.length} ${cards.length === 1 ? 'card' : 'cards'}`
            : mode.value === 'prompts' ? `${prompts.length} saved`
              : mode.value === 'quiz' ? `${quiz.length} ${quiz.length === 1 ? 'question' : 'questions'}`
                : `${notes.length} ${notes.length === 1 ? 'note' : 'notes'}`;
          return <Pressable key={mode.value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => selectMode(mode.value)}
            style={({ pressed }) => [styles.modeCard, { borderColor: selected ? colors.gold : colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
            <Icon name={mode.icon} size={22} color={colors.accent} />
            <View style={styles.modeText}>
              <Text style={[styles.modeTitle, { color: colors.text }]}>{mode.label}</Text>
              <Text style={[styles.mono, { color: colors.textVariant }]}>{meta}</Text>
            </View>
          </Pressable>;
        })}
      </View>
    </View>

    {reviewingCards && reviewDone && <View style={[styles.reviewCard, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.focusTitle, { color: colors.text }]}>Review complete</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>Reviewed {cards.length} cards · {score.got} got it · {score.missed} to revisit.</Text>
      <View style={styles.row}>
        <Button label="Review again" onPress={startReview} />
        <Button quiet label="Stop" onPress={() => setReviewing(false)} />
      </View>
    </View>}
    {reviewingCards && !reviewDone && cards[reviewIndex] && <View style={[styles.reviewCard, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
      <Tag label={cards[reviewIndex]!.deck} />
      <Text style={[styles.reviewTitle, { color: colors.text }]}>{cards[reviewIndex]!.front}</Text>
      {revealed && <Text style={[styles.body, { color: colors.textVariant }]}>{cards[reviewIndex]!.back}</Text>}
      <Text style={[styles.mono, { color: colors.textVariant }]}>{reviewIndex + 1} / {cards.length} · {score.got} got it · {score.missed} missed</Text>
      {revealed
        ? <View style={styles.row}>
          <Button label="Got it" onPress={() => grade(true, cards.length)} />
          <Button quiet label="Missed" onPress={() => grade(false, cards.length)} />
        </View>
        : <Button label="Show answer" onPress={() => setRevealed(true)} />}
    </View>}

    {reviewingQuiz && reviewDone && <View style={[styles.reviewCard, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.focusTitle, { color: colors.text }]}>Practice complete</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>Answered {quiz.length} questions · {score.got} correct · {score.missed} to revisit.</Text>
      <View style={styles.row}>
        <Button label="Practice again" onPress={startReview} />
        <Button quiet label="Stop" onPress={() => setReviewing(false)} />
      </View>
    </View>}
    {reviewingQuiz && !reviewDone && quiz[reviewIndex] && <View style={[styles.reviewCard, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
      <Tag label={quiz[reviewIndex]!.deck} />
      <Text style={[styles.reviewTitle, { color: colors.text }]}>{quiz[reviewIndex]!.question}</Text>
      {revealed && <Text style={[styles.body, { color: colors.textVariant }]}>{quiz[reviewIndex]!.answer}</Text>}
      <Text style={[styles.mono, { color: colors.textVariant }]}>{reviewIndex + 1} / {quiz.length} · {score.got} correct · {score.missed} missed</Text>
      {revealed
        ? <View style={styles.row}>
          <Button label="I was right" onPress={() => grade(true, quiz.length)} />
          <Button quiet label="I missed it" onPress={() => grade(false, quiz.length)} />
        </View>
        : <Button label="Show answer" onPress={() => setRevealed(true)} />}
    </View>}

    {tab === 'cards' && !reviewingCards && <>
      <SectionRow title="Flashcards" actionLabel="New card" onAction={() => setCardOpen(true)} />
      {cards.length === 0 && <EmptyRow text="No flashcards yet. Add a front and back to start reviewing." />}
      {cards.map((card) => <PreviewRow key={card.id} icon="cards-outline" title={card.front} subtitle={card.back}
        trailingNode={<RemoveButton label={`Delete flashcard ${card.front}`} onPress={() => { void workspace.flashcards.remove(card.id).then(refresh); }} />} />)}
    </>}

    {tab === 'quiz' && !reviewingQuiz && <>
      <SectionRow title="Practice quiz" actionLabel="New question" onAction={() => setQuizOpen(true)} />
      {quiz.length === 0 && <EmptyRow text="No quiz questions yet. Add a question and its answer." />}
      {quiz.length > 0 && <Button label="Practice" onPress={startReview} />}
      {quiz.map((item) => <PreviewRow key={item.id} icon="help-circle-outline" title={item.question} subtitle={item.answer}
        trailingNode={<RemoveButton label={`Delete question ${item.question}`} onPress={() => { void workspace.quizItems.remove(item.id).then(refresh); }} />} />)}
    </>}

    {tab === 'prompts' && <>
      <SectionRow title="Saved prompts" actionLabel="New prompt" onAction={() => openEditor('prompt')} />
      {prompts.length === 0 && <EmptyRow text="No saved prompts yet. Reuse a question you ask often." />}
      {prompts.map((prompt) => <PreviewRow key={prompt.id} icon="text-box-outline" title={prompt.title}
        subtitle={prompt.body}
        onPress={() => void usePrompt(prompt)}
        trailingNode={<RemoveButton label={`Delete prompt ${prompt.title}`} onPress={() => { void workspace.prompts.remove(prompt.id).then(refresh); }} />} />)}
    </>}

    {tab === 'notes' && <>
      <SectionRow title="Saved notes" actionLabel="New note" onAction={() => openEditor('note')} />
      {notes.length === 0 && <EmptyRow text="No notes yet. Write one while reading or after a chat." />}
      {notes.map((note) => <PreviewRow key={note.id} icon="note-edit-outline" title={note.title} subtitle={note.body}
        onPress={() => openEditor('note', note)}
        trailingNode={<RemoveButton label={`Delete note ${note.title}`} onPress={() => { void workspace.notes.remove(note.id).then(refresh); }} />} />)}
    </>}

    {activeItems.length > 0 && !reviewing && tab === 'cards' && <Text style={[styles.mono, { color: colors.textMuted }]}>{activeItems.length} {activeItems.length === 1 ? 'card' : 'cards'} saved on this device.</Text>}

    <Dialog visible={editor !== null} title={editor?.kind === 'note' ? 'Note' : 'Prompt'} onClose={() => setEditor(null)}>
      <Field label="Title" value={titleDraft} onChangeText={setTitleDraft} autoCapitalize="sentences" placeholder="Title" />
      <Field label="Text" value={bodyDraft} onChangeText={setBodyDraft} multiline autoCapitalize="sentences" placeholder="Write here" />
      <Button label="Save" disabled={!titleDraft.trim() || !bodyDraft.trim()} onPress={() => void saveEditor()} />
      <Button quiet label="Cancel" onPress={() => setEditor(null)} />
    </Dialog>

    <Dialog visible={cardOpen} title="New flashcard" onClose={() => setCardOpen(false)}>
      <Field label="Deck" value={deck} onChangeText={setDeck} autoCapitalize="sentences" />
      <Field label="Front" value={front} onChangeText={setFront} multiline autoCapitalize="sentences" />
      <Field label="Back" value={back} onChangeText={setBack} multiline autoCapitalize="sentences" />
      <Button label="Save card" disabled={!front.trim() || !back.trim()} onPress={() => void saveCard()} />
      <Button quiet label="Cancel" onPress={() => setCardOpen(false)} />
    </Dialog>

    <Dialog visible={quizOpen} title="New quiz question" onClose={() => setQuizOpen(false)}>
      <Field label="Deck" value={deck} onChangeText={setDeck} autoCapitalize="sentences" />
      <Field label="Question" value={question} onChangeText={setQuestion} multiline autoCapitalize="sentences" />
      <Field label="Answer" value={answer} onChangeText={setAnswer} multiline autoCapitalize="sentences" />
      <Button label="Save question" disabled={!question.trim() || !answer.trim()} onPress={() => void saveQuiz()} />
      <Button quiet label="Cancel" onPress={() => setQuizOpen(false)} />
    </Dialog>
  </Page>;
}

function RemoveButton({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8} style={styles.removeButton}>
    <Icon name="close" size={18} color={colors.textVariant} />
  </Pressable>;
}

function EmptyRow({ text }: { text: string }) {
  const { colors } = useTheme();
  return <View style={[styles.empty, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
    <Text style={[styles.body, { color: colors.textVariant }]}>{text}</Text>
  </View>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  headerIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerMain: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  contextChip: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 },
  chipLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  focusCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  focusTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  focusTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  section: { gap: 12 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  modeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  modeCard: { flexGrow: 1, flexBasis: '45%', minHeight: 124, borderWidth: 1, borderRadius: 20, padding: 16, justifyContent: 'space-between', gap: 12 },
  modeText: { gap: 2 },
  modeTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  reviewCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  reviewTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  empty: { borderWidth: 1, borderRadius: 20, padding: 16 },
  removeButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
});
