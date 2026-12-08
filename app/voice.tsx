import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Button, Card, Copy, Field, Notice, Page, ScreenHeader } from '@/components/atelier';
import { useVoice } from '@/features/voice/useVoice';

export default function VoiceScreen() {
  const router = useRouter();
  const { model, modelLoading, state, pick, stop, updateText, reset, startChat, saveNote } = useVoice();
  const [message, setMessage] = useState<string | null>(null);
  const busy = state.status === 'picking' || state.status === 'transcribing';

  async function ask() {
    if (state.status !== 'ready') return;
    const chatId = await startChat(state.text);
    if (chatId) router.push(`/chat/${chatId}?mode=general&draft=${encodeURIComponent(state.text.trim())}`);
  }

  async function note() {
    if (state.status !== 'ready') return;
    const saved = await saveNote(state.text);
    setMessage(saved ? 'Transcript saved to Study → Notes.' : null);
  }

  return <Page>
    <ScreenHeader title="Voice" subtitle="Transcribe WAV audio on this device with whisper.cpp." onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    <Card>
      <Copy variant="heading">Offline speech to text</Copy>
      <Copy muted>Choose a 16 kHz mono WAV file. whisper.cpp runs locally; audio is not uploaded. Review the transcript before sending it to a chat or saving it. Live microphone recording is not included yet.</Copy>
    </Card>

    {!modelLoading && !model && <>
      <Notice message="Install the Whisper Tiny English speech model in Models to transcribe audio." />
      <Button quiet label="Open Models" onPress={() => router.push('/models')} />
    </>}

    {message && <Notice message={message} />}
    {state.status === 'error' && <Notice error message={state.message} />}
    {state.status === 'transcribing' && <Notice message={`Transcribing ${state.fileName} on this device…`} />}

    <Button label={busy ? 'Working…' : model ? 'Choose WAV file' : 'Speech model required'} disabled={busy || !model || modelLoading}
      onPress={() => void pick()} />
    {state.status === 'transcribing' && <Button quiet label="Stop" onPress={stop} />}

    {state.status === 'ready' && <>
      <Card>
        <Copy variant="heading">Transcript</Copy>
        <Copy variant="monoSm" muted>{state.fileName}</Copy>
        <Field label="Review and fix before use" value={state.text} onChangeText={updateText} multiline autoCapitalize="sentences" />
        <Button label="Ask in chat" disabled={!state.text.trim()} onPress={() => void ask()} />
        <Button quiet label="Save as note" disabled={!state.text.trim()} onPress={() => void note()} />
        <Button quiet label="Discard" onPress={() => { setMessage(null); reset(); }} />
      </Card>
    </>}
  </Page>;
}
