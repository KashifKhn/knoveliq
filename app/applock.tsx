import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button, Dialog, Field, Notice, Page } from '@/components/atelier';
import { DetailHeader, Tag, Toggle } from '@/components/shell';
import { disableLock, isLockEnabled, setLockPin, verifyLockPin } from '@/features/lock/lock';
import { authenticateBiometric, biometricStatus, isBiometricEnabled, setBiometricEnabled, type BiometricStatus } from '@/features/lock/biometrics';
import { isValidPin } from '@/features/lock/pin';
import { useWorkspace } from '@/features/workspace/state';
import { useTheme } from '@/theme';

type Action = 'set' | 'change' | 'disable';

export default function AppLock() {
  const router = useRouter();
  const { colors } = useTheme();
  const { state } = useWorkspace();
  const vaultId = state.status === 'ready' ? state.vaultId : null;
  const workspaceName = state.status === 'ready' ? state.workspaceName : 'this workspace';
  const [enabled, setEnabled] = useState(false);
  const [action, setAction] = useState<Action | null>(null);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [biometric, setBiometric] = useState<BiometricStatus | null>(null);
  const [bioEnabled, setBioEnabled] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(() => {
    if (!vaultId) {
      setEnabled(false);
      return;
    }
    void Promise.all([isLockEnabled(vaultId), biometricStatus(), isBiometricEnabled(vaultId)]).then(([lock, bio, on]) => {
      setEnabled(lock);
      setBiometric(bio);
      setBioEnabled(on);
    }).catch(() => setEnabled(false));
  }, [vaultId]);

  useFocusEffect(useCallback(() => { refresh(); return () => undefined; }, [refresh]));

  function open(nextAction: Action) {
    setAction(nextAction);
    setCurrent('');
    setNext('');
    setConfirm('');
    setMessage(null);
    setError(false);
  }

  async function toggleBiometric(next: boolean) {
    if (!vaultId || !biometric?.available || !biometric.enrolled) return;
    if (next) {
      setBioBusy(true);
      const ok = await authenticateBiometric('Confirm biometric unlock');
      setBioBusy(false);
      if (!ok) {
        setError(true);
        setMessage('Biometric confirmation was cancelled.');
        return;
      }
      await setBiometricEnabled(vaultId, true);
      setBioEnabled(true);
      setError(false);
      setMessage(null);
      return;
    }
    await setBiometricEnabled(vaultId, false);
    setBioEnabled(false);
  }

  async function apply() {
    if (!action || !vaultId || saving) return;
    setSaving(true);
    setError(false);
    try {
      const pin = next.replace(/\D/g, '');
      const currentPin = current.replace(/\D/g, '');
      if (action === 'disable' || action === 'change') {
        if (!(await verifyLockPin(vaultId, currentPin))) {
          setError(true);
          setMessage('That PIN did not match.');
          return;
        }
      }
      if (action === 'disable') {
        await disableLock(vaultId);
        setEnabled(false);
        setAction(null);
        return;
      }
      if (!isValidPin(pin)) {
        setError(true);
        setMessage('Use 4 to 8 digits.');
        return;
      }
      if (pin !== confirm.replace(/\D/g, '')) {
        setError(true);
        setMessage('The PINs do not match.');
        return;
      }
      await setLockPin(vaultId, pin);
      setEnabled(true);
      setAction(null);
    } catch {
      setError(true);
      setMessage('Could not update the vault lock. Try again.');
    } finally {
      setSaving(false);
    }
  }

  const title = action === 'disable' ? 'Disable app lock' : action === 'change' ? 'Change PIN' : 'Set app lock';

  return <Page contentStyle={styles.page}>
    <DetailHeader title="App Lock" onBack={() => (router.canGoBack() ? router.back() : router.replace('/settings'))} />

    <Text style={[styles.rowDescription, { color: colors.textVariant }]}>This PIN protects the active workspace: {workspaceName}.</Text>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <View style={styles.row}>
        <View style={[styles.iconWrap, { borderColor: colors.outline, backgroundColor: colors.container }]}>
          <Text style={[styles.iconGlyph, { color: colors.sealed }]}>PIN</Text>
        </View>
        <View style={styles.rowMain}>
          <Text style={[styles.rowLabel, { color: colors.text }]}>Vault PIN</Text>
          <Text style={[styles.rowDescription, { color: colors.textVariant }]}>
            {enabled ? 'Required when Knoveliq opens or returns from the background.' : 'No PIN is set. Your library stays encrypted either way.'}
          </Text>
        </View>
        <Tag label={enabled ? 'Enabled' : 'Off'} tone={enabled ? 'sealed' : 'warning'} />
      </View>
      <View style={[styles.actions, { borderTopColor: colors.outline }]}>
        <Button quiet label={enabled ? 'Change PIN' : 'Set PIN'} onPress={() => router.push(enabled ? '/change-vault-pin' : '/set-change-vault-pin')} />
        {enabled && <Button quiet danger label="Disable lock" onPress={() => open('disable')} />}
      </View>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.containerLow }]}>
      <Text style={[styles.cardTitle, { color: colors.text }]}>Auto-lock after</Text>
      <View style={styles.chips}>
        <View style={[styles.chip, { borderColor: colors.gold, backgroundColor: colors.primaryContainer }]}>
          <Text style={[styles.chipLabel, { color: colors.sealed }]}>Immediate</Text>
        </View>
      </View>
      <Text style={[styles.rowDescription, { color: colors.textVariant }]}>
        The lock re-arms as soon as the app leaves the foreground, including system pickers and the share sheet.
      </Text>
    </View>

    <View style={[styles.card, { borderColor: colors.outline, backgroundColor: colors.container }]}>
      <View style={styles.bioRow}>
        <View style={styles.bioMain}>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Biometric unlock</Text>
          <Text style={[styles.rowDescription, { color: colors.textVariant }]}>
            {biometric === null
              ? 'Checking device support…'
              : !biometric.available
                ? 'This device does not support biometric unlock.'
                : !biometric.enrolled
                  ? 'No fingerprint or face is enrolled. Add one in Android Settings.'
                  : `Unlock with ${biometric.label} when the app opens. Your PIN always works as a fallback.`}
          </Text>
        </View>
        {enabled && biometric?.available && biometric.enrolled && <Toggle value={bioEnabled} onChange={(next) => void toggleBiometric(next)} label="Biometric unlock" disabled={bioBusy} />}
      </View>
    </View>

    <Dialog visible={action !== null} title={title} onClose={() => setAction(null)}>
      {(action === 'change' || action === 'disable') && <Field label="Current PIN" value={current} onChangeText={setCurrent} secure placeholder="4–8 digits" />}
      {(action === 'set' || action === 'change') && <>
        <Field label="New PIN" value={next} onChangeText={setNext} secure placeholder="4–8 digits" />
        <Field label="Confirm PIN" value={confirm} onChangeText={setConfirm} secure placeholder="Repeat PIN" />
      </>}
      {message && <Notice error={error} message={message} />}
      <Button label={saving ? 'Saving…' : action === 'disable' ? 'Disable lock' : action === 'change' ? 'Save new PIN' : 'Enable lock'} disabled={saving} onPress={() => void apply()} />
      <Button quiet label="Cancel" onPress={() => setAction(null)} />
    </Dialog>
  </Page>;
}

const styles = StyleSheet.create({
  page: { paddingTop: 8, paddingBottom: 40, gap: 16 },
  card: { borderWidth: 1, borderRadius: 20, padding: 16, gap: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconWrap: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  iconGlyph: { fontFamily: 'JetBrainsMono_500Medium', fontSize: 12, lineHeight: 16 },
  rowMain: { flex: 1, minWidth: 0, gap: 2 },
  rowLabel: { fontFamily: 'Manrope_600SemiBold', fontSize: 14, lineHeight: 20, letterSpacing: 0.1 },
  rowDescription: { fontFamily: 'Manrope_400Regular', fontSize: 13, lineHeight: 18 },
  bioRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  bioMain: { flex: 1, minWidth: 0, gap: 2 },
  actions: { flexDirection: 'row', gap: 8, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 12 },
  cardTitle: { fontFamily: 'Fraunces_500Medium', fontSize: 18, lineHeight: 24 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { minHeight: 48, borderRadius: 12, borderWidth: 1, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  chipLabel: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, letterSpacing: 0.1 },
});
