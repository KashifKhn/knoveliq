import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Notice, Page } from '@/components/atelier';
import { DetailHeader, Icon, Toggle } from '@/components/shell';
import { workspace, type CollectionRow } from '@/database/workspace';
import { formatCount } from '@/format';
import { useTheme } from '@/theme';

export default function LocalOnlyRules() {
  const router = useRouter();
  const { colors } = useTheme();
  const [collections, setCollections] = useState<CollectionRow[]>([]);
  const [error, setError] = useState(false);

  const refresh = useCallback(() => {
    void workspace.collections.list().then((rows) => { setCollections(rows); setError(false); }).catch(() => setError(true));
  }, []);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  const locked = collections.filter((collection) => collection.localOnly).length;

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Local-only rules" onBack={() => router.canGoBack() ? router.back() : router.replace('/privacy')} />

    <View style={[styles.notice, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <Icon name="shield-lock-outline" size={22} color={colors.sealed} />
      <Text style={[styles.body, { color: colors.textVariant }]}>
        Locked collections stay strictly on this device and cannot be attached in Open mode. Individual documents can also be marked local-only from their details screen.
      </Text>
    </View>

    <Text style={[styles.mono, { color: colors.textVariant }]}>{locked} of {collections.length} {collections.length === 1 ? 'collection' : 'collections'} strictly local</Text>
    {error && <Notice error message="Could not read your collections." />}

    {collections.length === 0 && <View style={[styles.empty, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.emptyTitle, { color: colors.text }]}>No collections yet</Text>
      <Text style={[styles.body, { color: colors.textVariant }]}>Create a collection in the Library to apply a local-only rule.</Text>
      <Button quiet label="Open Library" onPress={() => router.push('/library')} />
    </View>}

    {collections.map((collection) => <View key={collection.id}
      style={[styles.card, { borderColor: collection.localOnly ? colors.gold : colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.cardMain}>
        <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>{collection.name}</Text>
        <Text style={[styles.mono, { color: collection.localOnly ? colors.sealed : colors.textVariant }]}>
          {formatCount(collection.documents, 'file')} · {collection.localOnly ? 'Strictly local' : 'Ask before sending'}
        </Text>
      </View>
      <Toggle label={`Lock ${collection.name} local-only`} value={collection.localOnly}
        onChange={(value) => { void workspace.collections.setLocalOnly(collection.id, value).then(refresh); }} />
    </View>)}

    <Pressable accessibilityRole="button" onPress={() => router.push('/documents')}
      style={({ pressed }) => [styles.linkRow, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.75 : 1 }]}>
      <View style={styles.cardMain}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Local-only documents</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>Review each document's privacy setting</Text>
      </View>
      <Icon name="chevron-right" size={20} color={colors.textVariant} />
    </Pressable>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  notice: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20, flex: 1 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  empty: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 8, alignItems: 'flex-start' },
  emptyTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  card: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
  cardMain: { flex: 1, minWidth: 0, gap: 2 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  linkRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, borderWidth: 1, borderRadius: 20, padding: 16 },
});
