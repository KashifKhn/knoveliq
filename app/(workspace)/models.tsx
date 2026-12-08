import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Chip, Copy, Dialog, MenuRow, Notice, Page, Progress, ScreenHeader } from '@/components/atelier';
import { useModels } from '@/features/models/useModels';
import type { CatalogEntry } from '@/models/catalog';
import { useTheme } from '@/theme';

const MB = 1024 * 1024;
const PURPOSE_LABEL: Record<CatalogEntry['purpose'], string> = {
  generation: 'Generation',
  embedding: 'Embedding',
  speech: 'Speech',
};

export default function Models() {
  const router = useRouter();
  const { colors } = useTheme();
  const { models, error, download, cancel, remove, chooseDefault, activeGeneration } = useModels();
  const [details, setDetails] = useState<CatalogEntry | null>(null);
  return <Page tabs>
    <ScreenHeader title="Models" subtitle="Generation, embedding and speech models run on this device." />
    {error && <Notice error message={error} />}
    {models.map(({ entry, installed, phase }) => <Card key={entry.id}>
      <Copy variant="heading">{entry.name}</Copy>
      <Copy muted>{entry.description}</Copy>
      <Copy variant="mono" muted>
        {PURPOSE_LABEL[entry.purpose]} · {entry.quantization} · {Math.round(entry.size / MB)} MB · {entry.license}
      </Copy>
      {phase.status === 'downloading' && <>
        <Progress value={phase.received} total={phase.total} />
        <Copy variant="mono" muted>
          Downloading… {Math.round(phase.received / MB)} / {Math.round((phase.total > 0 ? phase.total : entry.size) / MB)} MB
        </Copy>
        <Button quiet label="Cancel download" onPress={() => cancel(entry)} />
      </>}
      {phase.status === 'verifying' && <Copy variant="mono" muted>Verifying checksum…</Copy>}
      {installed && <Chip label={activeGeneration === entry.id ? 'Default for chat' : entry.purpose === 'embedding' ? 'Ready for indexing' : entry.purpose === 'speech' ? 'Ready for transcription' : 'Installed'} />}
      {!installed && phase.status !== 'downloading' && phase.status !== 'verifying' &&
        <Button label={`Download · ${Math.round(entry.size / MB)} MB`} onPress={() => void download(entry)} />}
      {installed && entry.purpose === 'generation' && <>
        {activeGeneration !== entry.id && <Button quiet label="Use for chat" onPress={() => void chooseDefault(entry)} />}
        <Button quiet danger label="Remove model" onPress={() => void remove(entry)} />
      </>}
      {installed && entry.purpose !== 'generation' && <Button quiet danger label="Remove model" onPress={() => void remove(entry)} />}
      <Button quiet label="Details" onPress={() => setDetails(entry)} />
      <Copy variant="mono" muted>{entry.minRamGB} GB+ device memory recommended</Copy>
      <Copy variant="mono" style={{ color: colors.muted }}>Source: huggingface.co · verified by SHA-256 before install</Copy>
    </Card>)}
    <Card>
      <Copy variant="heading">What models do</Copy>
      <Copy muted>Generation models power chat answers. The embedding model enables semantic search and grounded answers with citations. The speech model transcribes WAV audio offline. Keyword search always works without any model.</Copy>
      <MenuRow label="Answer settings" description="Temperature, top-p and maximum reply length for on-device answers." onPress={() => router.push('/generation')} />
      <MenuRow label="Compare two models" description="Run the same prompt on two installed models side by side." onPress={() => router.push('/compare')} />
      <Button quiet label="Back to Home" onPress={() => router.back()} />
    </Card>

    <Dialog visible={details !== null} title={details?.name ?? 'Model'} onClose={() => setDetails(null)}>
      {details && <>
        <Copy muted>{details.description}</Copy>
        <Copy variant="mono" muted>{PURPOSE_LABEL[details.purpose]} · {details.quantization} · {details.license}</Copy>
        <Copy variant="mono" muted>
          {details.purpose === 'speech' ? 'Audio model' : `Context ${details.context} tokens`} · {Math.round(details.size / MB)} MB download · {details.minRamGB} GB+ device memory
        </Copy>
        <Copy variant="mono" selectable>SHA-256 {details.sha256}</Copy>
        <Copy variant="mono" selectable>{details.url}</Copy>
        <Copy muted>Downloads are verified against this SHA-256 before install. The memory figure is a recommendation; available app memory is lower.</Copy>
      </>}
      <Button quiet label="Close" onPress={() => setDetails(null)} />
    </Dialog>
  </Page>;
}
