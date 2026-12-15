import { useEffect, useState, type PropsWithChildren } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import { Button, Gem, Notice, Page } from './atelier';
import { Icon } from './shell';
import { isLockEnabled, verifyLockPin } from '@/features/lock/lock';
import { authenticateBiometric, biometricStatus, isBiometricEnabled, type BiometricStatus } from '@/features/lock/biometrics';
import { MAX_PIN, MIN_PIN } from '@/features/lock/pin';
import { EMPTY_THROTTLE, blockedSeconds, recordFailure } from '@/features/lock/throttle';
import { clearThrottle, loadThrottle, saveThrottle } from '@/features/lock/throttle-store';
import { useWorkspace } from '@/features/workspace/state';
import { useTheme } from '@/theme';

const KEYS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']] as const;

export function LockGate({ children }: PropsWithChildren) {
  const { colors } = useTheme();
  const { state } = useWorkspace();
  const vaultId = state.status === 'ready' ? state.vaultId : null;
  const workspaceName = state.status === 'ready' ? state.workspaceName : 'your workspace';
  const [checking, setChecking] = useState(true);
  const [fault, setFault] = useState(false);
  const [retry, setRetry] = useState(0);
  const [enabled, setEnabled] = useState(false);
  const [locked, setLocked] = useState(false);
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [throttle, setThrottle] = useState(EMPTY_THROTTLE);
  const [nowTick, setNowTick] = useState(() => Date.now());
  const [biometric, setBiometric] = useState<BiometricStatus | null>(null);
  const [biometricEnabled, setBiometricEnabled] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const wait = blockedSeconds(throttle, nowTick);

  useEffect(() => {
    if (!throttle.blockedUntil) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setNowTick(now);
      if (now >= throttle.blockedUntil) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [throttle.blockedUntil]);

  useEffect(() => {
    if (!vaultId) return;
    let active = true;
    setChecking(true);
    setFault(false);
    setEnabled(false);
    setLocked(false);
    setPin('');
    setError(false);
    setThrottle(EMPTY_THROTTLE);
    void Promise.all([isLockEnabled(vaultId), biometricStatus(), isBiometricEnabled(vaultId), loadThrottle(vaultId)]).then(([value, status, bioOn, throttle]) => {
      if (!active) return;
      setEnabled(value);
      setLocked(value);
      setBiometric(status);
      setBiometricEnabled(bioOn);
      setThrottle(throttle);
      setNowTick(Date.now());
    }).catch(() => {
      if (!active) return;
      setEnabled(true);
      setLocked(true);
      setFault(true);
    }).finally(() => {
      if (active) setChecking(false);
    });
    return () => { active = false; };
  }, [vaultId, retry]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') {
        if (enabled) setLocked(true);
        return;
      }
      if (!vaultId) return;
      void isLockEnabled(vaultId).then((value) => {
        setFault(false);
        setEnabled(value);
        if (value) setLocked(true);
      }).catch(() => {
        setEnabled(true);
        setLocked(true);
        setFault(true);
      });
      void Promise.all([biometricStatus(), isBiometricEnabled(vaultId)]).then(([status, bioOn]) => {
        setBiometric(status);
        setBiometricEnabled(bioOn);
      }).catch(() => undefined);
    });
    return () => subscription.remove();
  }, [enabled, vaultId]);

  if (!vaultId) return children;
  if (fault) return <Page contentStyle={styles.page}>
    <View style={styles.top}>
      <Gem size={44} />
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Lock could not be verified</Text>
        <Text style={[styles.caption, { color: colors.textVariant }]}>No workspace data is shown until the vault lock can be checked.</Text>
      </View>
    </View>
    <View style={styles.footer}>
      <Notice error message="The lock state could not be read. Try again; if this persists, restart the app." />
      <Button label="Try again" onPress={() => { setFault(false); setChecking(true); setRetry((value) => value + 1); }} />
    </View>
  </Page>;
  if (checking) return null;
  if (!enabled || !locked) return children;

  function press(digit: string) {
    if (busy || wait > 0 || pin.length >= MAX_PIN) return;
    setPin((value) => `${value}${digit}`);
    setError(false);
  }

  function backspace() {
    if (busy || wait > 0) return;
    setPin((value) => value.slice(0, -1));
    setError(false);
  }

  async function unlock() {
    if (!vaultId || busy || wait > 0 || pin.length < MIN_PIN) return;
    setBusy(true);
    setError(false);
    try {
      if (await verifyLockPin(vaultId, pin)) {
        setLocked(false);
        setPin('');
        setThrottle(EMPTY_THROTTLE);
        void clearThrottle(vaultId);
      } else {
        setError(true);
        setPin('');
        setThrottle((state) => {
          const next = recordFailure(state, Date.now());
          void saveThrottle(vaultId, next);
          return next;
        });
        setNowTick(Date.now());
      }
    } catch {
      setFault(true);
    } finally {
      setBusy(false);
    }
  }

  async function unlockWithBiometric() {
    if (!vaultId || busy || bioBusy || wait > 0) return;
    setBioBusy(true);
    try {
      if (await authenticateBiometric('Unlock Knoveliq')) {
        setLocked(false);
        setPin('');
        setError(false);
        setThrottle(EMPTY_THROTTLE);
        void clearThrottle(vaultId);
      }
    } finally {
      setBioBusy(false);
    }
  }

  const dotCount = Math.max(6, pin.length);

  return <Page contentStyle={styles.page}>
    <View style={styles.top}>
      <Gem size={44} />
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Knoveliq is locked</Text>
        <Text style={[styles.caption, { color: colors.textVariant }]}>Enter the vault PIN for {workspaceName}.</Text>
      </View>
      <View accessible accessibilityLabel={`${pin.length} of ${dotCount} PIN digits entered`} style={styles.dots}>
        {Array.from({ length: dotCount }, (_, index) => <View key={index} style={[styles.dot, {
          backgroundColor: index < pin.length ? colors.gold : 'transparent',
          borderColor: index < pin.length ? colors.gold : colors.outline,
        }]} />)}
      </View>
      {wait > 0
        ? <Notice error message={`Too many attempts. Try again in ${wait}s.`} />
        : error && <Notice error message="That PIN did not match." />}
      {biometricEnabled && biometric?.available && biometric.enrolled && <Pressable accessibilityRole="button"
        accessibilityLabel={`Unlock with ${biometric.label}`} disabled={busy || bioBusy || wait > 0} onPress={() => void unlockWithBiometric()}
        style={[styles.bioButton, { borderColor: colors.outline, opacity: busy || bioBusy || wait > 0 ? 0.5 : 1 }]}>
        <Icon name="fingerprint" size={20} color={colors.accent} />
        <Text style={[styles.bioLabel, { color: colors.accent }]}>{bioBusy ? 'Authenticating…' : `Unlock with ${biometric.label}`}</Text>
      </Pressable>}
    </View>

    <View style={styles.keypad}>
      {KEYS.map((row) => <View key={row.join('')} style={styles.keyRow}>
        {row.map((digit) => <Key key={digit} digit={digit} disabled={busy} onPress={() => press(digit)} />)}
      </View>)}
      <View style={styles.keyRow}>
        <View style={styles.keySpacer} />
        <Key digit="0" disabled={busy} onPress={() => press('0')} />
        <Pressable accessibilityRole="button" accessibilityLabel="Delete digit" disabled={busy} onPress={backspace}
          style={({ pressed }) => [styles.key, { borderColor: colors.outline, opacity: busy ? 0.5 : pressed ? 0.75 : 1 }, styles.backspace]}>
          <Icon name="backspace-outline" size={22} color={colors.textVariant} />
        </Pressable>
      </View>
    </View>

    <View style={styles.footer}>
      <Button label={busy ? 'Unlocking…' : 'Unlock'} disabled={busy || wait > 0 || pin.length < MIN_PIN} onPress={() => void unlock()} />
      <Text style={[styles.note, { color: colors.textVariant }]}>Convenience lock. Your library stays encrypted on this device.</Text>
    </View>
  </Page>;
}

function Key({ digit, disabled, onPress }: { digit: string; disabled: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return <Pressable accessibilityRole="button" accessibilityLabel={`Digit ${digit}`} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.key, {
      borderColor: colors.outline,
      backgroundColor: colors.containerLow,
      opacity: disabled ? 0.5 : pressed ? 0.75 : 1,
    }]}>
    <Text style={[styles.keyLabel, { color: colors.text }]}>{digit}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: 'space-between', paddingTop: 24, paddingBottom: 24, gap: 24 },
  top: { alignItems: 'center', gap: 14 },
  heading: { alignItems: 'center', gap: 6 },
  title: { fontFamily: 'Fraunces_500Medium', fontSize: 26, lineHeight: 32, textAlign: 'center' },
  caption: { fontFamily: 'Manrope_400Regular', fontSize: 14, lineHeight: 20, textAlign: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  dot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1 },
  bioButton: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, borderWidth: 1, borderRadius: 16, paddingHorizontal: 16, marginTop: 4 },
  bioLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20 },
  keypad: { width: '100%', maxWidth: 280, alignSelf: 'center', gap: 12 },
  keyRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  key: { width: 72, height: 64, borderRadius: 20, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  keySpacer: { width: 72, height: 64 },
  keyLabel: { fontFamily: 'Fraunces_500Medium', fontSize: 24, lineHeight: 30 },
  backspace: { borderWidth: 0, backgroundColor: 'transparent' },
  footer: { gap: 12 },
  note: { fontFamily: 'Manrope_400Regular', fontSize: 12, lineHeight: 16, textAlign: 'center' },
});
