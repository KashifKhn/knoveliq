import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Dialog, Field, Notice, Page, Progress } from '@/components/atelier';
import { DetailHeader, Icon, IconButton, Tag } from '@/components/shell';
import { workspace, type FlashcardRow } from '@/database/workspace';
import { useTheme } from '@/theme';

export default function StudyFlashcards() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const [cards, setCards] = useState<FlashcardRow[]>([]);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(false);
  const [score, setScore] = useState({ got: 0, missed: 0 });
  const [error, setError] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FlashcardRow | null>(null);
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [deck, setDeck] = useState('General');

  const refresh = useCallback(() => {
    void workspace.flashcards.list().then((rows) => {
      setCards(rows);
      setDeck(rows[0]?.deck ?? 'General');
      setError(false);
    }).catch(() => setError(true));
  }, []);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  function start() {
    setIndex(0);
    setRevealed(false);
    setDone(false);
    setScore({ got: 0, missed: 0 });
  }

  function grade(correct: boolean) {
    setScore((current) => ({ got: current.got + (correct ? 1 : 0), missed: current.missed + (correct ? 0 : 1) }));
    if (index + 1 >= cards.length) setDone(true);
    else { setIndex(index + 1); setRevealed(false); }
  }

  async function addCard() {
    if (!front.trim() || !back.trim()) return;
    await workspace.flashcards.create(deck.trim() || 'General', front.trim(), back.trim()).catch(() => setError(true));
    setAddOpen(false);
    setFront('');
    setBack('');
    refresh();
  }

  const card = cards[index];
  const total = cards.length;

  return <Page contentStyle={styles.page}>
    <DetailHeader title={deck} onBack={() => router.canGoBack() ? router.back() : router.replace('/study')}
      right={<IconButton name="plus" label="New card" onPress={() => setAddOpen(true)} />} />

    <View style={styles.progressRow}>
      <Text style={[styles.mono, { color: colors.accent }]}>{done ? 'Complete' : `${Math.min(index + 1, total)} of ${total}`}</Text>
      <Text style={[styles.mono, { color: colors.textVariant }]}>{score.got} got it · {score.missed} missed</Text>
    </View>
    <Progress value={done ? total : index} total={Math.max(1, total)} />

    {error && <Notice error message="Could not read your flashcards." />}

    {total === 0 && <View style={[styles.empty, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.title, { color: colors.text }]}>No flashcards yet</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>Add a front and back to start reviewing.</Text>
      <Button quiet label="New card" onPress={() => setAddOpen(true)} />
    </View>}

    {total > 0 && done && <View style={[styles.card, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.title, { color: colors.text }]}>Review complete</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>Reviewed {total} {total === 1 ? 'card' : 'cards'} · {score.got} got it · {score.missed} to revisit.</Text>
      <Button label="Review again" onPress={start} />
      <Button quiet label="Done" onPress={() => (router.canGoBack() ? router.back() : router.replace('/study'))} />
    </View>}

    {total > 0 && !done && card && <Pressable accessibilityRole="button" accessibilityLabel="Flip flashcard to reveal answer" onPress={() => setRevealed(true)}
      style={[styles.cardBig, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
      <Tag label={card.deck} />
      <Text style={[styles.front, { color: dark ? colors.text : colors.brandDepth }]}>{card.front}</Text>
      {revealed
        ? <Text style={[styles.back, { color: colors.textVariant }]}>{card.back}</Text>
        : <View style={styles.revealHint}>
          <Icon name="gesture-tap" size={18} color={colors.accent} />
          <Text style={[styles.revealLabel, { color: colors.textVariant }]}>Tap to reveal answer</Text>
        </View>}
    </Pressable>}

    {total > 0 && !done && <View style={styles.footer}>
      {revealed ? <>
        <View style={styles.footerCell}><Button quiet label="Missed" onPress={() => grade(false)} /></View>
        <View style={styles.footerCell}><Button label="Got it" onPress={() => grade(true)} /></View>
      </> : <View style={styles.footerCell}><Button label="Reveal answer" onPress={() => setRevealed(true)} /></View>}
    </View>}

    {total > 0 && <Button quiet label="Manage cards" onPress={() => setManageOpen(true)} />}

    <Dialog visible={addOpen} title="New flashcard" onClose={() => setAddOpen(false)}>
      <Field label="Deck" value={deck} onChangeText={setDeck} autoCapitalize="sentences" />
      <Field label="Front" value={front} onChangeText={setFront} multiline autoCapitalize="sentences" placeholder="Question or prompt" />
      <Field label="Back" value={back} onChangeText={setBack} multiline autoCapitalize="sentences" placeholder="Answer" />
      <Button label="Save card" disabled={!front.trim() || !back.trim()} onPress={() => void addCard()} />
      <Button quiet label="Cancel" onPress={() => setAddOpen(false)} />
    </Dialog>

    <Dialog visible={manageOpen} title="Manage cards" onClose={() => setManageOpen(false)}>
      <ScrollView style={styles.manageList}>
        {cards.map((item) => <View key={item.id} style={[styles.manageRow, { borderBottomColor: colors.outline }]}>
          <View style={styles.manageText}>
            <Text style={[styles.manageTitle, { color: colors.text }]} numberOfLines={1}>{item.front}</Text>
            <Text style={[styles.mono, { color: colors.textVariant }]} numberOfLines={1}>{item.deck}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`Delete ${item.front}`} hitSlop={8}
            onPress={() => setDeleteTarget(item)}>
            <Icon name="delete-outline" size={18} color={colors.textVariant} />
          </Pressable>
        </View>)}
      </ScrollView>
      <Button quiet label="Close" onPress={() => setManageOpen(false)} />
    </Dialog>

    <ConfirmDialog visible={deleteTarget !== null}
      title="Delete card?"
      message="This card will be removed from this device."
      onCancel={() => setDeleteTarget(null)}
      onConfirm={() => {
        if (deleteTarget) void workspace.flashcards.remove(deleteTarget.id).then(refresh);
        setDeleteTarget(null);
      }} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  progressRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  empty: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8, alignItems: 'flex-start' },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardBig: { borderWidth: 1, borderRadius: 20, padding: 24, minHeight: 320, alignItems: 'center', justifyContent: 'space-between', gap: 20 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28 },
  front: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 30, textAlign: 'center', flex: 1, textAlignVertical: 'center' },
  back: { fontFamily: 'Manrope_400Regular', fontSize: 16, lineHeight: 24, textAlign: 'center' },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  revealHint: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  revealLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  footer: { flexDirection: 'row', gap: 12 },
  footerCell: { flex: 1 },
  manageList: { maxHeight: 320 },
  manageRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  manageText: { flex: 1, minWidth: 0, gap: 2 },
  manageTitle: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
});
