import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Copy } from '@/components/atelier';
import { radii, spacing, useTheme } from '@/theme';

const LENGTHS = [4, 6, 8] as const;

export function PinLengthSelector({ value, onChange }: { value: number; onChange: (length: number) => void }) {
  const { colors } = useTheme();
  return <View style={[styles.selector, { borderColor: colors.outline, backgroundColor: colors.container }]}>
    {LENGTHS.map((length) => {
      const selected = length === value;
      return <Pressable key={length} accessibilityRole="radio" accessibilityState={{ checked: selected }} accessibilityLabel={`${length} digits`}
        onPress={() => onChange(length)}
        style={[styles.lengthOption, { backgroundColor: selected ? colors.primaryContainer : 'transparent', borderColor: selected ? colors.gold : 'transparent' }]}>
        <Copy variant="labelSm" muted={!selected} style={selected ? { color: colors.sealed } : undefined}>{length} digits</Copy>
      </Pressable>;
    })}
  </View>;
}

export function PinDots({ length, filled }: { length: number; filled: number }) {
  const { colors } = useTheme();
  return <View style={styles.dots} accessibilityLabel={`${Math.min(filled, length)} of ${length} digits entered`}>
    {Array.from({ length }, (_, index) => <View key={index}
      style={[styles.dot, index < filled ? { backgroundColor: colors.gold, borderColor: colors.gold } : { borderColor: colors.outline }]} />)}
  </View>;
}

type Key = string | 'clear' | 'back';
const ROWS: readonly (readonly Key[])[] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['clear', '0', 'back'],
];

export function PinKeypad({ onKey, onClear, onBackspace }: { onKey: (digit: string) => void; onClear: () => void; onBackspace: () => void }) {
  const { colors } = useTheme();
  return <View style={styles.keypad}>
    {ROWS.map((row, rowIndex) => <View key={rowIndex} style={styles.keyRow}>
      {row.map((key) => {
        if (key === 'clear') {
          return <Pressable key="clear" accessibilityRole="button" accessibilityLabel="Clear PIN" onPress={onClear} style={styles.keyFlat}>
            <Copy variant="labelSm" muted>Clear</Copy>
          </Pressable>;
        }
        if (key === 'back') {
          return <Pressable key="back" accessibilityRole="button" accessibilityLabel="Delete last digit" onPress={onBackspace} style={styles.keyFlat}>
            <Text style={[styles.backspace, { color: colors.textVariant }]}>⌫</Text>
          </Pressable>;
        }
        return <Pressable key={key} accessibilityRole="button" accessibilityLabel={`Digit ${key}`} onPress={() => onKey(key)}
          style={({ pressed }) => [styles.key, { borderColor: colors.outline, backgroundColor: colors.containerLow, opacity: pressed ? 0.7 : 1 }]}>
          <Text style={[styles.keyLabel, { color: colors.text }]}>{key}</Text>
        </Pressable>;
      })}
    </View>)}
  </View>;
}

export function PinPad({ value, length, onLengthChange, onKey, onClear, onBackspace, showLength = true }: {
  value: string;
  length: number;
  onLengthChange: (length: number) => void;
  onKey: (digit: string) => void;
  onClear: () => void;
  onBackspace: () => void;
  showLength?: boolean;
}) {
  return <View style={styles.pad}>
    {showLength && <PinLengthSelector value={length} onChange={onLengthChange} />}
    <PinDots length={length} filled={value.length} />
    <PinKeypad onKey={onKey} onClear={onClear} onBackspace={onBackspace} />
  </View>;
}

const styles = StyleSheet.create({
  selector: { flexDirection: 'row', alignSelf: 'center', borderWidth: 1, borderRadius: radii.full, padding: spacing.xs, gap: spacing.xs },
  lengthOption: { minHeight: 48, borderRadius: radii.full, borderWidth: 1, paddingHorizontal: spacing.md, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: spacing.md, paddingVertical: spacing.sm },
  dot: { width: 13, height: 13, borderRadius: 7, borderWidth: 2 },
  pad: { gap: spacing.lg, alignItems: 'stretch' },
  keypad: { gap: spacing.md, alignSelf: 'center', width: '100%', maxWidth: 320 },
  keyRow: { flexDirection: 'row', gap: spacing.md },
  key: { flex: 1, minHeight: 56, borderRadius: radii.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  keyLabel: { fontFamily: 'Fraunces_500Medium', fontSize: 22, lineHeight: 28 },
  keyFlat: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center' },
  backspace: { fontSize: 22, lineHeight: 28 },
});
