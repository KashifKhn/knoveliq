import { createContext, useContext, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

export const themeOptions = [
  { value: 'system', label: 'System' },
  { value: 'dark', label: 'Aurum Night' },
  { value: 'light', label: 'Ivory Atelier' },
] as const;
export type ThemeChoice = (typeof themeOptions)[number]['value'];

export const textSizeOptions = [
  { value: 'regular', label: 'Regular' },
  { value: 'large', label: 'Large' },
  { value: 'larger', label: 'Larger' },
] as const;
export type TextSize = (typeof textSizeOptions)[number]['value'];

const TEXT_SCALE: Record<TextSize, number> = { regular: 1, large: 1.15, larger: 1.3 };
export const textScaleFor = (size: TextSize): number => TEXT_SCALE[size];

const light = { background: '#FAF6EF', text: '#1B1524', muted: '#70677B', card: '#FFFFFF', border: '#E6DDCE', gold: '#C79A3B', accent: '#8A5C0E', tone: '#F6EBD2', error: '#B3283B' };
const dark = { background: '#0D0A12', text: '#F4EFE7', muted: '#A098AC', card: '#15111C', border: '#2E2740', gold: '#D8B36A', accent: '#D8B36A', tone: '#2B2315', error: '#FF8793' };
const Theme = createContext({ colors: light, dark: false, fontScale: 1 });

export function AtelierTheme({ choice, fontScale = 1, children }: PropsWithChildren<{ choice: ThemeChoice; fontScale?: number }>) {
  const system = useColorScheme();
  const isDark = (choice === 'system' ? system : choice) === 'dark';
  return <Theme.Provider value={{ ...(isDark ? darkTheme : lightTheme), fontScale }}>{children}</Theme.Provider>;
}

const lightTheme = { colors: light, dark: false };
const darkTheme = { colors: dark, dark: true };
export const useTheme = () => useContext(Theme);
