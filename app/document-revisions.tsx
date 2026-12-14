import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Dialog, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { useDocumentRevisions } from '@/features/library/useDocumentRevisions';
import type { RevisionSummary } from '@/database/workspace';
import { useTheme } from '@/theme';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatDate(value: number): string {
  if (!value) return '—';
  const date = new Date(value);
  const now = new Date();
  const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  if (date.toDateString() === now.toDateString()) return `Today, ${time}`;
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${time}`;
}

function words(value: number): string {
  return `${Math.max(0, Math.round(value)).toLocaleString('en-US')} words`;
}

function summaryPreview(value: string): string {
  const lines = value.split('\n').map((line) => line.trim()).filter(Boolean);
  const prose = lines.find((line) => !/^#{1,6}\s/.test(line));
  return (prose ?? lines[0]?.replace(/^#{1,6}\s*/, '') ?? '').slice(0, 200);
}

export default function DocumentRevisions() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id?: string }>();
  const documentId = Number(params.id);
  const valid = Number.isSafeInteger(documentId) && documentId >= 1;
  const { history, comparison, view, error, busy, message, load, compare, viewRevision, restore, closeView } = useDocumentRevisions(valid ? documentId : 0);
  const [selected, setSelected] = useState<number | null>(null);
  const [restoreTarget, setRestoreTarget] = useState<number | null>(null);

  useEffect(() => {
    if (!history || history.revisions.length === 0 || selected !== null) return;
    const latest = history.revisions[0]?.revision;
    if (latest === undefined) return;
    setSelected(latest);
    void compare(latest);
  }, [history, selected, compare]);

  function confirmRestore(revision: number) {
    setRestoreTarget(revision);
  }

  const currentPreview = history ? summaryPreview(history.currentPreview) : '';

  if (!valid) return <Page>
    <DetailHeader title="Revision History" onBack={() => router.canGoBack() ? router.back() : router.replace('/library')} />
    <Notice error message="Document not found." />
    <Button label="Back to Library" onPress={() => router.replace('/library')} />
  </Page>;

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Revision History" subtitle={history?.name}
      onBack={() => router.canGoBack() ? router.back() : router.replace('/library')}
      right={<Icon name="file-compare" size={20} color={colors.textVariant} />} />

    {history === undefined && !error && <Notice message="Loading revisions…" />}
    {error && <>
      <Notice error message="Could not read this document's revisions." />
      <Button quiet label="Try again" onPress={() => void load()} />
    </>}
    {history === null && !error && <>
      <Notice error message="This document is no longer in your library." />
      <Button label="Back to Library" onPress={() => router.replace('/library')} />
    </>}

    {history && <>
      {message && <Notice message={message} />}

      {comparison && history.revisions.length > 0 && <View style={[styles.compareCard, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
        <View style={styles.compareTop}>
          <Icon name="file-compare" size={18} color={colors.accent} />
          <Text style={[styles.compareTitle, { color: colors.text }]}>
            Comparing v{comparison.revision} → v{comparison.currentRevision}
          </Text>
          <View style={[styles.countPill, { borderColor: colors.outline, backgroundColor: colors.primaryContainer }]}>
            <Text style={[styles.mono, { color: colors.sealed }]}>+{comparison.diff.added} / -{comparison.diff.removed}</Text>
          </View>
        </View>
        <View style={[styles.diffBox, { backgroundColor: colors.container }]}>
          {comparison.diff.lines.map((line, index) => <Text key={`${index}-${line.type}`} style={[styles.diffLine, {
            color: line.type === 'removed' ? colors.error : line.type === 'added' ? colors.sealed : colors.textVariant,
            backgroundColor: line.type === 'removed' ? `${colors.error}18` : line.type === 'added' ? colors.primaryContainer : 'transparent',
          }]}>
            {line.type === 'removed' ? '- ' : line.type === 'added' ? '+ ' : '  '}{line.text || ' '}
          </Text>)}
          {comparison.diff.added === 0 && comparison.diff.removed === 0 && <Text style={[styles.body, { color: colors.textVariant }]}>No textual changes between these revisions.</Text>}
        </View>
      </View>}

      <View style={styles.savedSection}>
        <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Saved versions</Text>

        <View style={[styles.versionCard, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
          <View style={styles.versionTop}>
            <Text style={[styles.versionTitle, { color: colors.text }]}>Version {history.currentRevision}</Text>
            <Tag label="Current" />
          </View>
          <Text style={[styles.mono, { color: colors.textVariant }]}>
            {formatDate(history.currentUpdatedAt)} · {words(history.currentWordCount)}
          </Text>
          {currentPreview.length > 0 && <Text style={[styles.preview, { color: colors.textVariant }]} numberOfLines={2}>
            {currentPreview}
          </Text>}
        </View>

        {history.revisions.length === 0 && <Notice message="Only one revision is stored. Importing a changed file with the same name creates another revision." />}

        {history.revisions.map((revision) => {
          const comparing = selected === revision.revision;
          const initial = history.revisions[history.revisions.length - 1]?.revision === revision.revision;
          return <View key={revision.revision} style={[styles.versionCard, {
            borderColor: comparing ? colors.gold : colors.outline,
            backgroundColor: colors.containerLow,
          }]}>
            <View style={styles.versionTop}>
              <Text style={[styles.versionTitle, { color: colors.text }]}>
                Version {revision.revision}{initial ? ' · Initial import' : ''}
              </Text>
              {comparing && <Tag label="Comparing" />}
            </View>
            <Text style={[styles.mono, { color: colors.textVariant }]}>
              {formatDate(revision.createdAt)} · {words(revision.wordCount)}
            </Text>
            <View style={[styles.actions, { borderTopColor: colors.outline }]}>
              <View style={styles.actionCell}>
                <Button quiet label={comparing ? 'View full' : 'Compare'}
                  onPress={() => {
                    if (comparing) { void viewRevision(revision.revision); return; }
                    setSelected(revision.revision);
                    void compare(revision.revision);
                  }} />
              </View>
              <View style={styles.actionCell}>
                <Button label={`Restore v${revision.revision}`} disabled={busy} onPress={() => confirmRestore(revision.revision)} />
              </View>
            </View>
          </View>;
        })}
      </View>
    </>}

    <Dialog visible={view !== null} title={view ? `Version ${view.revision}` : 'Version'} onClose={closeView}>
      {view && <>
        <Text style={[styles.mono, { color: colors.textVariant }]}>
          {formatDate(view.createdAt)} · {words(view.current ? history?.currentWordCount ?? 0 : history?.revisions.find((row: RevisionSummary) => row.revision === view.revision)?.wordCount ?? 0)}
        </Text>
        <ScrollView style={styles.fullScroll}>
          <Text selectable style={[styles.fullText, { color: colors.text }]}>{view.body}</Text>
        </ScrollView>
      </>}
      <Button quiet label="Close" onPress={closeView} />
    </Dialog>

    <ConfirmDialog visible={restoreTarget !== null}
      title={restoreTarget !== null ? `Restore Version ${restoreTarget}?` : 'Restore version?'}
      message="Its text becomes a new current revision. The current version stays in history."
      confirmLabel="Restore"
      destructive={false}
      onCancel={() => setRestoreTarget(null)}
      onConfirm={() => {
        if (restoreTarget !== null) void restore(restoreTarget).then(() => setSelected(null));
        setRestoreTarget(null);
      }} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  compareCard: { borderWidth: 1, borderRadius: 20, padding: 14, gap: 10 },
  compareTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  compareTitle: { flex: 1, minWidth: 0, fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  countPill: { borderWidth: 1, borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 4 },
  diffBox: { borderRadius: 14, padding: 8, gap: 2 },
  diffLine: { fontFamily: 'JetBrainsMono_400Regular', fontSize: 12, lineHeight: 19, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 3 },
  savedSection: { gap: 12 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  versionCard: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8 },
  versionTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  versionTitle: { flex: 1, minWidth: 0, fontFamily: 'Fraunces_500Medium', fontSize: 20, lineHeight: 26 },
  preview: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12, marginTop: 2 },
  actionCell: { flex: 1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  fullScroll: { maxHeight: 420 },
  fullText: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 21, paddingVertical: 4 },
});
