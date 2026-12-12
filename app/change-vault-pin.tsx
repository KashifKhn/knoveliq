import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Copy, Notice, Page } from '@/components/atelier';
import { DetailHeader, Tag } from '@/components/shell';
import { PinPad } from '@/components/pin-keypad';
import { isLockEnabled, setLockPin, verifyLockPin } from '@/features/lock/lock';
import { useWorkspace } from '@/features/workspace/state';
import { useTheme } from '@/theme';

const DEFAULT_LENGTH = 6;
type Step = 'current' | 'new' | 'confirm';

export default function ChangeVaultPin() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state } = useWorkspace();
  const vaultId = state.status === 'ready' ? state.vaultId : null;
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [step, setStep] = useState<Step>('current');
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

  function onLength(next: number) {
    setLength(next);
    setValue('');
    setError(null);
  }

  function onKey(digit: string) {
    setError(null);
    const max = step === 'current' ? 8 : length;
    setValue((current) => (current.length < max ? current + digit : current));
  }

  function onBackspace() {
    setValue((current) => current.slice(0, -1));
  }

  async function onContinue() {
    if (step === 'current') {
      if (value.length < 4) {
        setError('Enter your current PIN (at least 4 digits).');
        return;
      }
      if (!vaultId) return;
      setBusy(true);
      const ok = await verifyLockPin(vaultId, value).catch(() => false);
      setBusy(false);
      if (!ok) {
        setValue('');
        setError('That PIN did not match.');
        return;
      }
      setStep('new');
      setValue('');
      setLength(DEFAULT_LENGTH);
      setError(null);
      return;
    }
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
    if (!vaultId) return;
    setBusy(true);
    try {
      await setLockPin(vaultId, value);
      router.replace('/applock');
    } catch {
      setError('Could not save the PIN on this device.');
    } finally {
      setBusy(false);
    }
  }

  const back = () => (router.canGoBack() ? router.back() : router.replace('/applock'));
  const label = step === 'current' ? 'Verify current PIN' : step === 'new' ? 'Continue to confirm' : 'Confirm & save PIN';
  const stepIndex = step === 'current' ? 1 : step === 'new' ? 2 : 3;
  const dotLength = step === 'current' ? Math.max(6, value.length) : length;

  if (enabled === false) {
    return <Page contentStyle={styles.page}>
      <DetailHeader title="Change Vault PIN" onBack={back} />
      <Card style={styles.center}>
        <Copy variant="title" style={{ textAlign: 'center' }}>No vault PIN is set</Copy>
        <Copy muted style={{ textAlign: 'center' }}>Create a PIN first to protect this vault.</Copy>
      </Card>
      <Button label="Set a vault PIN" onPress={() => router.replace('/set-change-vault-pin')} />
    </Page>;
  }

  return <Page contentStyle={styles.page}>
    <DetailHeader title="Change Vault PIN" onBack={back} right={<Tag label={`Step ${stepIndex} / 3`} />} />

    <View style={styles.steps}>
      {(['Current', 'New PIN', 'Confirm'] as const).map((name, index) => {
        const active = index + 1 === stepIndex;
        return <Text key={name} style={[styles.pill, {
          color: active ? colors.sealed : colors.textMuted,
          borderColor: active ? colors.gold : colors.outline,
          backgroundColor: active ? colors.primaryContainer : 'transparent',
        }]}>{index + 1}. {name}</Text>;
      })}
    </View>

    <View style={styles.center}>
      <Text style={[styles.step, { color: colors.sealed }]}>{step === 'current' ? 'Verify' : step === 'new' ? 'New PIN' : 'Confirm'}</Text>
      <Copy variant="title" style={{ textAlign: 'center' }}>
        {step === 'current' ? 'Enter your current PIN' : step === 'new' ? `Choose a ${length}-digit PIN` : 'Re-enter the new PIN'}
      </Copy>
      <Copy muted style={{ textAlign: 'center' }}>
        {step === 'current' ? 'Verify the existing PIN before choosing a new one.' : 'Pick 4, 6, or 8 digits. The change applies immediately.'}
      </Copy>
    </View>

    <PinPad value={value} length={dotLength} onLengthChange={onLength}
      onKey={onKey} onClear={() => setValue('')} onBackspace={onBackspace} showLength={step !== 'current'} />

    {error && <Notice error message={error} />}
    <Button disabled={busy} label={label} onPress={() => void onContinue()} />
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  center: { alignItems: 'center', gap: 8 },
  step: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  steps: { flexDirection: 'row', gap: 6, justifyContent: 'center', flexWrap: 'wrap' },
  pill: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 },
});
