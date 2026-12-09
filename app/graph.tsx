import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { EmptyState, Notice, Page } from '@/components/atelier';
import { Icon, PreviewRow, SectionRow } from '@/components/shell';
import { workspace, type CollectionRow, type DocumentStatus } from '@/database/workspace';
import { buildKnowledgeMap, ringLayout, type KnowledgeMap } from '@/features/library/knowledge-map';
import { useTheme } from '@/theme';

export default function KnowledgeGraph() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const window = useWindowDimensions();
  const [map, setMap] = useState<KnowledgeMap | null>(null);
  const [error, setError] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [collections, memberships, documents] = await Promise.all([
        workspace.collections.list(),
        workspace.collections.membershipsAll(),
        workspace.documents.listWithStatus(''),
      ]);
      setMap(buildKnowledgeMap(
        collections.map((collection: CollectionRow) => ({ id: collection.id, name: collection.name, localOnly: collection.localOnly })),
        memberships,
        documents.map((document: DocumentStatus) => ({ id: document.id, name: document.name, localOnly: document.localOnly })),
      ));
      setError(false);
    } catch {
      setError(true);
    }
  }, []);

  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));

  const width = Math.min(window.width - 64, 520);
  const height = width * 0.92;
  const center = { x: width / 2, y: height / 2 };
  const radius = Math.min(width, height) / 2 - 26;
  const collectionPoints = map ? ringLayout(map.collections.length, radius, center) : [];
  const documentPoints = map ? ringLayout(map.documents.length, radius * 0.48, center, -Math.PI / 2 + 0.5) : [];
  const documentIndex = new Map((map?.documents ?? []).map((document, index) => [document.id, index] as const));

  return <Page contentStyle={styles.page}>
    <View style={[styles.header, { borderBottomColor: colors.outline }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" hitSlop={8} onPress={() => (router.canGoBack() ? router.back() : router.replace('/library'))} style={styles.headerIcon}>
        <Icon name="arrow-left" size={22} color={colors.textVariant} />
      </Pressable>
      <View style={styles.headerMain}>
        <Text accessibilityRole="header" style={[styles.title, { color: dark ? colors.text : colors.brandDepth }]}>Knowledge graph</Text>
        <Text style={[styles.mono, { color: colors.textVariant }]}>{map ? `${map.stats.documents} documents · ${map.stats.links} links` : 'Building map…'}</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Manage collections" onPress={() => router.push('/library')} style={styles.headerIcon}>
        <Icon name="tune-variant" size={20} color={colors.textVariant} />
      </Pressable>
    </View>

    {error && <Notice error message="Could not build the knowledge map." />}

    {map && map.stats.documents === 0 && <EmptyState title="Nothing to map yet" body="Import documents and group them into collections to see the connections here." actionLabel="Open Library" onAction={() => router.push('/library')} />}

    {map && map.stats.documents > 0 && <>
      <View style={[styles.canvas, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
        <View style={styles.canvasTop}>
          <Text style={[styles.mono, { color: colors.textVariant }]}>CONSTELLATION</Text>
          <Text style={[styles.mono, { color: colors.textVariant }]}>{map.collections.length} {map.collections.length === 1 ? 'collection' : 'collections'}</Text>
        </View>
        {map.collections.length === 0
          ? <Text style={[styles.body, { color: colors.textVariant }]}>Your documents are all ungrouped. Create a collection to draw connections.</Text>
          : <Svg width={width} height={height} accessible={false}>
            {map.collections.map((collection, collectionIndex) => {
              const from = collectionPoints[collectionIndex];
              if (!from) return null;
              return collection.documentIds.map((documentId) => {
                const index = documentIndex.get(documentId);
                const to = index === undefined ? undefined : documentPoints[index];
                if (!to) return null;
                return <Line key={`${collectionIndex}-${documentId}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={colors.outline} strokeWidth={1} />;
              });
            })}
            {map.documents.map((document, index) => {
              const point = documentPoints[index];
              if (!point) return null;
              return <Circle key={`doc-${document.id}`} cx={point.x} cy={point.y} r={document.collectionIds.length > 1 ? 5 : 3.5}
                fill={document.localOnly ? colors.homeNetwork : document.collectionIds.length > 1 ? colors.gold : colors.textMuted} />;
            })}
            {map.collections.map((collection, index) => {
              const point = collectionPoints[index];
              if (!point) return null;
              return <Circle key={`col-${collection.id}`} cx={point.x} cy={point.y} r={9} fill={colors.container} stroke={colors.gold} strokeWidth={1.5} />;
            })}
            {map.collections.map((collection, index) => {
              const point = collectionPoints[index];
              if (!point) return null;
              const anchor = point.x < center.x ? 'end' : 'start';
              return <SvgText key={`label-${collection.id}`} x={point.x + (anchor === 'end' ? -12 : 12)} y={point.y + 3}
                fill={colors.textVariant} fontSize={9} fontFamily="JetBrainsMono_500Medium" textAnchor={anchor}>{collection.name.slice(0, 16)}</SvgText>;
            })}
          </Svg>}
        <Text style={[styles.caption, { color: colors.textMuted }]}>Gold dots are shared across collections; rose dots are private.</Text>
      </View>

      <View style={styles.tiles}>
        <Tile label="Documents" value={String(map.stats.documents)} />
        <Tile label="Collections" value={String(map.stats.collections)} />
        <Tile label="Links" value={String(map.stats.links)} />
        <Tile label="Private" value={String(map.stats.private)} />
      </View>

      {map.shared.length > 0 && <View style={styles.section}>
        <SectionRow title="Shared documents" />
        {map.shared.map((document) => <PreviewRow key={document.id} icon="file-document-outline" title={document.name}
          trailing={`${document.collectionIds.length} collections`} />)}
      </View>}

      {map.ungrouped.length > 0 && <View style={styles.section}>
        <SectionRow title="Ungrouped" />
        {map.ungrouped.slice(0, 12).map((document) => <PreviewRow key={document.id} icon="file-document-outline" title={document.name} />)}
        {map.ungrouped.length > 12 && <Text style={[styles.mono, { color: colors.textMuted }]}>and {map.ungrouped.length - 12} more…</Text>}
      </View>}

      {map.collections.length > 0 && <View style={styles.section}>
        <SectionRow title="Collections" actionLabel="Manage" onAction={() => router.push('/library')} />
        {map.collections.map((collection) => <PreviewRow key={collection.id} icon="folder-outline" title={collection.name}
          trailing={`${collection.documentIds.length} docs`} onPress={() => router.push({ pathname: '/collection/[id]', params: { id: String(collection.id) } })} />)}
      </View>}
    </>}
  </Page>;
}

function Tile({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return <View style={[styles.tile, { backgroundColor: colors.container }]}>
    <Text style={[styles.mono, { color: colors.text }]}>{value}</Text>
    <Text style={[styles.caption, { color: colors.textVariant }]}>{label}</Text>
  </View>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  headerIcon: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  headerMain: { flex: 1, minWidth: 0, gap: 2 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16 },
  canvas: { borderWidth: 1, borderRadius: 20, padding: 12, gap: 8, alignItems: 'center' },
  canvasTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, alignSelf: 'stretch' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  tile: { flexGrow: 1, flexBasis: '45%', borderRadius: 12, padding: 12, gap: 2 },
  section: { gap: 8 },
});
