import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, ConfirmDialog, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, Toggle } from '@/components/shell';
import { useLibrary } from '@/features/library/useLibrary';
import { workspace } from '@/database/workspace';
import { useTheme } from '@/theme';

function kindOf(mime: string): string {
  if (mime === 'application/pdf') return 'PDF';
  if (mime === 'text/markdown') return 'Markdown';
  return 'Text';
}

function iconOf(mime: string): 'file-pdf-box' | 'language-markdown' | 'file-document-outline' {
  if (mime === 'application/pdf') return 'file-pdf-box';
  if (mime === 'text/markdown') return 'language-markdown';
  return 'file-document-outline';
}

export default function DocumentDetails() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = Number(params.id);
  const valid = Number.isSafeInteger(id) && id >= 1;
  const library = useLibrary('');
  const [membershipIds, setMembershipIds] = useState<number[]>([]);
  const [error, setError] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const loadMemberships = useCallback(() => {
    if (!valid) return;
    void workspace.collections.membershipsAll().then((rows) => {
      setMembershipIds(rows.filter((row) => row.documentId === id).map((row) => row.collectionId));
    }).catch(() => setError(true));
  }, [id, valid]);

  useFocusEffect(useCallback(() => { loadMemberships(); return () => undefined; }, [loadMemberships]));

  const document = library.documents?.find((row) => row.id === id) ?? null;
  const collectionNames = (library.collections ?? []).filter((collection) => membershipIds.includes(collection.id)).map((collection) => collection.name);

  if (!valid) return <Page><Notice message="Document not found." /><Button label="Back to Library" onPress={() => router.replace('/library')} /></Page>;
  if (library.documents !== null && !document) return <Page><Notice message="This document is no longer in your library." /><Button label="Back to Library" onPress={() => router.replace('/library')} /></Page>;

  function confirmDelete() {
    if (document) setConfirmingDelete(true);
  }

  return <Page contentStyle={styles.page}
    overlay={document ? <View style={[styles.footer, { borderTopColor: colors.outline, backgroundColor: colors.background }]}>
      <Button label="Open document" onPress={() => router.push({ pathname: '/document/[id]', params: { id: String(document.id) } })} />
    </View> : undefined}>
    <DetailHeader title="Document Details" onBack={() => (router.canGoBack() ? router.back() : router.replace('/library'))}
      right={document ? <Pressable accessibilityRole="button" accessibilityLabel="Delete document" hitSlop={8} onPress={confirmDelete} style={styles.headerAction}>
        <Icon name="delete-outline" size={20} color={colors.error} />
      </Pressable> : undefined} />

    {!document ? <Notice message="Opening document…" /> : <>
      <View style={styles.identity}>
        <View style={[styles.identityIcon, { borderColor: colors.outline, backgroundColor: colors.primaryContainer }]}>
          <Icon name={iconOf(document.mime)} size={26} color={colors.sealed} />
        </View>
        <View style={styles.identityText}>
          <Text accessibilityRole="header" style={[styles.name, { color: dark ? colors.text : colors.brandDepth }]} numberOfLines={2}>{document.name}</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]}>
            {kindOf(document.mime)} · Revision {document.revision} · {document.localOnly ? 'Local-only' : 'Approval required'}
          </Text>
        </View>
      </View>

      {error && <Notice error message="Could not read collection membership." />}

      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.inline}>
          <View style={styles.rowMain}>
            <Icon name={document.chunks === 0 ? 'alert-circle-outline' : 'check-circle-outline'} size={20} color={document.chunks === 0 ? colors.warning : colors.sealed} />
            <View style={styles.rowText}>
              <Text style={[styles.rowLabel, { color: colors.text }]}>{document.chunks === 0 ? 'Not indexed' : 'Locally indexed'}</Text>
              <Text style={[styles.mono, { color: colors.textVariant }]}>{document.chunks} {document.chunks === 1 ? 'passage' : 'passages'} · {document.embedded} embedded</Text>
            </View>
          </View>
          <Pressable accessibilityRole="button" onPress={() => void library.reindex(document.id)} hitSlop={8}
            style={[styles.outlineButton, { borderColor: colors.outline }]}>
            <Text style={[styles.outlineLabel, { color: colors.text }]}>Re-index</Text>
          </Pressable>
        </View>
      </View>

      <Pressable accessibilityRole="button" onPress={() => router.push(`/document-revisions?id=${document.id}`)}
        style={[styles.card, styles.linkCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.rowText}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>Version history</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]}>Revision {document.revision} · Compare or restore earlier imports</Text>
        </View>
        <Icon name="chevron-right" size={20} color={colors.textVariant} />
      </Pressable>

      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.inline}>
          <View style={styles.rowText}>
            <Text style={[styles.mono, { color: colors.textVariant }]}>COLLECTIONS</Text>
            <Text style={[styles.rowLabel, { color: colors.text }]} numberOfLines={2}>{collectionNames.length > 0 ? collectionNames.join(', ') : 'Not in a collection'}</Text>
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.navigate('/library')} hitSlop={8}
            style={[styles.outlineButton, { borderColor: colors.outline }]}>
            <Text style={[styles.outlineLabel, { color: colors.accent }]}>Manage</Text>
          </Pressable>
        </View>
      </View>

      <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.inline}>
          <View style={styles.rowMain}>
            <Icon name="lock-outline" size={22} color={colors.sealed} />
            <View style={styles.rowText}>
              <Text style={[styles.rowLabel, { color: colors.text }]}>{document.localOnly ? 'Local-only file' : 'Available to approved requests'}</Text>
              <Text style={[styles.rowDescription, { color: colors.textVariant }]}>{document.localOnly ? 'Never included in approved remote requests.' : 'Included only after you approve an exact remote request.'}</Text>
            </View>
          </View>
          <Toggle label="Local-only" value={document.localOnly}
            onChange={(value) => void library.toggleLocalOnly(document.id, value)} />
        </View>
      </View>

      <Pressable accessibilityRole="button" onPress={() => router.push(`/document-bookmarks?id=${document.id}&index=0`)} hitSlop={8}
        style={[styles.card, styles.linkCard, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <Text style={[styles.rowLabel, { color: colors.text }]}>Highlights & bookmarks</Text>
        <Icon name="chevron-right" size={20} color={colors.textVariant} />
      </Pressable>
    </>}

    <ConfirmDialog visible={confirmingDelete && document !== null}
      title="Delete document?"
      message={document ? `${document.name} is removed everywhere, including collections and chat references.` : ''}
      onCancel={() => setConfirmingDelete(false)}
      onConfirm={() => {
        setConfirmingDelete(false);
        if (document) void library.remove(document.id).then(() => router.replace('/library'));
      }} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 120, gap: 16 },
  headerAction: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  identity: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  identityIcon: { width: 52, height: 52, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  identityText: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  rowMain: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 },
  rowText: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  rowDescription: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  outlineButton: { minHeight: 48, borderRadius: 16, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12 },
  outlineLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
  linkCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 20, paddingVertical: 12 },
});
