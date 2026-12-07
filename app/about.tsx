import { useRouter } from 'expo-router';
import { Button, Card, Copy, Gem, Heading, Page, ScreenHeader } from '@/components/atelier';
import { modelCatalog } from '@/models/catalog';

export default function About() {
  const router = useRouter();
  return <Page>
    <ScreenHeader title="About" onBack={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
    <Card>
      <Gem size={52} />
      <Heading title="Knoveliq" caption="Your knowledge. Your device. Your choice." />
      <Copy variant="monoSm" muted>Version 0.1.0 · Local-first personal AI workspace</Copy>
    </Card>

    <Card>
      <Copy variant="heading">Privacy by design</Copy>
      <Copy muted>No account, no analytics and no default background network. Your library and keys are encrypted on this device. Sealed mode makes no app-initiated requests; remote answers require approving the exact payload and destination.</Copy>
    </Card>

    <Card>
      <Copy variant="heading">Bundled fonts</Copy>
      <Copy muted>Fraunces, Manrope and JetBrains Mono are bundled locally and licensed under the SIL Open Font License.</Copy>
    </Card>

    <Card>
      <Copy variant="heading">Model licenses</Copy>
      <Copy muted>Models are downloaded only when you ask. Each entry lists its license and checksum before install.</Copy>
      {modelCatalog.map((entry) => <Copy key={entry.id} variant="monoSm" muted>{entry.name} · {entry.license}</Copy>)}
    </Card>

    <Card>
      <Copy variant="heading">Not shipped yet</Copy>
      <Copy muted>OCR, offline voice, encrypted device sync and an iOS release are planned. They require native modules and physical-device validation, so they are not claimed here.</Copy>
    </Card>

    <Button quiet label="Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/settings')} />
  </Page>;
}
