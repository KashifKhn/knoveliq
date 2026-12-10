import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, EmptyState, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, PreviewRow, Tag } from '@/components/shell';
import { workspace } from '@/database/workspace';
import { splitDocument } from '@/features/library/document-parts';
import { formatCount } from '@/format';
import { useTheme } from '@/theme';

type Depth = 'brief' | 'standard' | 'detailed';

const DEPTHS: readonly { value: Depth; label: string; prompt: string }[] = [
  { value: 'brief', label: 'Brief', prompt: 'Summarize this document in five concise bullets, citing the passages you use.' },
  { value: 'standard', label: 'Standard', prompt: 'Write a short editorial summary with five key takeaways. Cite the page or passage for each claim.' },
  { value: 'detailed', label: 'Detailed', prompt: 'Produce a detailed section-by-section summary with key takeaways and citations for every major claim.' },
];

export default function DocumentSummary() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Number(params.id);
  const valid = Number.isSafeInteger(id) && id >= 1;
  const [document, setDocument] = useState<{ name: string; body: string } | null>(null);
  const [documents, setDocuments] = useState<{ id: number; name: string }[] | null>(null);
  const [depth, setDepth] = useState<Depth>('standard');
  const [error, setError] = useState(false);
  const [listError, setListError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!valid) return;
    void workspace.documents.open(id).then((row) => {
      if (!row) { setError(true); return; }
      setDocument({ name: row.name, body: row.body });
    }).catch(() => setError(true));
  }, [id, valid]);

  useEffect(() => {
    if (valid) return;
    let active = true;
    void workspace.documents.list('').then((rows) => {
      if (active) setDocuments(rows.map((row) => ({ id: row.id, name: row.name })));
    }).catch(() => {
      if (active) setListError(true);
    });
    return () => { active = false; };
  }, [valid]);

  const passages = document ? splitDocument(document.body).length : 0;

  async function generate() {
    if (!document || busy) return;
    setBusy(true);
    setError(false);
    try {
      const prompt = DEPTHS.find((item) => item.value === depth)?.prompt
        ?? 'Write a short editorial summary with five key takeaways. Cite the page or passage for each claim.';
      const chatId = await workspace.chats.create({ title: `Summary · ${document.name}`.slice(0, 56), mode: 'documents' });
      await workspace.chats.setScope(chatId, [id], []);
      router.push(`/chat/${chatId}?mode=documents&draft=${encodeURIComponent(prompt)}`);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  if (!valid) return <Page contentStyle={styles.page}>
    <DetailHeader title="Document summary" onBack={() => router.canGoBack() ? router.back() : router.replace('/library')}
      right={<Tag label="Citations" />} />
    <Text style={[styles.body, { color: colors.textVariant }]}>
      Choose a document to summarize. Every summary stays grounded in that document&apos;s passages.
    </Text>
    <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Your documents</Text>
    {listError && <Notice error message="Could not read your library." />}
    {documents === null && !listError && <Notice message="Loading your documents…" />}
    {documents?.length === 0 && <EmptyState title="No documents yet" body="Import a PDF, TXT or Markdown file to create a grounded summary."
      actionLabel="Open Library" onAction={() => router.push('/library')} />}
    {documents?.map((row) => <PreviewRow key={row.id} icon="file-document-outline" title={row.name}
      subtitle="Grounded summary" onPress={() => router.replace({ pathname: '/docsummary', params: { id: String(row.id) } })} />)}
  </Page>;

  return <Page contentStyle={styles.page}
    overlay={document ? <View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
      <Button label={busy ? 'Opening summary…' : 'Generate summary'} disabled={busy} onPress={() => void generate()} />
    </View> : undefined}>
    <DetailHeader title="Document summary" onBack={() => router.canGoBack() ? router.back() : router.replace('/library')}
      right={<Tag label="Citations" />} />

    {error && <Notice error message="Could not open this document." />}

    {document && <>
      <Text style={[styles.mono, { color: colors.sealed }]}>Grounded in {formatCount(passages, 'passage')} · On-device index</Text>

      <View style={[styles.source, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Icon name="file-document-outline" size={22} color={colors.accent} />
        <View style={styles.sourceText}>
          <Text style={[styles.sourceName, { color: colors.text }]} numberOfLines={2}>{document.name}</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]}>{formatCount(passages, 'passage')} indexed locally</Text>
        </View>
      </View>

      <View style={styles.section}>
        <Text accessibilityRole="header" style={[styles.sectionHeading, { color: colors.text }]}>Depth</Text>
        <View style={styles.depths}>
          {DEPTHS.map((item) => {
            const selected = depth === item.value;
            return <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setDepth(item.value)}
              style={[styles.depth, { borderColor: selected ? colors.gold : colors.outline, backgroundColor: selected ? colors.primaryContainer : colors.containerLow }]}>
              <Text style={[styles.depthLabel, { color: selected ? colors.sealed : colors.textVariant }]}>{item.label}</Text>
            </Pressable>;
          })}
        </View>
        <Text style={[styles.body, { color: colors.textVariant }]}>
          The summary is drafted in a document-scoped chat so every point keeps a link back to the passages it came from.
        </Text>
      </View>

      <View style={[styles.note, { borderColor: colors.outline, backgroundColor: colors.container }]}>
        <Text style={[styles.body, { color: colors.textVariant }]}>
          Generation uses your current model and mode. In Sealed mode it stays on-device; with no model installed, the chat can still search this document by keyword.
        </Text>
      </View>
    </>}
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 120, gap: 16 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  source: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  sourceText: { flex: 1, minWidth: 0, gap: 2 },
  sourceName: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  section: { gap: 8 },
  sectionHeading: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  depths: { flexDirection: 'row', gap: 8 },
  depth: { flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  depthLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  note: { borderWidth: 1, borderRadius: 20, padding: 16 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12 },
});
