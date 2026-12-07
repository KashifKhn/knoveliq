import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Copy, Gem, Heading, ModeSeal, Notice, Page } from '@/components/atelier';
import { useWorkspace } from '@/features/workspace/state';

export default function Welcome() {
  const router = useRouter();
  const { finishOnboarding } = useWorkspace();
  const [status, setStatus] = useState<'idle' | 'saving' | 'error'>('idle');

  async function finish(target: 'home' | 'library') {
    setStatus('saving');
    try {
      await finishOnboarding();
      router.replace(target === 'library' ? '/library' : '/');
    } catch {
      setStatus('error');
    }
  }

  return <Page>
    <View style={styles.hero}>
      <Gem size={72} />
      <ModeSeal mode="sealed" label="Sealed by default" />
      <Heading title="Your knowledge, your device." />
      <Copy variant="bodyLarge" muted>Import PDF, TXT or Markdown files and search them privately. No account or AI model is needed to start.</Copy>
    </View>
    <Card>
      <Copy variant="heading">Private by default</Copy>
      <Copy muted>No account, no analytics and no background network. Your library is encrypted on this device. AI stays local unless you approve an exact request to a provider you configure.</Copy>
    </Card>
    <Card>
      <Copy variant="heading">Works without a model</Copy>
      <Copy muted>Keyword search works immediately. Add a local generation model later in Models if you want on-device chat.</Copy>
    </Card>
    <Card>
      <Copy variant="heading">Grounded, not guessed</Copy>
      <Copy muted>When you chat with documents, answers cite the passage they used and deep-link back to it. If the evidence is missing, Knoveliq says so instead of inventing an answer.</Copy>
    </Card>
    {status === 'error' && <Notice error message="Could not save setup. Try again." />}
    <Button label={status === 'saving' ? 'Opening workspace…' : 'Continue without a model'} disabled={status === 'saving'} onPress={() => { void finish('home'); }} />
    <Button quiet label="Continue and import a document" disabled={status === 'saving'} onPress={() => { void finish('library'); }} />
  </Page>;
}

const styles = StyleSheet.create({ hero: { paddingTop: 64, paddingBottom: 8, gap: 20 } });
