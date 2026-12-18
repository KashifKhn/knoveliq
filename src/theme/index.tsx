import { createContext, useContext, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

export const themeOptions = [
  { value: 'system', label: 'System' },
  { value: 'dark', label: 'Aurum Night' },
  { value: 'light', label: 'Ivory Atelier' },
] as const;
export type ThemeChoice = (typeof themeOptions)[number]['value'];

export const textSizeOptions = [
  { value: 'regular', label: 'Compact' },
  { value: 'large', label: 'Standard' },
  { value: 'larger', label: 'Large' },
] as const;
export type TextSize = (typeof textSizeOptions)[number]['value'];

export const textSizeLabel = (size: TextSize): string =>
  textSizeOptions.find((option) => option.value === size)?.label ?? 'Standard';

const TEXT_SCALE: Record<TextSize, number> = { regular: 1, large: 1.15, larger: 1.3 };
export const textScaleFor = (size: TextSize): number => TEXT_SCALE[size];

export type ExecutionTone = 'sealed' | 'open' | 'home';

type Palette = {
  background: string;
  text: string;
  muted: string;
  textVariant: string;
  textMuted: string;
  card: string;
  containerLow: string;
  container: string;
  containerHigh: string;
  border: string;
  gold: string;
  accent: string;
  tone: string;
  error: string;
  onGold: string;
  surfaceLow: string;
  surfaceRaised: string;
  surfaceHigh: string;
  outline: string;
  backgroundAlt: string;
  primaryContainer: string;
  onPrimaryContainer: string;
  brandDepth: string;
  onBrandDepth: string;
  sealed: string;
  open: string;
  homeNetwork: string;
  warning: string;
  success: string;
  goldLight: string;
  goldMid: string;
  goldDark: string;
  scrim: string;
};

const light: Palette = {
  background: '#FAF6EF',
  text: '#1B1524',
  muted: '#70677B',
  textVariant: '#5E5669',
  textMuted: '#70677B',
  card: '#FFFFFF',
  containerLow: '#FFFFFF',
  container: '#F3EDE2',
  containerHigh: '#FFFDF9',
  border: '#E6DDCE',
  gold: '#C79A3B',
  accent: '#8A5C0E',
  tone: '#F6EBD2',
  error: '#B3283B',
  onGold: '#1A1206',
  surfaceLow: '#F3EDE2',
  surfaceRaised: '#FFFFFF',
  surfaceHigh: '#FFFDF9',
  outline: '#E6DDCE',
  backgroundAlt: '#F3EDE2',
  primaryContainer: '#F6EBD2',
  onPrimaryContainer: '#8A5C0E',
  brandDepth: '#3B2252',
  onBrandDepth: '#FAF6EF',
  sealed: '#8A5C0E',
  open: '#6B4BC4',
  homeNetwork: '#C2476A',
  warning: '#AD5C0E',
  success: '#8A5C0E',
  goldLight: '#E8C987',
  goldMid: '#C79A3B',
  goldDark: '#8A5C0E',
  scrim: 'rgba(27, 21, 36, 0.45)',
};

const dark: Palette = {
  background: '#0D0A12',
  text: '#F4EFE7',
  muted: '#A098AC',
  textVariant: '#B3ACBF',
  textMuted: '#A098AC',
  card: '#15111C',
  containerLow: '#15111C',
  container: '#1D1826',
  containerHigh: '#262033',
  border: '#2E2740',
  gold: '#D8B36A',
  accent: '#D8B36A',
  tone: '#2B2315',
  error: '#E2606B',
  onGold: '#1A1206',
  surfaceLow: '#1D1826',
  surfaceRaised: '#1D1826',
  surfaceHigh: '#262033',
  outline: '#2E2740',
  backgroundAlt: '#15111C',
  primaryContainer: '#2B2315',
  onPrimaryContainer: '#D8B36A',
  brandDepth: '#3A2352',
  onBrandDepth: '#F4EFE7',
  sealed: '#D8B36A',
  open: '#B79CF0',
  homeNetwork: '#E58FA5',
  warning: '#F2A65A',
  success: '#D8B36A',
  goldLight: '#E8C987',
  goldMid: '#D8B36A',
  goldDark: '#8A5C0E',
  scrim: 'rgba(5, 4, 8, 0.62)',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, page: 20, xl: 24, '2xl': 32, section: 40 } as const;
export const radii = { sm: 8, chip: 12, button: 16, input: 18, card: 20, sheet: 28, full: 9999 } as const;

type ThemeValue = { colors: Palette; dark: boolean; fontScale: number; reduceMotion: boolean };
const Theme = createContext<ThemeValue>({ colors: light, dark: false, fontScale: 1, reduceMotion: false });

export function AtelierTheme({ choice, fontScale = 1, reduceMotion = false, children }: PropsWithChildren<{ choice: ThemeChoice; fontScale?: number; reduceMotion?: boolean }>) {
  const system = useColorScheme();
  const isDark = (choice === 'system' ? system : choice) === 'dark';
  return <Theme.Provider value={{ colors: isDark ? dark : light, dark: isDark, fontScale, reduceMotion }}>{children}</Theme.Provider>;
}

export const useTheme = () => useContext(Theme);

export function modeColor(colors: Palette, mode: ExecutionTone): string {
  return mode === 'open' ? colors.open : mode === 'home' ? colors.homeNetwork : colors.sealed;
}
