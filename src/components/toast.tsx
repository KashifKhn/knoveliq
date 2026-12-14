import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radii, spacing, useTheme } from '@/theme';

type Listener = (message: string) => void;

const listeners = new Set<Listener>();

export function showToast(message: string) {
  listeners.forEach((listener) => listener(message));
}

export function ToastHost() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const listener: Listener = (next) => setMessage(next);
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  }, []);

  useEffect(() => {
    if (!message) return;
    opacity.setValue(0);
    Animated.timing(opacity, { toValue: 1, duration: 180, useNativeDriver: true }).start();
    const timer = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 220, useNativeDriver: true }).start(() => setMessage(null));
    }, 1800);
    return () => clearTimeout(timer);
  }, [message, opacity]);

  if (!message) return null;

  return <Animated.View pointerEvents="none" style={[styles.wrap, { bottom: insets.bottom + 96, opacity }]}>
    <View style={[styles.toast, { backgroundColor: colors.containerHigh, borderColor: colors.outline }]}>
      <Text numberOfLines={2} style={[styles.label, { color: colors.text }]}>{message}</Text>
    </View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center', paddingHorizontal: spacing.page },
  toast: { maxWidth: '100%', borderRadius: radii.full, borderWidth: 1, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  label: { fontFamily: 'Manrope_500Medium', fontSize: 13, lineHeight: 18, textAlign: 'center' },
});
