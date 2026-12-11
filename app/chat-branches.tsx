import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Copy, Notice, Page, SectionHeader } from '@/components/atelier';
import { DetailHeader, Icon, Tag } from '@/components/shell';
import { useChatBranches } from '@/features/chats/useChatBranches';
import { catalogEntry } from '@/models/catalog';
import { formatCount } from '@/format';
import { useTheme } from '@/theme';

export default function ChatBranches() {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const raw = Array.isArray(params.id) ? params.id[0] : params.id;
  const chatId = raw && /^\d+$/.test(raw) ? Number(raw) : 0;
  const { family, error, busy, createBranch } = useChatBranches(chatId);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/chats'));

  if (!chatId) {
    return <Page contentStyle={styles.page}>
      <DetailHeader title="Conversation branches" onBack={back} />
      <Notice error message="This conversation could not be found." />
      <Button label="Back to Chats" onPress={() => router.replace('/chats')} />
    </Page>;
  }

  if (error) {
    return <Page contentStyle={styles.page}>
      <DetailHeader title="Conversation branches" onBack={back} />
      <Notice error message="Could not read this conversation's branches." />
      <Button quiet label="Back" onPress={back} />
    </Page>;
  }

  if (!family) {
    return <Page contentStyle={styles.page}>
      <DetailHeader title="Conversation branches" onBack={back} />
      <Notice message="Loading branches…" />
    </Page>;
  }

  const current = family.branches.find((branch) => branch.id === chatId);
  const currentMode = current?.mode ?? 'general';

  async function create() {
    if (!family) return;
    const id = await createBranch(`${family.rootTitle} · branch`).catch(() => null);
    if (id) router.replace(`/chat/${id}?mode=${currentMode}`);
  }

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Conversation branches" onBack={back}
      right={<Text style={[styles.badge, { color: colors.textVariant, borderColor: colors.outline, backgroundColor: colors.container }]}>{formatCount(family.branches.length, 'branch', 'branches')}</Text>} />

    <View style={styles.subtitle}>
      <Text numberOfLines={1} style={[styles.title, { color: colors.text }]}>{family.rootTitle}</Text>
      <Copy variant="labelSm" muted>Open a branch to continue from its own history.</Copy>
    </View>

    {family.forkExcerpt && <Card style={styles.fork}>
      <Text style={[styles.mono, { color: colors.accent }]}>Forked at message #{family.forkMessageId}</Text>
      <Copy muted numberOfLines={4}>“{family.forkExcerpt}”</Copy>
    </Card>}

    <SectionHeader title="Branches" />
    {family.branches.map((branch) => {
      const active = branch.id === chatId;
      const model = branch.modelId ? catalogEntry(branch.modelId)?.name ?? branch.modelId : 'No model';
      return <Pressable key={branch.id} accessibilityRole="button" accessibilityLabel={`${branch.title}${active ? ', active' : ', switch'}`}
        onPress={() => { if (!active) router.replace(`/chat/${branch.id}?mode=${branch.mode}`); }}
        style={({ pressed }) => [styles.branch, {
          borderColor: active ? colors.gold : colors.outline,
          backgroundColor: colors.containerLow,
          opacity: pressed && !active ? 0.8 : 1,
        }]}>
        <View style={styles.branchTop}>
          <View style={styles.branchTitleRow}>
            <Icon name="source-branch" size={18} color={active ? colors.accent : colors.textVariant} />
            <Text numberOfLines={1} style={[styles.branchTitle, { color: colors.text }]}>{branch.title}</Text>
          </View>
          {active ? <Tag label="Active" /> : <Text style={[styles.switch, { color: colors.accent }]}>Switch</Text>}
        </View>
        {branch.lastMessage && <Copy variant="labelSm" muted numberOfLines={2}>{branch.lastMessage}</Copy>}
        <Text style={[styles.mono, { color: colors.textVariant }]}>{formatCount(branch.messageCount, 'turn')} · {model}</Text>
      </Pressable>;
    })}

    {family.branches.length <= 1 && <Card style={styles.empty}>
      <Copy variant="heading">No branches yet</Copy>
      <Copy muted>Long-press any message in the conversation and choose “Branch from here” to fork it.</Copy>
    </Card>}

    <Button disabled={busy} label={family.forkMessageId ? 'New branch from the fork point' : 'New branch from here'} onPress={() => void create()} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  badge: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, borderWidth: 1, borderRadius: 9999, paddingHorizontal: 10, paddingVertical: 4 },
  subtitle: { gap: 2 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  fork: { gap: 6 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  branch: { gap: 8, borderWidth: 1, borderRadius: 20, padding: 16 },
  branchTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  branchTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  branchTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 16, lineHeight: 22, flexShrink: 1 },
  switch: { fontFamily: 'Manrope_600SemiBold', fontSize: 13, lineHeight: 18 },
  empty: { gap: 6 },
});
