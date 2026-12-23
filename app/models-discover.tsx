import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Notice, Page, Progress } from '@/components/atelier';
import { DetailHeader, Icon, IconButton, SearchField, Tag } from '@/components/shell';
import { useModels } from '@/features/models/useModels';
import { useTheme } from '@/theme';
import { useTapGuard } from '@/components/use-tap-guard';

const GB = 1024 * 1024 * 1024;
const MB = 1024 * 1024;

const FILTERS = [
  { value: 'all', label: 'All' },
  { value: 'small', label: 'Under 2 GB' },
  { value: 'fast', label: 'Fast' },
] as const;

type Filter = typeof FILTERS[number]['value'];

export default function ModelsDiscover() {
  const router = useRouter();
  const { colors } = useTheme();
  const guard = useTapGuard();
  const { models, error, download, pause, cancel } = useModels();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const visible = useMemo(() => {
    const term = query.trim().toLowerCase();
    return [...models]
      .filter((row) => !term || row.entry.name.toLowerCase().includes(term) || row.entry.description.toLowerCase().includes(term))
      .filter((row) => filter === 'small' ? row.entry.size < 2 * GB : filter === 'fast' ? row.entry.minRamGB <= 4 : true)
      .sort((a, b) => Number(a.installed) - Number(b.installed));
  }, [filter, models, query]);

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Models" onBack={() => router.canGoBack() ? router.back() : router.replace('/models')}
      right={<IconButton name="download" label="Downloads" onPress={() => router.push('/downloads')} />} />

    <SearchField value={query} onChangeText={setQuery} placeholder="Search open-weight models" />

    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
      {FILTERS.map((item) => {
        const selected = filter === item.value;
        return <Pressable key={item.value} accessibilityRole="button" accessibilityState={{ selected }} onPress={() => setFilter(item.value)}
          style={[styles.chip, { borderColor: selected ? colors.gold : colors.outline, backgroundColor: selected ? colors.primaryContainer : colors.containerLow }]}>
          <Text style={[styles.chipLabel, { color: selected ? colors.sealed : colors.textVariant }]}>{item.label}</Text>
        </Pressable>;
      })}
    </ScrollView>

    {error && <Notice error message={error} />}

    {visible.map(({ entry, installed, phase }) => {
      const paused = phase.status === 'paused';
      const downloading = phase.status === 'downloading' || phase.status === 'verifying';
      const tag = installed ? 'Installed' : entry.minRamGB >= 8 ? 'Too large' : entry.minRamGB >= 6 ? 'May be slow' : 'Fits RAM';
      const tone = installed ? 'sealed' : entry.minRamGB >= 8 ? 'error' : entry.minRamGB >= 6 ? 'warning' : 'sealed';
      return <Pressable key={entry.id} accessibilityRole="button" accessibilityLabel={entry.name}
        onPress={() => guard(() => router.push({ pathname: '/model/[id]', params: { id: entry.id } }))}
        style={({ pressed }) => [styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.8 : 1 }]}>
        <View style={styles.cardTop}>
          <View style={styles.cardInfo}>
            <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>{entry.name}</Text>
            <Text style={[styles.mono, { color: colors.textVariant }]} numberOfLines={1}>
              {(entry.size / GB).toFixed(2)} GB · {entry.quantization} · {entry.minRamGB} GB RAM
            </Text>
          </View>
          <Tag label={tag} tone={tone} />
        </View>
        <Text style={[styles.body, { color: colors.textVariant }]} numberOfLines={3}>{entry.description}</Text>
        {phase.status === 'downloading' && <>
          <Progress value={phase.received} total={phase.total > 0 ? phase.total : entry.size} />
          <Text style={[styles.mono, { color: colors.textVariant }]}>{Math.round(phase.received / MB)} / {Math.round((phase.total > 0 ? phase.total : entry.size) / MB)} MB</Text>
        </>}
        {paused && <>
          <Progress value={phase.received} total={entry.size} />
          <Text style={[styles.mono, { color: colors.textVariant }]}>Paused at {Math.round(phase.received / MB)} / {Math.round(entry.size / MB)} MB</Text>
        </>}
        <View style={styles.actions}>
          {phase.status === 'downloading' && <Pressable accessibilityRole="button" onPress={() => void pause(entry)}
            style={[styles.actionButton, { borderColor: colors.outline, backgroundColor: colors.container }]}>
            <Icon name="pause" size={18} color={colors.accent} />
            <Text style={[styles.actionLabel, { color: colors.accent }]}>Pause</Text>
          </Pressable>}
          {paused && <Pressable accessibilityRole="button" onPress={() => void download(entry)}
            style={[styles.actionButton, { borderColor: colors.outline, backgroundColor: colors.container }]}>
            <Icon name="download" size={18} color={colors.accent} />
            <Text style={[styles.actionLabel, { color: colors.accent }]}>Resume</Text>
          </Pressable>}
          <Pressable accessibilityRole="button" onPress={() => void (paused ? cancel(entry) : downloading ? cancel(entry) : installed ? guard(() => router.push({ pathname: '/model/[id]', params: { id: entry.id } })) : download(entry))}
            style={[styles.actionButton, { borderColor: colors.outline, backgroundColor: colors.container }]}>
            <Icon name={downloading || paused ? 'close' : installed ? 'information-outline' : 'download'} size={18} color={colors.accent} />
            <Text style={[styles.actionLabel, { color: colors.accent }]}>{downloading || paused ? 'Cancel' : installed ? 'Details' : 'Download'}</Text>
          </Pressable>
        </View>
      </Pressable>;
    })}

    {visible.length === 0 && <Text style={[styles.body, { color: colors.textVariant }]}>No models match this search.</Text>}
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  chips: { gap: 8, paddingBottom: 2 },
  chip: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, minHeight: 36, justifyContent: 'center' },
  chipLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  cardTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  cardInfo: { flex: 1, minWidth: 0, gap: 4 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  body: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  actions: { flexDirection: 'row', gap: 8 },
  actionButton: { flex: 1, minHeight: 48, borderRadius: 16, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  actionLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18 },
});
