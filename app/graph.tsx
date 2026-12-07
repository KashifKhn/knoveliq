import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import { Button, Card, Copy, EmptyState, Notice, Page, ScreenHeader, Stat } from '@/components/atelier';
import { workspace, type CollectionRow, type DocumentStatus } from '@/database/workspace';
import { buildKnowledgeMap, ringLayout, type KnowledgeMap } from '@/features/library/knowledge-map';
import { useTheme } from '@/theme';

export default function KnowledgeGraph() {
  const router = useRouter();
  const { colors } = useTheme();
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

  const width = Math.min(window.width - 72, 520);
  const height = width * 0.92;
  const center = { x: width / 2, y: height / 2 };
  const radius = Math.min(width, height) / 2 - 26;
  const collectionPoints = map ? ringLayout(map.collections.length, radius, center) : [];
  const documentPoints = map ? ringLayout(map.documents.length, radius * 0.48, center, -Math.PI / 2 + 0.5) : [];
  const documentIndex = new Map((map?.documents ?? []).map((document, index) => [document.id, index] as const));

  return <Page>
    <ScreenHeader title="Knowledge map" subtitle="How your documents connect to collections — computed on this device." onBack={() => router.canGoBack() ? router.back() : router.replace('/library')} />
    {error && <Notice error message="Could not build the knowledge map." />}

    {map && map.stats.documents === 0 && <EmptyState title="Nothing to map yet" body="Import documents and group them into collections to see the connections here." actionLabel="Open Library" onAction={() => router.push('/library')} />}

    {map && map.stats.documents > 0 && <>
      <Card>
        <View style={styles.stats}>
          <Stat label="documents" value={String(map.stats.documents)} />
          <Stat label="collections" value={String(map.stats.collections)} />
          <Stat label="links" value={String(map.stats.links)} />
          <Stat label="private" value={String(map.stats.private)} />
        </View>
      </Card>

      <Card>
        <Copy variant="heading">Constellation</Copy>
        {map.collections.length === 0
          ? <Copy muted>Your documents are all ungrouped. Create a collection to draw connections.</Copy>
          : <Svg width={width} height={height} accessible={false}>
            {map.collections.map((collection, collectionIndex) => {
              const from = collectionPoints[collectionIndex];
              if (!from) return null;
              return collection.documentIds.map((documentId) => {
                const index = documentIndex.get(documentId);
                const to = index === undefined ? undefined : documentPoints[index];
                if (!to) return null;
                return <Line key={`${collectionIndex}-${documentId}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={colors.border} strokeWidth={1} />;
              });
            })}
            {map.documents.map((document, index) => {
              const point = documentPoints[index];
              if (!point) return null;
              return <Circle key={`doc-${document.id}`} cx={point.x} cy={point.y} r={document.collectionIds.length > 1 ? 5 : 3.5}
                fill={document.localOnly ? colors.homeNetwork : document.collectionIds.length > 1 ? colors.gold : colors.muted} />;
            })}
            {map.collections.map((collection, index) => {
              const point = collectionPoints[index];
              if (!point) return null;
              return <Circle key={`col-${collection.id}`} cx={point.x} cy={point.y} r={7} fill={colors.primaryContainer} stroke={colors.gold} strokeWidth={1.5} />;
            })}
            {map.collections.map((collection, index) => {
              const point = collectionPoints[index];
              if (!point) return null;
              const anchor = point.x < center.x ? 'end' : 'start';
              return <SvgText key={`label-${collection.id}`} x={point.x + (anchor === 'end' ? -10 : 10)} y={point.y + 3}
                fill={colors.muted} fontSize={9} textAnchor={anchor}>{collection.name.slice(0, 16)}</SvgText>;
            })}
          </Svg>}
        <Copy variant="monoSm" muted>Gold dots are shared across collections; rose dots are private.</Copy>
      </Card>

      {map.shared.length > 0 && <Card>
        <Copy variant="heading">Shared documents</Copy>
        <Copy muted>These files belong to more than one collection.</Copy>
        {map.shared.map((document) => <View key={document.id} style={styles.row}>
          <Copy numberOfLines={1} style={styles.flex}>{document.name}</Copy>
          <Copy variant="monoSm" muted>{document.collectionIds.length} collections</Copy>
        </View>)}
      </Card>}

      {map.ungrouped.length > 0 && <Card>
        <Copy variant="heading">Ungrouped</Copy>
        <Copy muted>These documents are not in any collection yet.</Copy>
        {map.ungrouped.slice(0, 12).map((document) => <Copy key={document.id} numberOfLines={1}>{document.name}</Copy>)}
        {map.ungrouped.length > 12 && <Copy variant="monoSm" muted>and {map.ungrouped.length - 12} more…</Copy>}
      </Card>}

      {map.collections.length > 0 && <Card>
        <Copy variant="heading">Collections</Copy>
        {map.collections.map((collection) => <View key={collection.id} style={styles.row}>
          <Copy numberOfLines={1} style={styles.flex}>{collection.name}</Copy>
          <Copy variant="monoSm" muted>{collection.documentIds.length} docs</Copy>
        </View>)}
        <Button quiet label="Manage collections" onPress={() => router.push('/library')} />
      </Card>}
    </>}

    <Button quiet label="Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/library')} />
  </Page>;
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 4 },
  flex: { flex: 1 },
});
