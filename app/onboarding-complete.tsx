import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Notice } from '@/components/atelier';
import { OnboardingShell } from '@/components/onboarding';
import { Icon } from '@/components/shell';
import { workspace } from '@/database/workspace';
import { useModels } from '@/features/models/useModels';
import { useWorkspace, type ExecutionMode } from '@/features/workspace/state';
import { effectiveMode } from '@/features/workspace/mode';
import { useTheme } from '@/theme';

const MODE_LABEL: Record<ExecutionMode, string> = { sealed: 'Sealed · On-device', cloud: 'Open · Cloud AI', home: 'Home network' };

export default function OnboardingComplete() {
  const router = useRouter();
  const { colors, dark } = useTheme();
  const { state, finishOnboarding } = useWorkspace();
  const { models, activeGeneration } = useModels();
  const [documents, setDocuments] = useState<number | null>(null);
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle');

  useEffect(() => {
    void workspace.documents.list('').then((rows) => setDocuments(rows.length)).catch(() => setDocuments(null));
  }, []);

  const mode: ExecutionMode = state.status === 'ready' ? effectiveMode(state.mode) : 'sealed';
  const active = models.find((row) => row.installed && row.entry.id === activeGeneration);

  async function enter() {
    if (status === 'saving') return;
    setStatus('saving');
    try {
      await finishOnboarding();
      router.replace('/');
    } catch {
      setStatus('error');
    }
  }

  return <OnboardingShell step={9} total={9} title="Atelier ready"
    body="Your private workspace is configured. You can change every setting later."
    onBack={() => router.back()} nextLabel={status === 'saving' ? 'Opening workspace…' : 'Enter workspace'}
    onNext={() => void enter()} nextDisabled={status === 'saving'}>
    <View style={[styles.card, { borderColor: colors.gold, backgroundColor: colors.containerLow }]}>
      <Icon name="check-decagram-outline" size={32} color={colors.sealed} />
      <Text style={[styles.cardTitle, { color: dark ? colors.text : colors.brandDepth }]}>Setup complete</Text>
    </View>
    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Row label="Default mode" value={MODE_LABEL[mode]} />
      <Row label="Active model" value={active ? active.entry.name : 'None installed'} />
      <Row label="Documents" value={documents === null ? '—' : `${documents}`} />
      <Row label="Vault" value="Encrypted at rest" last />
    </View>
    {status === 'error' && <Notice error message="Could not finish setup. Try again." />}
  </OnboardingShell>;
}

function Row({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const { colors } = useTheme();
  return <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.outline }]}>
    <Text style={[styles.label, { color: colors.textVariant }]}>{label}</Text>
    <Text style={[styles.mono, { color: colors.text }]} numberOfLines={1}>{value}</Text>
  </View>;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 10, alignItems: 'flex-start' },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, paddingVertical: 6 },
  label: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  mono: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16, flexShrink: 1, textAlign: 'right' },
});
