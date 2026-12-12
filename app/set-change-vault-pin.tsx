import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, StyleSheet, Text, View } from 'react-native';
import { Button, Card, Copy, Notice, Page, SectionHeader } from '@/components/atelier';
import { DetailHeader, Tag } from '@/components/shell';
import { PinPad } from '@/components/pin-keypad';
import { disableLock, isLockEnabled, setLockPin } from '@/features/lock/lock';
import { useWorkspace } from '@/features/workspace/state';
import { useTheme } from '@/theme';

const DEFAULT_LENGTH = 6;

export default function SetChangeVaultPin() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state } = useWorkspace();
  const vaultId = state.status === 'ready' ? state.vaultId : null;
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [step, setStep] = useState<'new' | 'confirm'>('new');
  const [length, setLength] = useState(DEFAULT_LENGTH);
  const [value, setValue] = useState('');
  const [first, setFirst] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(() => {
    if (!vaultId) {
      setEnabled(false);
      return;
    }
    void isLockEnabled(vaultId).then(setEnabled).catch(() => setEnabled(false));
  }, [vaultId]);
  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  function reset() {
    setStep('new');
    setLength(DEFAULT_LENGTH);
    setValue('');
    setFirst('');
    setError(null);
  }

  function onLength(next: number) {
    setLength(next);
    setValue('');
    setError(null);
  }

  function onKey(digit: string) {
    setError(null);
    setValue((current) => (current.length < length ? current + digit : current));
  }

  function onBackspace() {
    setValue((current) => current.slice(0, -1));
  }

  async function save(pin: string) {
    if (!vaultId) return;
    setBusy(true);
    try {
      await setLockPin(vaultId, pin);
      router.replace('/applock');
    } catch {
      setError('Could not save the PIN on this device.');
    } finally {
      setBusy(false);
    }
  }

  function onContinue() {
    if (value.length !== length) {
      setError(`Enter all ${length} digits.`);
      return;
    }
    if (step === 'new') {
      setFirst(value);
      setValue('');
      setStep('confirm');
      setError(null);
      return;
    }
    if (value !== first) {
      setFirst('');
      setValue('');
      setStep('new');
      setError('The PINs did not match. Start again.');
      return;
    }
    void save(value);
  }

  function onDisable() {
    Alert.alert('Disable the vault PIN?', 'The app will open without asking for a PIN. Your storage stays encrypted either way.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Disable', style: 'destructive', onPress: () => { if (vaultId) void disableLock(vaultId).then(refresh); } },
    ]);
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace('/applock'));
  const confirming = step === 'confirm';

  return <Page contentStyle={styles.page}>
    <DetailHeader title={enabled ? 'Vault PIN' : 'Set Vault PIN'} onBack={back}
      right={<Tag label={enabled ? 'Enabled' : 'Not set'} tone={enabled ? 'sealed' : 'warning'} />} />

    {enabled === null
      ? <Notice message="Checking vault lock…" />
      : enabled
        ? <>
          <Card style={styles.center}>
            <Text style={[styles.step, { color: colors.sealed }]}>Vault PIN is enabled</Text>
            <Copy variant="title" style={{ textAlign: 'center' }}>A PIN already protects this vault</Copy>
            <Copy muted style={{ textAlign: 'center' }}>Change it with the keypad flow, or disable the lock. Your library remains encrypted either way.</Copy>
          </Card>
          <Button label="Change vault PIN" onPress={() => router.push('/change-vault-pin')} />
          <Button quiet label="Disable PIN lock" onPress={onDisable} />
        </>
        : <>
          <View style={styles.steps}>
            <Text style={[styles.pill, { color: confirming ? colors.textMuted : colors.sealed, borderColor: confirming ? colors.outline : colors.gold, backgroundColor: confirming ? 'transparent' : colors.primaryContainer }]}>1 · New PIN</Text>
            <Text style={[styles.pill, { color: confirming ? colors.sealed : colors.textMuted, borderColor: confirming ? colors.gold : colors.outline, backgroundColor: confirming ? colors.primaryContainer : 'transparent' }]}>2 · Confirm</Text>
          </View>

          <View style={styles.center}>
            <Text style={[styles.step, { color: colors.sealed }]}>{confirming ? 'Confirm' : 'New PIN'}</Text>
            <Copy variant="title" style={{ textAlign: 'center' }}>{confirming ? `Re-enter your ${length}-digit PIN` : `Create a ${length}-digit PIN`}</Copy>
            <Copy muted style={{ textAlign: 'center' }}>Choose 4, 6, or 8 digits to unlock the vault when biometrics are unavailable.</Copy>
          </View>

          <PinPad value={value} length={length} onLengthChange={onLength}
            onKey={onKey} onClear={() => setValue('')} onBackspace={onBackspace} showLength={!confirming} />

          {error && <Notice error message={error} />}
          <Button disabled={busy || value.length !== length} label={confirming ? 'Confirm & save PIN' : 'Continue to confirm'} onPress={onContinue} />
          {confirming && <Button quiet label="Back" onPress={reset} />}

          <View style={[styles.sealNote, { borderColor: colors.outline, backgroundColor: colors.card }]}>
            <Text style={[styles.sealNoteText, { color: colors.textVariant }]}>Hardware-backed SecureStore · Salted hash</Text>
          </View>
        </>}

    <SectionHeader title="About this lock" />
    <Copy muted style={styles.help}>
      The vault PIN is a convenience lock over already-encrypted SQLCipher storage. It protects only this workspace and re-arms when the app leaves the foreground. Biometric unlock can be enabled after the PIN is set.
    </Copy>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  center: { alignItems: 'center', gap: 8 },
  step: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  steps: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  pill: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  sealNote: { alignSelf: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  sealNoteText: { fontFamily: 'JetBrainsMono_400Regular', fontSize: 11, lineHeight: 16 },
  help: { lineHeight: 20 },
});
