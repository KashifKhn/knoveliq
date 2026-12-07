import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Chip, Copy, Dialog, Field, Notice, Page, ScreenHeader, Segmented } from '@/components/atelier';
import { workspace, type FlashcardRow, type NoteRow, type PromptRow, type QuizItemRow } from '@/database/workspace';

type Tab = 'notes' | 'prompts' | 'cards' | 'quiz';
type Editor = { kind: 'note' | 'prompt'; id?: number };

const TABS: { value: Tab; label: string }[] = [
  { value: 'notes', label: 'Notes' },
  { value: 'prompts', label: 'Prompts' },
  { value: 'cards', label: 'Cards' },
  { value: 'quiz', label: 'Quiz' },
];

export default function Study() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('notes');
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

  const deckItems = tab === 'cards' ? cards : quiz;

  return <Page>
    <ScreenHeader title="Study" subtitle="Saved prompts, notes, flashcards and quiz items stay local on this device." onBack={() => router.canGoBack() ? router.back() : router.replace('/')} />
    <Segmented options={TABS.map(({ value, label }) => ({ value, label }))} value={tab} onChange={(value) => {
      setTab(value as Tab);
      setReviewing(false);
      setRevealed(false);
    }} />
    {error && <Notice error message="Could not read your study items." />}

    {tab === 'notes' && <>
      <Button label="New note" onPress={() => openEditor('note')} />
      {notes.length === 0 && <Card><Copy muted>No notes yet. Write one while reading or after a chat.</Copy></Card>}
      {notes.map((note) => <Card key={note.id}>
        <Copy variant="title">{note.title}</Copy>
        <Copy muted numberOfLines={4}>{note.body}</Copy>
        <View style={styles.row}>
          <Button quiet label="Edit" onPress={() => openEditor('note', note)} />
          <Button quiet danger label="Delete" onPress={() => { void workspace.notes.remove(note.id).then(refresh); }} />
        </View>
      </Card>)}
    </>}

    {tab === 'prompts' && <>
      <Button label="New prompt" onPress={() => openEditor('prompt')} />
      {prompts.length === 0 && <Card><Copy muted>No saved prompts yet. Reuse a question you ask often.</Copy></Card>}
      {prompts.map((prompt) => <Card key={prompt.id}>
        <Copy variant="title">{prompt.title}</Copy>
        <Copy muted numberOfLines={4}>{prompt.body}</Copy>
        <View style={styles.row}>
          <Button quiet label="Use in chat" onPress={() => void usePrompt(prompt)} />
          <Button quiet label="Edit" onPress={() => openEditor('prompt', prompt)} />
          <Button quiet danger label="Delete" onPress={() => { void workspace.prompts.remove(prompt.id).then(refresh); }} />
        </View>
      </Card>)}
    </>}

    {tab === 'cards' && <>
      <View style={styles.row}>
        <Button label="New card" onPress={() => setCardOpen(true)} />
        <Button quiet label={reviewing ? 'Stop review' : 'Review cards'} disabled={cards.length === 0} onPress={() => reviewing ? setReviewing(false) : startReview()} />
      </View>
      {reviewing && reviewDone && <Card>
        <Copy variant="title">Review complete</Copy>
        <Copy muted>Reviewed {cards.length} cards · {score.got} got it · {score.missed} to revisit.</Copy>
        <View style={styles.row}>
          <Button label="Review again" onPress={startReview} />
          <Button quiet label="Stop" onPress={() => setReviewing(false)} />
        </View>
      </Card>}
      {reviewing && !reviewDone && cards[reviewIndex] && <Card>
        <Chip label={cards[reviewIndex]!.deck} muted />
        <Copy variant="title">{cards[reviewIndex]!.front}</Copy>
        {revealed && <Copy muted>{cards[reviewIndex]!.back}</Copy>}
        <Copy variant="mono" muted>{reviewIndex + 1} / {cards.length} · {score.got} got it · {score.missed} missed</Copy>
        {revealed
          ? <View style={styles.row}>
            <Button label="Got it" onPress={() => grade(true, cards.length)} />
            <Button quiet label="Missed" onPress={() => grade(false, cards.length)} />
          </View>
          : <Button label="Show answer" onPress={() => setRevealed(true)} />}
      </Card>}
      {cards.length === 0 && <Card><Copy muted>No flashcards yet. Add a front and back to start reviewing.</Copy></Card>}
      {cards.map((card) => <Card key={card.id}>
        <Chip label={card.deck} muted />
        <Copy variant="title">{card.front}</Copy>
        <Copy muted>{card.back}</Copy>
        <Button quiet danger label="Delete" onPress={() => { void workspace.flashcards.remove(card.id).then(refresh); }} />
      </Card>)}
    </>}

    {tab === 'quiz' && <>
      <View style={styles.row}>
        <Button label="New question" onPress={() => setQuizOpen(true)} />
        <Button quiet label={reviewing ? 'Stop review' : 'Practice'} disabled={quiz.length === 0} onPress={() => reviewing ? setReviewing(false) : startReview()} />
      </View>
      {reviewing && reviewDone && <Card>
        <Copy variant="title">Practice complete</Copy>
        <Copy muted>Answered {quiz.length} questions · {score.got} correct · {score.missed} to revisit.</Copy>
        <View style={styles.row}>
          <Button label="Practice again" onPress={startReview} />
          <Button quiet label="Stop" onPress={() => setReviewing(false)} />
        </View>
      </Card>}
      {reviewing && !reviewDone && quiz[reviewIndex] && <Card>
        <Chip label={quiz[reviewIndex]!.deck} muted />
        <Copy variant="title">{quiz[reviewIndex]!.question}</Copy>
        {revealed && <Copy muted>{quiz[reviewIndex]!.answer}</Copy>}
        <Copy variant="mono" muted>{reviewIndex + 1} / {quiz.length} · {score.got} correct · {score.missed} missed</Copy>
        {revealed
          ? <View style={styles.row}>
            <Button label="I was right" onPress={() => grade(true, quiz.length)} />
            <Button quiet label="I missed it" onPress={() => grade(false, quiz.length)} />
          </View>
          : <Button label="Show answer" onPress={() => setRevealed(true)} />}
      </Card>}
      {quiz.length === 0 && <Card><Copy muted>No quiz questions yet. Add a question and its answer.</Copy></Card>}
      {deckItems.length > 0 && !reviewing && <Copy variant="mono" muted>{deckItems.length} items saved.</Copy>}
      {quiz.map((item) => <Card key={item.id}>
        <Chip label={item.deck} muted />
        <Copy variant="title">{item.question}</Copy>
        <Copy muted>{item.answer}</Copy>
        <Button quiet danger label="Delete" onPress={() => { void workspace.quizItems.remove(item.id).then(refresh); }} />
      </Card>)}
    </>}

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

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
