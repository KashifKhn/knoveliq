import { useRouter } from 'expo-router';
import { Button, Card, Copy, Field, Notice, Page, ScreenHeader } from '@/components/atelier';
import { useOcr } from '@/features/ocr/useOcr';

export default function OcrScreen() {
  const router = useRouter();
  const { state, pick, capture, updateText, importText, reset } = useOcr();
  const busy = state.status === 'picking' || state.status === 'recognizing' || state.status === 'importing';

  return <Page>
    <ScreenHeader title="Scan image" subtitle="Read text from a photo on this device with ML Kit." onBack={() => router.canGoBack() ? router.back() : router.replace('/library')} />
    <Card>
      <Copy variant="heading">On-device text recognition</Copy>
      <Copy muted>Take a photo or pick an image of a page, receipt or note. Only the recognized text is reviewed and stored; the image itself is not kept and nothing is uploaded.</Copy>
    </Card>

    <Button label={busy ? 'Working…' : 'Take photo'} disabled={busy} onPress={() => void capture()} />
    <Button quiet label="Choose image" disabled={busy} onPress={() => void pick()} />

    {state.status === 'recognizing' && <Notice message="Recognizing text on this device…" />}
    {state.status === 'error' && <Notice error message={state.message} />}

    {(state.status === 'ready' || state.status === 'importing') && <>
      <Card>
        <Copy variant="heading">Recognized text</Copy>
        <Copy variant="monoSm" muted>{state.fileName}</Copy>
        <Field label="Review and fix before importing" value={state.text} onChangeText={updateText} multiline autoCapitalize="sentences" />
        <Button label={state.status === 'importing' ? 'Importing…' : 'Import as document'} disabled={busy || !state.text.trim()} onPress={() => void importText(false)} />
        <Button quiet label="Import as private" disabled={busy || !state.text.trim()} onPress={() => void importText(true)} />
        <Button quiet label="Discard" disabled={busy} onPress={reset} />
      </Card>
    </>}

    {state.status === 'imported' && <>
      <Notice message={state.duplicate ? 'This recognized text was already in your library.' : 'OCR text imported and indexed.'} />
      {state.documentId > 0 && <Button label="Open document" onPress={() => router.push({ pathname: '/document/[id]', params: { id: String(state.documentId) } })} />}
      <Button quiet label="Scan another image" onPress={reset} />
      <Button quiet label="Back to Library" onPress={() => router.replace('/library')} />
    </>}
  </Page>;
}
