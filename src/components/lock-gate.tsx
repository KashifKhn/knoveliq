import { useEffect, useState, type PropsWithChildren } from 'react';
import { AppState, StyleSheet, TextInput } from 'react-native';
import { Button, Copy, Gem, Heading, Notice, Page } from './atelier';
import { isLockEnabled, verifyLockPin } from '@/features/lock/lock';
import { useTheme } from '@/theme';

export function LockGate({ children }: PropsWithChildren) {
  const { colors } = useTheme();
  const [checking, setChecking] = useState(true);
  const [enabled, setEnabled] = useState(false);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void isLockEnabled().then((value) => {
      if (!active) return;
      setEnabled(value);
      setLocked(value);
    }).catch(() => undefined).finally(() => {
      if (active) setChecking(false);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        if (enabled) setLocked(true);
        return;
      }
      void isLockEnabled().then((value) => {
        setEnabled(value);
        if (value) setLocked(true);
      }).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [enabled]);

  if (checking) return null;
  if (!enabled || !locked) return children;

  async function unlock() {
    if (busy || pin.length < 4) return;
    setBusy(true);
    setError(false);
    try {
      if (await verifyLockPin(pin)) {
        setLocked(false);
        setPin('');
      } else {
        setError(true);
        setPin('');
      }
    } finally {
      setBusy(false);
    }
  }

  return <Page>
    <Gem />
    <Heading title="Knoveliq is locked" caption="Enter your PIN to open your workspace." />
    <TextInput value={pin} onChangeText={(value) => setPin(value.replace(/\D/g, '').slice(0, 8))}
      secureTextEntry keyboardType="number-pad" accessibilityLabel="App PIN" placeholder="PIN"
      placeholderTextColor={colors.muted}
      style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.card }]} />
    {error && <Notice error message="That PIN did not match." />}
    <Button label={busy ? 'Unlocking…' : 'Unlock'} disabled={busy || pin.length < 4} onPress={() => void unlock()} />
    <Copy variant="mono" muted>Convenience lock. Your library stays encrypted on this device.</Copy>
  </Page>;
}

const styles = StyleSheet.create({
  input: { minHeight: 48, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, fontFamily: 'Manrope_400Regular', fontSize: 18, textAlign: 'center' },
});
